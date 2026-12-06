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
  referred_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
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
    const [profilesRes, paymentsRes, prefsRes, searchesRes] = await Promise.all([
      supabaseAdmin
        .from("user_profiles")
        .select(
          "id, email, subscription_plan, subscription_status, subscription_start, subscription_end, daily_search_count, last_search_date, referred_by, created_at, updated_at"
        )
        .order("created_at", { ascending: false })
        .limit(3000),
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

      // Determine most recent activity (last sign-in vs last search vs profile update)
      const candidates = [
        authUser?.lastSignInAt || null,
        searchStat?.lastSearchAt || null,
        prof?.last_search_date || null,
        prof?.updated_at || null,
      ].filter((d): d is string => Boolean(d));
      candidates.sort((a, b) => Date.parse(b) - Date.parse(a));
      const lastVisitAt = candidates[0] || authUser?.createdAt || prof?.created_at || null;

      return {
        id,
        email: authUser?.email || prof?.email || null,
        fullName: authUser?.fullName || null,
        provider: authUser?.provider || "email",
        createdAt: authUser?.createdAt || prof?.created_at || null,
        lastSignInAt: authUser?.lastSignInAt || null,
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

