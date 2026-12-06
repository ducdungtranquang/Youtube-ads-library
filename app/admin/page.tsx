"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/header";
import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BUDGET_OPTIONS,
  MARKET_OPTIONS,
  USE_CASE_OPTIONS,
  UserPreferences,
} from "@/lib/personalization";
import { getIndustryLabel } from "@/lib/constants/industries";
import { BILLING_CYCLES, SUBSCRIPTION_PLANS } from "@/lib/subscription-plans";
import {
  CreditCard,
  Crown,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Users,
} from "lucide-react";

interface AdminUserItem {
  id: string;
  email: string | null;
  fullName: string | null;
  provider: string;
  createdAt: string | null;
  lastSignInAt: string | null;
  lastVisitAt: string | null;
  plan: "free" | "unlimited";
  rawPlan: string;
  isPaidActive: boolean;
  isExpired: boolean;
  isAdmin: boolean;
  subscriptionStart: string | null;
  subscriptionEnd: string | null;
  todaySearches: number;
  totalSearches: number;
  referredBy: string | null;
  totalPaid: number;
  paymentCount: number;
  lastPaidAt: string | null;
  preferences: UserPreferences | null;
}

interface AdminKeywordStat {
  keywordNorm: string;
  keyword: string;
  searches: number;
  distinctUsers: number;
  countries: string[];
  avgResults: number | null;
  lastSearchedAt: string | null;
}

interface AdminPersonalizationItem {
  userId: string;
  email: string | null;
  fullName: string | null;
  markets: string[];
  industries: string[];
  budgetRange: string | null;
  useCase: string | null;
  onboardedAt: string | null;
  onboardingSkippedAt: string | null;
  updatedAt: string | null;
}

interface AdminPaymentItem {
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

interface AdminOverviewData {
  summary: {
    totalUsers: number;
    paidUsers: number;
    freeUsers: number;
    totalRevenue: number;
    completedPaymentsCount: number;
    totalSearchesLogged: number;
    uniqueKeywords: number;
    personalizedUsers: number;
  };
  users: AdminUserItem[];
  keywordStats: AdminKeywordStat[];
  personalizations: AdminPersonalizationItem[];
  payments: AdminPaymentItem[];
}

function formatDateTimeVi(value?: string | null): string {
  if (!value) return "—";
  const ms = Date.parse(value);
  if (isNaN(ms)) return "—";
  return new Date(ms).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateVi(value?: string | null): string {
  if (!value) return "—";
  const ms = Date.parse(value);
  if (isNaN(ms)) return "—";
  return new Date(ms).toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function toDateKeyVn(value?: string | null): string | null {
  if (!value) return null;
  const ms = Date.parse(value);
  if (isNaN(ms)) return null;
  return new Date(ms).toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
}

function formatVnd(amount?: number | null): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
  }).format(Number(amount || 0));
}

function getMarketLabel(code: string): string {
  const found = MARKET_OPTIONS.find((m) => m.value === code.toLowerCase());
  return found ? `${found.flag} ${found.label}` : code.toUpperCase();
}

function getBudgetLabel(val?: string | null): string {
  if (!val) return "—";
  return BUDGET_OPTIONS.find((b) => b.value === val)?.label || val;
}

function getUseCaseLabel(val?: string | null): string {
  if (!val) return "—";
  return USE_CASE_OPTIONS.find((u) => u.value === val)?.label || val;
}

export default function AdminPage() {
  const { user, session, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [data, setData] = useState<AdminOverviewData | null>(null);

  // Filters & sorting
  const [userQuery, setUserQuery] = useState("");
  const [paidFilter, setPaidFilter] = useState<"all" | "paid" | "free" | "expired" | "admin">("all");
  const [userSort, setUserSort] = useState<"last_visit" | "searches" | "today_searches" | "paid" | "last_paid" | "created">("last_visit");

  const [keywordQuery, setKeywordQuery] = useState("");
  const [prefQuery, setPrefQuery] = useState("");
  const [prefStatusFilter, setPrefStatusFilter] = useState<"all" | "onboarded" | "skipped">("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<"all" | "completed" | "pending" | "expired">("all");
  const [paymentDateFrom, setPaymentDateFrom] = useState("");
  const [paymentDateTo, setPaymentDateTo] = useState("");
  const [paymentSort, setPaymentSort] = useState<"date_desc" | "date_asc" | "amount_desc" | "amount_asc">("date_desc");

  useEffect(() => {
    document.title = "Quản trị hệ thống (Admin) | Ads Spy Tool";
  }, []);

  const fetchOverview = useCallback(async () => {
    if (!session?.access_token) {
      setLoading(false);
      setErrorStatus(401);
      setErrorMsg("Vui lòng đăng nhập để truy cập trang quản trị.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setErrorStatus(null);
    try {
      const res = await fetch("/api/admin/overview", {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorStatus(res.status);
        setErrorMsg(json?.error || "Không có quyền truy cập trang quản trị.");
        setData(null);
        return;
      }
      setData(json as AdminOverviewData);
    } catch {
      setErrorStatus(500);
      setErrorMsg("Không thể tải dữ liệu quản trị. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !session?.access_token) {
      setLoading(false);
      setErrorStatus(401);
      setErrorMsg("Vui lòng đăng nhập bằng tài khoản Admin để tiếp tục.");
      return;
    }
    fetchOverview();
  }, [authLoading, user, session?.access_token, fetchOverview]);

  const filteredUsers = useMemo(() => {
    if (!data?.users) return [];
    const q = userQuery.trim().toLowerCase();

    const list = data.users.filter((u) => {
      if (paidFilter === "paid" && !u.isPaidActive) return false;
      if (paidFilter === "free" && u.isPaidActive) return false;
      if (paidFilter === "expired" && !u.isExpired) return false;
      if (paidFilter === "admin" && !u.isAdmin) return false;

      if (q) {
        const hay = `${u.email || ""} ${u.fullName || ""} ${u.referredBy || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (userSort === "searches") {
        return b.totalSearches - a.totalSearches || b.todaySearches - a.todaySearches;
      }
      if (userSort === "today_searches") {
        return b.todaySearches - a.todaySearches || b.totalSearches - a.totalSearches;
      }
      if (userSort === "paid") {
        return b.totalPaid - a.totalPaid || (b.isPaidActive ? 1 : 0) - (a.isPaidActive ? 1 : 0);
      }
      if (userSort === "last_paid") {
        return Date.parse(b.lastPaidAt || "1970-01-01") - Date.parse(a.lastPaidAt || "1970-01-01");
      }
      if (userSort === "created") {
        return Date.parse(b.createdAt || "1970-01-01") - Date.parse(a.createdAt || "1970-01-01");
      }
      // Default: last_visit
      return Date.parse(b.lastVisitAt || "1970-01-01") - Date.parse(a.lastVisitAt || "1970-01-01");
    });

    return list;
  }, [data?.users, userQuery, paidFilter, userSort]);

  const filteredKeywords = useMemo(() => {
    if (!data?.keywordStats) return [];
    const q = keywordQuery.trim().toLowerCase();
    if (!q) return data.keywordStats;
    return data.keywordStats.filter(
      (k) => k.keyword.toLowerCase().includes(q) || k.keywordNorm.includes(q)
    );
  }, [data?.keywordStats, keywordQuery]);

  const filteredPersonalizations = useMemo(() => {
    if (!data?.personalizations) return [];
    const q = prefQuery.trim().toLowerCase();
    return data.personalizations.filter((p) => {
      if (prefStatusFilter === "onboarded" && !p.onboardedAt) return false;
      if (prefStatusFilter === "skipped" && !p.onboardingSkippedAt) return false;
      if (q) {
        const hay = `${p.email || ""} ${p.fullName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.personalizations, prefQuery, prefStatusFilter]);

  const filteredPayments = useMemo(() => {
    if (!data?.payments) return [];

    const list = data.payments.filter((p) => {
      if (paymentStatusFilter !== "all" && (p.status || "").toLowerCase() !== paymentStatusFilter) {
        return false;
      }
      if (paymentDateFrom || paymentDateTo) {
        const payDateKey = toDateKeyVn(p.paid_at || p.created_at);
        if (!payDateKey) return false;
        if (paymentDateFrom && payDateKey < paymentDateFrom) return false;
        if (paymentDateTo && payDateKey > paymentDateTo) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const timeA = Date.parse(a.paid_at || a.created_at || "1970-01-01");
      const timeB = Date.parse(b.paid_at || b.created_at || "1970-01-01");
      const amtA = Number(a.amount || 0);
      const amtB = Number(b.amount || 0);

      if (paymentSort === "date_asc") return timeA - timeB;
      if (paymentSort === "amount_desc") return amtB - amtA || timeB - timeA;
      if (paymentSort === "amount_asc") return amtA - amtB || timeB - timeA;
      return timeB - timeA;
    });

    return list;
  }, [data?.payments, paymentStatusFilter, paymentDateFrom, paymentDateTo, paymentSort]);

  const filteredPaymentsCompletedTotal = useMemo(() => {
    return filteredPayments
      .filter((p) => (p.status || "").toLowerCase() === "completed")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  }, [filteredPayments]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header />

      <main className="container max-w-7xl mx-auto px-4 md:px-6 py-8">
        {authLoading || loading ? (
          <div className="flex flex-col items-center justify-center py-28 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mb-3" />
            <p className="text-sm font-medium text-slate-500">Đang xác thực quyền &amp; tải dữ liệu Admin...</p>
          </div>
        ) : errorMsg || !data ? (
          <Card className="max-w-lg mx-auto border-slate-200 bg-white shadow-lg rounded-2xl mt-8">
            <CardContent className="p-8 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-100">
                <Lock className="h-7 w-7" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-xl font-bold text-slate-900">
                  {errorStatus === 401 ? "Yêu cầu đăng nhập" : "Không có quyền truy cập"}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">{errorMsg}</p>
              </div>
              <div className="pt-2 flex justify-center gap-3">
                {errorStatus === 401 ? (
                  <Button asChild className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl">
                    <Link href="/login">Đăng nhập ngay</Link>
                  </Button>
                ) : (
                  <Button asChild variant="outline" className="rounded-xl">
                    <Link href="/dashboard">Về Dashboard</Link>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Header Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold mb-2">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Khu vực Admin • Gói 2099</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                  Quản Trị Khách Hàng &amp; Dữ Liệu Search
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  Theo dõi danh sách user, trạng thái trả phí, lượt truy cập, từ khóa tìm kiếm và cấu hình cá nhân hóa.
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={fetchOverview}
                className="h-10 px-4 rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs shrink-0 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-2" />
                Làm mới dữ liệu
              </Button>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="border-slate-200 bg-white rounded-2xl shadow-xs">
                <CardContent className="p-5 flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tổng khách hàng</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{data.summary.totalUsers}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      <span className="font-bold text-indigo-600">{data.summary.paidUsers}</span> trả phí &bull;{" "}
                      <span>{data.summary.freeUsers}</span> miễn phí
                    </p>
                  </div>
                  <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                    <Users className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-200 bg-white rounded-2xl shadow-xs">
                <CardContent className="p-5 flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Doanh thu đã thu</p>
                    <p className="text-2xl font-black text-emerald-700 mt-1">{formatVnd(data.summary.totalRevenue)}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {data.summary.completedPaymentsCount} đơn hàng hoàn tất
                    </p>
                  </div>
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                    <CreditCard className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-200 bg-white rounded-2xl shadow-xs">
                <CardContent className="p-5 flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Thống kê từ khóa</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{data.summary.uniqueKeywords}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Từ {data.summary.totalSearchesLogged} lượt search đã ghi nhận
                    </p>
                  </div>
                  <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-200 bg-white rounded-2xl shadow-xs">
                <CardContent className="p-5 flex items-start justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Cá nhân hóa User</p>
                    <p className="text-2xl font-black text-slate-900 mt-1">{data.summary.personalizedUsers}</p>
                    <p className="text-xs text-slate-500 mt-1">User đã lưu / onboard bộ lọc</p>
                  </div>
                  <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100">
                    <SlidersHorizontal className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Main Tabs */}
            <Tabs defaultValue="users" className="space-y-4">
              <TabsList className="bg-white border border-slate-200 p-1 rounded-xl h-auto flex-wrap justify-start">
                <TabsTrigger value="users" className="rounded-lg text-xs sm:text-sm font-semibold px-3.5 py-2 cursor-pointer">
                  Khách hàng ({filteredUsers.length})
                </TabsTrigger>
                <TabsTrigger value="keywords" className="rounded-lg text-xs sm:text-sm font-semibold px-3.5 py-2 cursor-pointer">
                  Thống kê từ khóa ({filteredKeywords.length})
                </TabsTrigger>
                <TabsTrigger value="personalizations" className="rounded-lg text-xs sm:text-sm font-semibold px-3.5 py-2 cursor-pointer">
                  Cá nhân hóa User ({filteredPersonalizations.length})
                </TabsTrigger>
                <TabsTrigger value="packages" className="rounded-lg text-xs sm:text-sm font-semibold px-3.5 py-2 cursor-pointer">
                  Gói trả phí &amp; Giao dịch ({filteredPayments.length})
                </TabsTrigger>
              </TabsList>

              {/* TAB 1: USERS */}
              <TabsContent value="users">
                <Card className="border-slate-200 bg-white rounded-2xl shadow-xs">
                  <CardHeader className="pb-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div>
                        <CardTitle className="text-base font-bold">Danh sách khách hàng</CardTitle>
                        <CardDescription>
                          Lọc theo gói trả phí, sắp xếp theo lượt truy cập gần nhất hoặc lượt search.
                        </CardDescription>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative w-full sm:w-60">
                          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <Input
                            value={userQuery}
                            onChange={(e) => setUserQuery(e.target.value)}
                            placeholder="Tìm email, tên, mã GT..."
                            className="pl-9 h-9 text-xs rounded-xl bg-white border-slate-200"
                          />
                        </div>

                        <Select
                          value={paidFilter}
                          onValueChange={(v) => setPaidFilter(v as typeof paidFilter)}
                        >
                          <SelectTrigger className="h-9 w-[170px] text-xs rounded-xl bg-white border-slate-200">
                            <SelectValue placeholder="Lọc trả phí" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Tất cả tài khoản</SelectItem>
                            <SelectItem value="paid">Đã trả phí (Unlimited)</SelectItem>
                            <SelectItem value="free">Miễn phí (Free)</SelectItem>
                            <SelectItem value="expired">Đã hết hạn gói</SelectItem>
                            <SelectItem value="admin">Tài khoản 2099</SelectItem>
                          </SelectContent>
                        </Select>

                        <Select
                          value={userSort}
                          onValueChange={(v) => setUserSort(v as typeof userSort)}
                        >
                          <SelectTrigger className="h-9 w-[190px] text-xs rounded-xl bg-white border-slate-200">
                            <SelectValue placeholder="Sắp xếp" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="last_visit">Truy cập gần nhất</SelectItem>
                            <SelectItem value="searches">Tổng lượt search</SelectItem>
                            <SelectItem value="today_searches">Search hôm nay</SelectItem>
                            <SelectItem value="paid">Tổng tiền đã trả</SelectItem>
                            <SelectItem value="last_paid">Ngày thanh toán gần nhất</SelectItem>
                            <SelectItem value="created">Ngày đăng ký mới nhất</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-y border-slate-200 bg-slate-50/80 text-slate-600 font-bold">
                          <th className="py-3 px-4">Khách hàng</th>
                          <th className="py-3 px-4">Gói &amp; Hạn sử dụng</th>
                          <th className="py-3 px-4">Truy cập gần nhất</th>
                          <th className="py-3 px-4 text-right">Lượt search</th>
                          <th className="py-3 px-4 text-right">Đã thanh toán</th>
                          <th className="py-3 px-4">Cá nhân hóa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredUsers.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-10 text-center text-slate-400">
                              Không tìm thấy khách hàng phù hợp với bộ lọc.
                            </td>
                          </tr>
                        ) : (
                          filteredUsers.map((u) => (
                            <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-900">{u.email || "Chưa có email"}</div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                  <span>{u.fullName || "Người dùng"}</span>
                                  <span>&bull;</span>
                                  <span className="uppercase">{u.provider}</span>
                                  {u.referredBy && (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                      GT: {u.referredBy}
                                    </Badge>
                                  )}
                                </div>
                              </td>

                              <td className="py-3 px-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {u.isAdmin ? (
                                    <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-[10px] font-bold">
                                      Admin 2099
                                    </Badge>
                                  ) : u.isPaidActive ? (
                                    <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200 text-[10px] font-bold">
                                      <Crown className="h-3 w-3 mr-1" />
                                      Unlimited
                                    </Badge>
                                  ) : u.isExpired ? (
                                    <Badge className="bg-rose-100 text-rose-700 border-rose-200 text-[10px] font-bold">
                                      Hết hạn
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-slate-600 text-[10px]">
                                      Miễn phí
                                    </Badge>
                                  )}
                                </div>
                                {u.subscriptionEnd && (
                                  <div className="text-[11px] text-slate-500 mt-1">
                                    HSD: {formatDateVi(u.subscriptionEnd)}
                                  </div>
                                )}
                              </td>

                              <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                                <div>{formatDateTimeVi(u.lastVisitAt)}</div>
                                <div className="text-[11px] text-slate-400">
                                  ĐK: {formatDateVi(u.createdAt)}
                                </div>
                              </td>

                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="font-bold text-slate-900">{u.totalSearches} lượt</div>
                                <div className="text-[11px] text-slate-500">Hôm nay: {u.todaySearches}</div>
                              </td>

                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="font-bold text-emerald-700">
                                  {u.totalPaid > 0 ? formatVnd(u.totalPaid) : "0₫"}
                                </div>
                                {u.paymentCount > 0 && (
                                  <div className="text-[11px] text-slate-500">{u.paymentCount} đơn</div>
                                )}
                              </td>

                              <td className="py-3 px-4 max-w-[240px]">
                                {u.preferences ? (
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap gap-1">
                                      {(u.preferences.markets || []).slice(0, 3).map((m) => (
                                        <span
                                          key={m}
                                          className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium"
                                        >
                                          {getMarketLabel(m)}
                                        </span>
                                      ))}
                                      {(u.preferences.industries || []).slice(0, 2).map((ind) => (
                                        <span
                                          key={ind}
                                          className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-medium"
                                        >
                                          {getIndustryLabel(ind)}
                                        </span>
                                      ))}
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      {getUseCaseLabel(u.preferences.use_case)}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-slate-400">Chưa thiết lập</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* TAB 2: KEYWORD STATS */}
              <TabsContent value="keywords">
                <Card className="border-slate-200 bg-white rounded-2xl shadow-xs">
                  <CardHeader className="pb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <CardTitle className="text-base font-bold">Thống kê từ khóa tìm kiếm</CardTitle>
                        <CardDescription>
                          Gom nhóm từ bảng user_searches theo keyword chuẩn hóa (top 200 từ khóa gần nhất).
                        </CardDescription>
                      </div>
                      <div className="relative w-full sm:w-64">
                        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                          value={keywordQuery}
                          onChange={(e) => setKeywordQuery(e.target.value)}
                          placeholder="Lọc theo từ khóa..."
                          className="pl-9 h-9 text-xs rounded-xl bg-white border-slate-200"
                        />
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-y border-slate-200 bg-slate-50/80 text-slate-600 font-bold">
                          <th className="py-3 px-4">#</th>
                          <th className="py-3 px-4">Từ khóa</th>
                          <th className="py-3 px-4 text-right">Lượt tìm</th>
                          <th className="py-3 px-4 text-right">Số user</th>
                          <th className="py-3 px-4">Quốc gia</th>
                          <th className="py-3 px-4 text-right">KQ trung bình</th>
                          <th className="py-3 px-4">Tìm gần nhất</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredKeywords.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-slate-400">
                              Chưa có dữ liệu thống kê từ khóa.
                            </td>
                          </tr>
                        ) : (
                          filteredKeywords.map((kw, idx) => (
                            <tr key={kw.keywordNorm} className="hover:bg-slate-50/80">
                              <td className="py-3 px-4 text-slate-400 font-mono">{idx + 1}</td>
                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900">{kw.keyword}</div>
                                <div className="text-[11px] text-slate-400">{kw.keywordNorm}</div>
                              </td>
                              <td className="py-3 px-4 text-right font-bold text-indigo-700">{kw.searches}</td>
                              <td className="py-3 px-4 text-right font-semibold text-slate-700">{kw.distinctUsers}</td>
                              <td className="py-3 px-4">
                                <div className="flex flex-wrap gap-1">
                                  {kw.countries.length > 0 ? (
                                    kw.countries.map((c) => (
                                      <Badge key={c} variant="outline" className="text-[10px]">
                                        {c}
                                      </Badge>
                                    ))
                                  ) : (
                                    <span className="text-slate-400">Tất cả</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right text-slate-600">
                                {kw.avgResults != null ? kw.avgResults : "—"}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                                {formatDateTimeVi(kw.lastSearchedAt)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* TAB 3: PERSONALIZATIONS */}
              <TabsContent value="personalizations">
                <Card className="border-slate-200 bg-white rounded-2xl shadow-xs">
                  <CardHeader className="pb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <CardTitle className="text-base font-bold">Danh sách cá nhân hóa User</CardTitle>
                        <CardDescription>
                          Thị trường, ngành hàng, ngân sách và mục đích sử dụng của từng user.
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative w-full sm:w-56">
                          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <Input
                            value={prefQuery}
                            onChange={(e) => setPrefQuery(e.target.value)}
                            placeholder="Tìm email hoặc tên..."
                            className="pl-9 h-9 text-xs rounded-xl bg-white border-slate-200"
                          />
                        </div>
                        <Select
                          value={prefStatusFilter}
                          onValueChange={(v) => setPrefStatusFilter(v as typeof prefStatusFilter)}
                        >
                          <SelectTrigger className="h-9 w-[160px] text-xs rounded-xl bg-white border-slate-200">
                            <SelectValue placeholder="Trạng thái" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Tất cả</SelectItem>
                            <SelectItem value="onboarded">Đã hoàn tất</SelectItem>
                            <SelectItem value="skipped">Đã bỏ qua</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-y border-slate-200 bg-slate-50/80 text-slate-600 font-bold">
                          <th className="py-3 px-4">Người dùng</th>
                          <th className="py-3 px-4">Thị trường</th>
                          <th className="py-3 px-4">Ngành hàng</th>
                          <th className="py-3 px-4">Ngân sách / tháng</th>
                          <th className="py-3 px-4">Mục đích</th>
                          <th className="py-3 px-4">Trạng thái</th>
                          <th className="py-3 px-4">Cập nhật</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPersonalizations.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-slate-400">
                              Chưa có dữ liệu cá nhân hóa user.
                            </td>
                          </tr>
                        ) : (
                          filteredPersonalizations.map((p) => (
                            <tr key={p.userId} className="hover:bg-slate-50/80">
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-900">{p.email || p.userId}</div>
                                <div className="text-[11px] text-slate-500">{p.fullName || "—"}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex flex-wrap gap-1">
                                  {p.markets.length > 0 ? (
                                    p.markets.map((m) => (
                                      <Badge key={m} variant="outline" className="text-[10px]">
                                        {getMarketLabel(m)}
                                      </Badge>
                                    ))
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 max-w-[220px]">
                                <div className="flex flex-wrap gap-1">
                                  {p.industries.length > 0 ? (
                                    p.industries.map((ind) => (
                                      <Badge
                                        key={ind}
                                        className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px]"
                                      >
                                        {getIndustryLabel(ind)}
                                      </Badge>
                                    ))
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                                {getBudgetLabel(p.budgetRange)}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                                {getUseCaseLabel(p.useCase)}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                {p.onboardedAt ? (
                                  <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px]">
                                    Đã hoàn tất
                                  </Badge>
                                ) : p.onboardingSkippedAt ? (
                                  <Badge variant="outline" className="text-amber-700 border-amber-300 text-[10px]">
                                    Đã bỏ qua
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-slate-500 text-[10px]">
                                    Mặc định
                                  </Badge>
                                )}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                                {formatDateTimeVi(p.updatedAt)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* TAB 4: PAID PACKAGES & PAYMENTS */}
              <TabsContent value="packages" className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {Object.values(BILLING_CYCLES).map((cycle) => (
                    <Card key={cycle.id} className="border-slate-200 bg-white rounded-2xl shadow-xs">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm font-bold text-slate-900">
                            {SUBSCRIPTION_PLANS.unlimited.name} &bull; {cycle.name}
                          </CardTitle>
                          {cycle.popular && (
                            <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 text-[10px]">
                              Phổ biến
                            </Badge>
                          )}
                        </div>
                        <CardDescription className="text-xs">{cycle.label}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-1 text-xs text-slate-600">
                        <div className="text-xl font-black text-indigo-700">{cycle.totalPriceFormatted}</div>
                        <div>Thời hạn: {cycle.months} tháng</div>
                        {cycle.savings && <div className="text-emerald-600 font-semibold">{cycle.savings}</div>}
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <Card className="border-slate-200 bg-white rounded-2xl shadow-xs">
                  <CardHeader className="pb-4">
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <CardTitle className="text-base font-bold">Lịch sử giao dịch gói trả phí</CardTitle>
                          <CardDescription>
                            Danh sách đơn thanh toán PayOS / chuyển khoản. Tổng thu đã lọc:{" "}
                            <strong className="text-emerald-700">{formatVnd(filteredPaymentsCompletedTotal)}</strong>
                          </CardDescription>
                        </div>
                        {(paymentDateFrom || paymentDateTo) && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setPaymentDateFrom("");
                              setPaymentDateTo("");
                            }}
                            className="h-8 px-2.5 text-xs text-slate-600 hover:text-rose-600 w-fit cursor-pointer"
                          >
                            Xóa lọc ngày
                          </Button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center gap-1.5 text-xs text-slate-600">
                          <span className="font-medium shrink-0">Từ ngày:</span>
                          <Input
                            type="date"
                            value={paymentDateFrom}
                            onChange={(e) => setPaymentDateFrom(e.target.value)}
                            className="h-9 w-[145px] text-xs rounded-xl bg-white border-slate-200"
                          />
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-slate-600">
                          <span className="font-medium shrink-0">Đến ngày:</span>
                          <Input
                            type="date"
                            value={paymentDateTo}
                            onChange={(e) => setPaymentDateTo(e.target.value)}
                            className="h-9 w-[145px] text-xs rounded-xl bg-white border-slate-200"
                          />
                        </div>

                        <Select
                          value={paymentStatusFilter}
                          onValueChange={(v) => setPaymentStatusFilter(v as typeof paymentStatusFilter)}
                        >
                          <SelectTrigger className="h-9 w-[170px] text-xs rounded-xl bg-white border-slate-200">
                            <SelectValue placeholder="Trạng thái đơn" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Tất cả trạng thái</SelectItem>
                            <SelectItem value="completed">Thành công (completed)</SelectItem>
                            <SelectItem value="pending">Đang chờ (pending)</SelectItem>
                            <SelectItem value="expired">Hết hạn (expired)</SelectItem>
                          </SelectContent>
                        </Select>

                        <Select
                          value={paymentSort}
                          onValueChange={(v) => setPaymentSort(v as typeof paymentSort)}
                        >
                          <SelectTrigger className="h-9 w-[195px] text-xs rounded-xl bg-white border-slate-200">
                            <SelectValue placeholder="Sắp xếp" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="date_desc">Ngày thanh toán mới nhất</SelectItem>
                            <SelectItem value="date_asc">Ngày thanh toán cũ nhất</SelectItem>
                            <SelectItem value="amount_desc">Số tiền cao nhất</SelectItem>
                            <SelectItem value="amount_asc">Số tiền thấp nhất</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-y border-slate-200 bg-slate-50/80 text-slate-600 font-bold">
                          <th className="py-3 px-4">Mã đơn</th>
                          <th className="py-3 px-4">Email khách hàng</th>
                          <th className="py-3 px-4">Gói</th>
                          <th className="py-3 px-4 text-right">Số tiền</th>
                          <th className="py-3 px-4">Trạng thái</th>
                          <th className="py-3 px-4">Mã GT</th>
                          <th className="py-3 px-4">Thời gian</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPayments.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-slate-400">
                              Chưa có giao dịch nào phù hợp.
                            </td>
                          </tr>
                        ) : (
                          filteredPayments.map((pay, idx) => {
                            const status = (pay.status || "pending").toLowerCase();
                            return (
                              <tr key={`${pay.id || pay.order_code || idx}`} className="hover:bg-slate-50/80">
                                <td className="py-3 px-4 font-mono font-bold text-slate-900">
                                  #{pay.order_code || "—"}
                                </td>
                                <td className="py-3 px-4 text-slate-700">{pay.user_email || pay.user_id || "—"}</td>
                                <td className="py-3 px-4 uppercase font-semibold text-slate-700">
                                  {pay.plan_id || "unlimited"}
                                </td>
                                <td className="py-3 px-4 text-right font-bold text-emerald-700">
                                  {formatVnd(pay.amount)}
                                </td>
                                <td className="py-3 px-4">
                                  {status === "completed" ? (
                                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px]">
                                      Thành công
                                    </Badge>
                                  ) : status === "pending" ? (
                                    <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-[10px]">
                                      Đang chờ
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-slate-500 text-[10px]">
                                      {status}
                                    </Badge>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-slate-600">{pay.referral_code || "—"}</td>
                                <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                                  {formatDateTimeVi(pay.paid_at || pay.created_at)}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>
    </div>
  );
}

