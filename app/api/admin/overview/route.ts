import { NextRequest, NextResponse } from "next/server";
import { verifyAdminFromRequest, isAdminSubscriptionEnd } from "@/lib/admin-auth";
import { isSubscriptionExpired } from "@/lib/search-quota";
import { UserPreferences } from "@/lib/personalization";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface UserProfileRow {
  id: string;
  email?: string | null;
  subscription_plan?: string | null;
  subscription_status?: string | null;
  subscription_start?: string | null;
  subscription_end?: string | null;
  daily_search_count?: number | null;
  last_search_date?: string | null;
  last_seen_at?: string | null;
  last_seen_path?: string | null;
  referred_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

function toVnDateKey(value?: string | Date | null): string | null {
  if (!value) return null;
  const ms = typeof value === "string" ? Date.parse(value) : value.getTime();
  if (isNaN(ms)) return null;
  return new Date(ms).toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
}

interface PaymentRow {
  id?: string | number;
  order_code?: string | number | null;
  user_id?: string | null;
  user_email?: string | null;
  plan_id?: string | null;
  amount?: number | null;
  status?: string | null;
  referral_code?: string | null;
  paid_at?: string | null;
  created_at?: string | null;
}

interface UserSearchRow {
  user_id?: string | null;
  keyword?: string | null;
  keyword_norm?: string | null;
  country?: string | null;
  result_total?: number | null;
  created_at?: string | null;
}

export async function GET(request: NextRequest) {
  const auth = await verifyAdminFromRequest(request);
  if (!auth.authorized || !auth.supabaseAdmin) {
    return NextResponse.json(
      { error: auth.error || "Forbidden" },
      { status: auth.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const supabaseAdmin = auth.supabaseAdmin;

  try {
    // 1. Fetch Auth users (paginated up to 2000 for safety)
    const authUsers: Array<{
      id: string;
      email: string | null;
      fullName: string | null;
      provider: string;
      createdAt: string | null;
      lastSignInAt: string | null;
    }> = [];

    for (let page = 1; page <= 2; page++) {
      const { data: listData, error: listErr } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      if (listErr || !listData?.users?.length) break;

      for (const u of listData.users) {
        authUsers.push({
          id: u.id,
          email: u.email ?? null,
          fullName:
            (typeof u.user_metadata?.full_name === "string" && u.user_metadata.full_name) ||
            (typeof u.user_metadata?.name === "string" && u.user_metadata.name) ||
            null,
          provider:
            (typeof u.app_metadata?.provider === "string" && u.app_metadata.provider) ||
            "email",
          createdAt: u.created_at ?? null,
          lastSignInAt: u.last_sign_in_at ?? null,
        });
      }

      if (listData.users.length < 1000) break;
    }

    // 2. Fetch profiles, payments, preferences, and recent searches in parallel
    let profilesRes = await supabaseAdmin
      .from("user_profiles")
      .select(
        "id, email, subscription_plan, subscription_status, subscription_start, subscription_end, daily_search_count, last_search_date, last_seen_at, last_seen_path, referred_by, created_at, updated_at"
      )
      .order("created_at", { ascending: false })
      .limit(3000);

    if (profilesRes.error) {
      // Fallback if last_seen_at / last_seen_path columns haven't been added yet
      profilesRes = await supabaseAdmin
        .from("user_profiles")
        .select(
          "id, email, subscription_plan, subscription_status, subscription_start, subscription_end, daily_search_count, last_search_date, referred_by, created_at, updated_at"
        )
        .order("created_at", { ascending: false })
        .limit(3000) as typeof profilesRes;
    }

    const [paymentsRes, prefsRes, searchesRes] = await Promise.all([
      supabaseAdmin
        .from("payments")
        .select("id, order_code, user_id, user_email, plan_id, amount, status, referral_code, paid_at, created_at")
        .order("created_at", { ascending: false })
        .limit(1000),
      supabaseAdmin
        .from("user_preferences")
        .select("user_id, markets, industries, budget_range, use_case, onboarded_at, onboarding_skipped_at, updated_at")
        .limit(3000),
      supabaseAdmin
        .from("user_searches")
        .select("user_id, keyword, keyword_norm, country, result_total, created_at")
        .order("created_at", { ascending: false })
        .limit(5000),
    ]);

    const profiles = (profilesRes.data || []) as UserProfileRow[];
    const payments = (paymentsRes.data || []) as PaymentRow[];
    const preferences = (!prefsRes.error && Array.isArray(prefsRes.data)
      ? prefsRes.data
      : []) as UserPreferences[];
    const searches = (!searchesRes.error && Array.isArray(searchesRes.data)
      ? searchesRes.data
      : []) as UserSearchRow[];

    const authMap = new Map(authUsers.map((u) => [u.id, u]));
    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    const prefMap = new Map(preferences.map((p) => [p.user_id, p]));

    // Aggregate completed payments per user
    const userPaymentStats = new Map<
      string,
      { totalPaid: number; paymentCount: number; lastPaidAt: string | null }
    >();
    let totalRevenue = 0;
    let completedPaymentsCount = 0;

    for (const p of payments) {
      if (p.status === "completed") {
        const amt = Number(p.amount || 0);
        totalRevenue += amt;
        completedPaymentsCount += 1;
        if (p.user_id) {
          const prev = userPaymentStats.get(p.user_id) || {
            totalPaid: 0,
            paymentCount: 0,
            lastPaidAt: null,
          };
          const pDate = p.paid_at || p.created_at || null;
          userPaymentStats.set(p.user_id, {
            totalPaid: prev.totalPaid + amt,
            paymentCount: prev.paymentCount + 1,
            lastPaidAt:
              !prev.lastPaidAt || (pDate && pDate > prev.lastPaidAt) ? pDate : prev.lastPaidAt,
          });
        }
      }
    }

    // Aggregate search counts per user & keyword stats
    const userSearchCountMap = new Map<string, { total: number; lastSearchAt: string | null }>();
    const keywordMap = new Map<
      string,
      {
        keywordNorm: string;
        latestKeyword: string;
        searches: number;
        userIds: Set<string>;
        countries: Set<string>;
        resultSum: number;
        resultCount: number;
        lastSearchedAt: string | null;
      }
    >();

    for (const s of searches) {
      if (s.user_id) {
        const prev = userSearchCountMap.get(s.user_id) || { total: 0, lastSearchAt: null };
        const sTime = s.created_at || null;
        userSearchCountMap.set(s.user_id, {
          total: prev.total + 1,
          lastSearchAt:
            !prev.lastSearchAt || (sTime && sTime > prev.lastSearchAt) ? sTime : prev.lastSearchAt,
        });
      }

      const norm = (s.keyword_norm || s.keyword || "").trim().toLowerCase();
      if (!norm) continue;

      const existing = keywordMap.get(norm);
      const sTime = s.created_at || null;
      if (!existing) {
        keywordMap.set(norm, {
          keywordNorm: norm,
          latestKeyword: (s.keyword || norm).trim(),
          searches: 1,
          userIds: new Set(s.user_id ? [s.user_id] : []),
          countries: new Set(s.country ? [s.country.toUpperCase()] : []),
          resultSum: typeof s.result_total === "number" ? s.result_total : 0,
          resultCount: typeof s.result_total === "number" ? 1 : 0,
          lastSearchedAt: sTime,
        });
      } else {
        existing.searches += 1;
        if (s.user_id) existing.userIds.add(s.user_id);
        if (s.country) existing.countries.add(s.country.toUpperCase());
        if (typeof s.result_total === "number") {
          existing.resultSum += s.result_total;
          existing.resultCount += 1;
        }
        if (sTime && (!existing.lastSearchedAt || sTime > existing.lastSearchedAt)) {
          existing.lastSearchedAt = sTime;
          if (s.keyword?.trim()) existing.latestKeyword = s.keyword.trim();
        }
      }
    }

    const todayKey = new Date().toISOString().split("T")[0];
    const allUserIds = new Set<string>([...authMap.keys(), ...profileMap.keys()]);

    const users = Array.from(allUserIds).map((id) => {
      const authUser = authMap.get(id);
      const prof = profileMap.get(id);
      const pref = prefMap.get(id) || null;
      const payStat = userPaymentStats.get(id);
      const searchStat = userSearchCountMap.get(id);

      const rawPlan = (prof?.subscription_plan || prof?.subscription_status || "free").toLowerCase();
      const isExpired = rawPlan !== "free" && isSubscriptionExpired(prof?.subscription_end);
      const isPaidActive =
        (rawPlan === "unlimited" || rawPlan === "business" || rawPlan === "company" || rawPlan === "personal") &&
        !isExpired;
      const isAdmin = isAdminSubscriptionEnd(prof?.subscription_end);

      const lastDate = prof?.last_search_date
        ? new Date(prof.last_search_date).toISOString().split("T")[0]
        : null;
      const todaySearches = lastDate === todayKey ? Number(prof?.daily_search_count || 0) : 0;
      const loggedSearches = searchStat?.total || 0;
      const totalSearches = Math.max(loggedSearches, todaySearches);

      // Determine most recent activity (last_seen_at -> last sign-in -> last search -> profile update)
      const candidates = [
        prof?.last_seen_at || null,
        authUser?.lastSignInAt || null,
        searchStat?.lastSearchAt || null,
        prof?.last_search_date || null,
        prof?.updated_at || null,
      ].filter((d): d is string => Boolean(d));
      candidates.sort((a, b) => Date.parse(b) - Date.parse(a));
      const lastVisitAt = candidates[0] || authUser?.createdAt || prof?.created_at || null;
      const lastSeenAt = prof?.last_seen_at || lastVisitAt;

      return {
        id,
        email: authUser?.email || prof?.email || null,
        fullName: authUser?.fullName || null,
        provider: authUser?.provider || "email",
        createdAt: authUser?.createdAt || prof?.created_at || null,
        lastSignInAt: authUser?.lastSignInAt || null,
        lastSeenAt,
        lastSeenPath: prof?.last_seen_path || null,
        lastVisitAt,
        plan: isPaidActive ? "unlimited" : "free",
        rawPlan,
        isPaidActive,
        isExpired,
        isAdmin,
        subscriptionStart: prof?.subscription_start || null,
        subscriptionEnd: prof?.subscription_end || null,
        todaySearches,
        totalSearches,
        referredBy: prof?.referred_by || null,
        totalPaid: payStat?.totalPaid || 0,
        paymentCount: payStat?.paymentCount || 0,
        lastPaidAt: payStat?.lastPaidAt || null,
        preferences: pref,
      };
    });

    const keywordStats = Array.from(keywordMap.values())
      .map((k) => ({
        keywordNorm: k.keywordNorm,
        keyword: k.latestKeyword,
        searches: k.searches,
        distinctUsers: k.userIds.size,
        countries: Array.from(k.countries),
        avgResults: k.resultCount > 0 ? Math.round(k.resultSum / k.resultCount) : null,
        lastSearchedAt: k.lastSearchedAt,
      }))
      .sort((a, b) => b.searches - a.searches || b.distinctUsers - a.distinctUsers)
      .slice(0, 200);

    const personalizations = preferences.map((pref) => {
      const authUser = authMap.get(pref.user_id);
      const prof = profileMap.get(pref.user_id);
      return {
        userId: pref.user_id,
        email: authUser?.email || prof?.email || null,
        fullName: authUser?.fullName || null,
        markets: pref.markets || [],
        industries: pref.industries || [],
        budgetRange: pref.budget_range || null,
        useCase: pref.use_case || null,
        onboardedAt: pref.onboarded_at || null,
        onboardingSkippedAt: pref.onboarding_skipped_at || null,
        updatedAt: pref.updated_at || null,
      };
    });

    const paidUsersCount = users.filter((u) => u.isPaidActive).length;
    const totalSearchesLogged = searches.length;

    // 3. Growth & Frequency Analytics (last 30 days in Asia/Ho_Chi_Minh)
    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const dailyMap = new Map<
      string,
      {
        date: string;
        label: string;
        newUsers: number;
        activeUserIds: Set<string>;
        searches: number;
        revenue: number;
        paidOrders: number;
      }
    >();

    for (let i = 29; i >= 0; i--) {
      const d = new Date(nowMs - i * dayMs);
      const key = toVnDateKey(d)!;
      const label = d.toLocaleDateString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        day: "2-digit",
        month: "2-digit",
      });
      dailyMap.set(key, {
        date: key,
        label,
        newUsers: 0,
        activeUserIds: new Set<string>(),
        searches: 0,
        revenue: 0,
        paidOrders: 0,
      });
    }

    let dau = 0;
    let wau = 0;
    let mau = 0;
    let newUsers7d = 0;
    let newUsersPrev7d = 0;
    let newUsers30d = 0;
    const sevenDaysAgoMs = nowMs - 7 * dayMs;
    const fourteenDaysAgoMs = nowMs - 14 * dayMs;
    const thirtyDaysAgoMs = nowMs - 30 * dayMs;
    const oneDayAgoMs = nowMs - dayMs;
    const twoMinutesAgoMs = nowMs - 2 * 60 * 1000;

    let dbOnlineCount = 0;

    for (const u of users) {
      const createdKey = toVnDateKey(u.createdAt);
      if (createdKey && dailyMap.has(createdKey)) {
        dailyMap.get(createdKey)!.newUsers += 1;
      }

      const createdMs = u.createdAt ? Date.parse(u.createdAt) : NaN;
      if (!isNaN(createdMs)) {
        if (createdMs >= sevenDaysAgoMs) newUsers7d += 1;
        else if (createdMs >= fourteenDaysAgoMs) newUsersPrev7d += 1;
        if (createdMs >= thirtyDaysAgoMs) newUsers30d += 1;
      }

      const activeMs = u.lastVisitAt ? Date.parse(u.lastVisitAt) : NaN;
      if (!isNaN(activeMs)) {
        if (activeMs >= twoMinutesAgoMs) dbOnlineCount += 1;
        if (activeMs >= oneDayAgoMs) dau += 1;
        if (activeMs >= sevenDaysAgoMs) wau += 1;
        if (activeMs >= thirtyDaysAgoMs) mau += 1;

        const activeKey = toVnDateKey(u.lastVisitAt);
        if (activeKey && dailyMap.has(activeKey)) {
          dailyMap.get(activeKey)!.activeUserIds.add(u.id);
        }
      }
    }

    let searches7d = 0;
    let searchesPrev7d = 0;
    let searchesToday = 0;
    const todayVnKey = toVnDateKey(new Date(nowMs))!;

    for (const s of searches) {
      const sMs = s.created_at ? Date.parse(s.created_at) : NaN;
      if (!isNaN(sMs)) {
        if (sMs >= sevenDaysAgoMs) searches7d += 1;
        else if (sMs >= fourteenDaysAgoMs) searchesPrev7d += 1;
      }
      const sKey = toVnDateKey(s.created_at);
      if (sKey === todayVnKey) searchesToday += 1;
      if (sKey && dailyMap.has(sKey)) {
        const entry = dailyMap.get(sKey)!;
        entry.searches += 1;
        if (s.user_id) entry.activeUserIds.add(s.user_id);
      }
    }

    let revenue7d = 0;
    let revenuePrev7d = 0;
    let revenue30d = 0;
    for (const p of payments) {
      if (p.status !== "completed") continue;
      const amt = Number(p.amount || 0);
      const pTime = p.paid_at || p.created_at;
      const pMs = pTime ? Date.parse(pTime) : NaN;
      if (!isNaN(pMs)) {
        if (pMs >= sevenDaysAgoMs) revenue7d += amt;
        else if (pMs >= fourteenDaysAgoMs) revenuePrev7d += amt;
        if (pMs >= thirtyDaysAgoMs) revenue30d += amt;
      }
      const pKey = toVnDateKey(pTime);
      if (pKey && dailyMap.has(pKey)) {
        const entry = dailyMap.get(pKey)!;
        entry.revenue += amt;
        entry.paidOrders += 1;
      }
    }

    const dailySeries = Array.from(dailyMap.values()).map((d) => ({
      date: d.date,
      label: d.label,
      newUsers: d.newUsers,
      activeUsers: d.activeUserIds.size,
      searches: d.searches,
      revenue: d.revenue,
      paidOrders: d.paidOrders,
    }));

    const frequencyBuckets = [
      {
        label: "Rất tích cực (≥ 10 lượt)",
        count: users.filter((u) => u.totalSearches >= 10).length,
      },
      {
        label: "Thường xuyên (3–9 lượt)",
        count: users.filter((u) => u.totalSearches >= 3 && u.totalSearches < 10).length,
      },
      {
        label: "Ít dùng (1–2 lượt)",
        count: users.filter((u) => u.totalSearches >= 1 && u.totalSearches < 3).length,
      },
      {
        label: "Chưa search (0 lượt)",
        count: users.filter((u) => u.totalSearches === 0).length,
      },
    ];

    const calcGrowthPct = (curr: number, prev: number): number | null => {
      if (prev === 0) return curr > 0 ? 100 : 0;
      return Math.round(((curr - prev) / prev) * 100);
    };

    const activeSearchers = users.filter((u) => u.totalSearches > 0).length;

    return NextResponse.json(
      {
        summary: {
          totalUsers: users.length,
          paidUsers: paidUsersCount,
          freeUsers: users.length - paidUsersCount,
          totalRevenue,
          completedPaymentsCount,
          totalSearchesLogged,
          uniqueKeywords: keywordMap.size,
          personalizedUsers: preferences.length,
          dbOnlineCount,
        },
        growth: {
          dau,
          wau,
          mau,
          newUsers7d,
          newUsersPrev7d,
          newUsers30d,
          newUsersGrowthPct: calcGrowthPct(newUsers7d, newUsersPrev7d),
          searchesToday,
          searches7d,
          searchesPrev7d,
          searchesGrowthPct: calcGrowthPct(searches7d, searchesPrev7d),
          avgSearchesPerDay7d: Math.round((searches7d / 7) * 10) / 10,
          avgSearchesPerActiveUser:
            activeSearchers > 0
              ? Math.round((users.reduce((s, u) => s + u.totalSearches, 0) / activeSearchers) * 10) / 10
              : 0,
          revenue7d,
          revenuePrev7d,
          revenue30d,
          revenueGrowthPct: calcGrowthPct(revenue7d, revenuePrev7d),
          conversionRate:
            users.length > 0 ? Math.round((paidUsersCount / users.length) * 1000) / 10 : 0,
          dailySeries,
          frequencyBuckets,
        },
        users,
        keywordStats,
        personalizations,
        payments: payments.slice(0, 200),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[AdminOverviewAPI] Unexpected error:", err);
    return NextResponse.json(
      { error: "Lỗi tải dữ liệu quản trị" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

