"use client"

import React from "react"
import Link from "next/link"
import { Header } from "@/components/header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Heart, Mail, BadgeCheck, Loader2, Search, TrendingUp, DollarSign, ArrowRight, Sparkles, Video, Target, BookOpen, Star, Zap, Gift, Check, Trophy } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { useEffect, useState } from "react"
import { useFavorites } from '@/hooks/use-favorites'
import { supabase } from "@/lib/supabase"
import { SearchQuotaManager, isSubscriptionExpired, formatSubscriptionEndVi } from "@/lib/search-quota"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import { useLanguage } from "@/contexts/language-context"

interface UserProfile {
  subscription_plan?: string | null;
  subscription_status?: string | null;
  subscription_end?: string | null;
  daily_search_count?: number | null;
  last_search_date?: string | null;
  referred_by?: string | null;
}

function DashboardPage() {
  const { isZh } = useLanguage()
  const SUBSCRIPTION_MAP: Record<string, { label: string; color: string; limitText: string }> = {
    free: { label: isZh ? "免费版" : "Miễn phí", color: "text-slate-700 font-bold", limitText: isZh ? "5 次/天" : "5 lượt/ngày" },
    unlimited: { label: isZh ? "不限次套餐" : "Không giới hạn", color: "text-indigo-600 font-bold", limitText: isZh ? "无限次 (∞)" : "Không giới hạn (∞)" },
    ultra: { label: isZh ? "Ultra (1对1支持)" : "Ultra (Hỗ trợ 1-1)", color: "text-amber-600 font-bold", limitText: isZh ? "无限次 (∞) + 1对1" : "Không giới hạn (∞) + 1-1" },
    personal: { label: isZh ? "不限次套餐" : "Không giới hạn", color: "text-indigo-600 font-bold", limitText: isZh ? "无限次 (∞)" : "Không giới hạn (∞)" },
    business: { label: isZh ? "不限次套餐" : "Không giới hạn", color: "text-indigo-600 font-bold", limitText: isZh ? "无限次 (∞)" : "Không giới hạn (∞)" },
    company: { label: isZh ? "不限次套餐" : "Không giới hạn", color: "text-indigo-600 font-bold", limitText: isZh ? "无限次 (∞)" : "Không giới hạn (∞)" },
  };
  const { user } = useAuth()
  const { getFavoritesCounts, loading: countsLoading } = useFavorites()
  const [counts, setCounts] = useState({ video: 0, offer: 0, affiliate: 0, brand: 0, company: 0, facebook_ad: 0, winning_product: 0 })
  const [loading, setLoading] = useState(true)
  const [dbProfile, setDbProfile] = useState<UserProfile | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("user_profile_cache");
        if (cached) return JSON.parse(cached) as UserProfile;
      } catch {}
    }
    return null;
  });
  const [mounted, setMounted] = useState(false)
  const [inputReferralCode, setInputReferralCode] = useState("")
  const [isApplyingRef, setIsApplyingRef] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    async function loadCounts() {
      if (!user) return setLoading(false)
      setLoading(true)
      const data = await getFavoritesCounts()
      if (data) setCounts(data as typeof counts);
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('subscription_plan, subscription_status, subscription_end, daily_search_count, last_search_date, referred_by')
        .eq('id', user.id)
        .maybeSingle()

      if (profile) {
        let activeProfile = profile;
        const rawPlan = (profile.subscription_plan || profile.subscription_status || 'free').toLowerCase();
        const isExpired = rawPlan !== 'free' && isSubscriptionExpired(profile.subscription_end);
        const currentPlan = isExpired ? 'free' : rawPlan;
        if (currentPlan === 'free') {
          try {
            const syncRes = await fetch(`/api/user/search-quota?userId=${encodeURIComponent(user.id)}`);
            const syncJson = await syncRes.json();
            if (syncJson?.plan === 'unlimited') {
              activeProfile = {
                ...profile,
                subscription_plan: 'unlimited',
                subscription_status: 'unlimited',
                subscription_end: syncJson.subscription_end ?? profile.subscription_end,
              };
            } else if (isExpired) {
              activeProfile = {
                ...profile,
                subscription_plan: 'free',
                subscription_status: 'free',
              };
            }
          } catch {}
        }
        setDbProfile(activeProfile)
        try {
          localStorage.setItem("user_profile_cache", JSON.stringify(activeProfile));
        } catch {}
      }
      setLoading(false)
    }
    loadCounts()
  }, [user, getFavoritesCounts])

  const handleApplyReferral = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputReferralCode.trim() || !user) return

    setIsApplyingRef(true)
    try {
      const res = await fetch('/api/user/apply-referral', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          referralCode: inputReferralCode.trim().toUpperCase(),
        }),
      })
      const json = await res.json()
      if (json.success) {
        toast.success(json.message || (isZh ? '邀请码使用成功！' : 'Áp dụng mã giới thiệu thành công!'))
        setDbProfile(prev => ({ ...(prev || {}), referred_by: json.referred_by || inputReferralCode.trim().toUpperCase() }))
        setInputReferralCode('')
      } else {
        toast.error(json.message || (isZh ? '无法应用该邀请码。' : 'Không thể áp dụng mã giới thiệu.'))
      }
    } catch {
      toast.error(isZh ? '绑定邀请码时发生错误。' : 'Đã xảy ra lỗi khi liên kết mã giới thiệu.')
    } finally {
      setIsApplyingRef(false)
    }
  }

  const normalizedPlan = SearchQuotaManager.getPlan(user, dbProfile);
  const planInfo = SUBSCRIPTION_MAP[normalizedPlan] || SUBSCRIPTION_MAP.free;
  const isUnlimited = normalizedPlan === 'unlimited';
  const planLimit = isUnlimited ? -1 : 3;
  const today = new Date().toISOString().split('T')[0];
  const lastSearchDate = dbProfile?.last_search_date ? new Date(dbProfile.last_search_date).toISOString().split('T')[0] : null;
  const localUsage = SearchQuotaManager.getLocalUsage('yt', user?.id);
  const searchesToday = lastSearchDate === today
    ? Math.max(dbProfile?.daily_search_count || 0, localUsage.totalUsed)
    : localUsage.totalUsed;
  const searchesRemaining = isUnlimited ? -1 : Math.max(0, planLimit - searchesToday);
  const totalFavorites = counts.video + counts.offer + counts.affiliate + counts.brand + counts.company + (counts.facebook_ad || 0) + (counts.winning_product || 0)

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500 selection:text-white">
      <Header />

      {/* Hero Section */}
      <section className="relative w-full overflow-hidden bg-white py-12 md:py-16 border-b border-slate-200">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f080_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f080_1px,transparent_1px)] bg-[size:3rem_3rem] pointer-events-none" />
        <div className="absolute top-10 left-10 w-72 h-72 bg-indigo-100/50 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-96 h-96 bg-purple-100/50 rounded-full blur-3xl pointer-events-none" />

        <div className="container relative z-10 mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-indigo-50 border border-indigo-200 px-4 py-1.5 text-xs font-bold text-indigo-700 uppercase tracking-wider shadow-2xs">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              {isZh ? "控制面板" : "Bảng điều khiển"}
            </div>
            <h1 className="mb-4 text-3xl font-black tracking-tight text-slate-900 md:text-5xl lg:text-5xl leading-tight">
              {isZh ? "欢迎回来！" : "Chào mừng trở lại!"}
            </h1>
            <p className="text-base md:text-lg text-slate-600 max-w-xl mx-auto leading-relaxed">
              {isZh
                ? "直观、精准地管理您的账户、追踪每日搜索配额及已收藏的广告活动。"
                : "Quản lý tài khoản, theo dõi quota tìm kiếm và các chiến dịch quảng cáo đã lưu một cách trực quan, chính xác."}
            </p>
          </div>
        </div>
      </section>

      <main className="container py-10 relative z-20">
        <div className="max-w-5xl mx-auto">
          {/* Thông báo thời hạn / hết hạn gói Unlimited */}
          {mounted && dbProfile?.subscription_end && isSubscriptionExpired(dbProfile.subscription_end) && (
            <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm text-rose-900 shadow-2xs">
              <div className="space-y-0.5">
                <p className="font-bold text-rose-950">
                  {isZh
                    ? `⚠️ 您的 Unlimited 套餐已于 ${formatSubscriptionEndVi(dbProfile.subscription_end)} 到期`
                    : `⚠️ Gói Unlimited của bạn đã hết hạn vào ngày ${formatSubscriptionEndVi(dbProfile.subscription_end)}`}
                </p>
                <p className="text-xs text-rose-700">
                  {isZh
                    ? "账户已恢复为免费版（每日限搜 5 次，并暂时锁定 Winning Products 爆款库）。"
                    : "Tài khoản hiện quay về gói Miễn phí (giới hạn 5 lượt tìm kiếm/ngày và tạm khóa kho Winning Products)."}
                </p>
              </div>
              <Button asChild size="sm" className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shrink-0">
                <Link href="/pricing">{isZh ? "立即续费 Unlimited" : "Gia hạn Unlimited ngay"}</Link>
              </Button>
            </div>
          )}

          {mounted &&
            normalizedPlan !== "free" &&
            dbProfile?.subscription_end &&
            !isSubscriptionExpired(dbProfile.subscription_end) &&
            (() => {
              const daysLeft = Math.max(
                0,
                Math.ceil((Date.parse(dbProfile.subscription_end) - Date.now()) / (1000 * 60 * 60 * 24))
              );
              if (daysLeft > 5) return null;
              return (
                <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm text-amber-950 shadow-2xs">
                  <div className="space-y-0.5">
                    <p className="font-bold">
                      {isZh
                        ? `⏳ 您的 Unlimited 套餐将于 ${formatSubscriptionEndVi(dbProfile.subscription_end)} 到期（剩余 ${daysLeft} 天）`
                        : `⏳ Gói Unlimited của bạn sắp hết hạn vào ngày ${formatSubscriptionEndVi(dbProfile.subscription_end)} (còn ${daysLeft} ngày)`}
                    </p>
                    <p className="text-xs text-amber-800">
                      {isZh
                        ? "提前续费以免影响无限次搜索与 Winning Products 爆款库使用。"
                        : "Gia hạn sớm để không bị gián đoạn tìm kiếm không giới hạn và kho Winning Products."}
                    </p>
                  </div>
                  <Button asChild size="sm" className="h-9 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0">
                    <Link href="/pricing">{isZh ? "立即续费" : "Gia hạn ngay"}</Link>
                  </Button>
                </div>
              );
            })()}

          {/* Quick Stats Grid */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 mb-8">
            {/* Account Info Card */}
            <Card className="border border-slate-200 bg-white hover:border-slate-300 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 shadow-sm shadow-slate-200/50 rounded-2xl">
              <CardContent className="flex items-center gap-3.5 p-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 border border-blue-100 flex-shrink-0">
                  <Mail className="h-5 w-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider whitespace-nowrap">Email</p>
                  <p className="font-bold text-slate-900 truncate text-sm mt-0.5">{user?.email || (isZh ? '未登录' : 'Chưa đăng nhập')}</p>
                </div>
              </CardContent>
            </Card>

            {/* Subscription Card */}
            <Card className="border border-slate-200 bg-white hover:border-slate-300 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 shadow-sm shadow-slate-200/50 rounded-2xl">
              <CardContent className="flex items-center gap-3.5 p-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 border border-purple-100 flex-shrink-0">
                  <BadgeCheck className="h-5 w-5 text-purple-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider whitespace-nowrap">
                    {isZh ? "当前套餐" : "Gói dịch vụ"}
                  </p>
                  {loading && !dbProfile ? (
                    <div className="h-5 w-24 bg-slate-200 animate-pulse rounded-md mt-1" />
                  ) : (
                    <div className="space-y-1 mt-0.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className={`font-bold text-sm truncate ${planInfo.color}`}>
                            {planInfo.label}
                          </span>
                          {normalizedPlan !== "free" && (
                            <BadgeCheck className={`h-3.5 w-3.5 ${planInfo.color} flex-shrink-0`} />
                          )}
                        </div>
                        {normalizedPlan === "free" && (
                          <Link href="/pricing" className="flex-shrink-0">
                            <span className="inline-flex items-center text-[11px] font-bold text-indigo-600 hover:text-white bg-indigo-50 hover:bg-indigo-600 border border-indigo-200/80 px-2 py-0.5 rounded-full transition-all duration-200 shadow-2xs whitespace-nowrap">
                              {isZh ? "升级 Unlimited ↑" : "Nâng cấp Unlimited ↑"}
                            </span>
                          </Link>
                        )}
                      </div>
                      {dbProfile?.subscription_end && (
                        <p className="text-[11px] text-slate-500 font-medium">
                          {isSubscriptionExpired(dbProfile.subscription_end) ? (
                            <span className="text-rose-600 font-semibold">
                              {isZh
                                ? `Unlimited 已于 ${formatSubscriptionEndVi(dbProfile.subscription_end)} 到期`
                                : `Đã hết hạn Unlimited ngày ${formatSubscriptionEndVi(dbProfile.subscription_end)}`}
                            </span>
                          ) : normalizedPlan !== "free" ? (
                            <span>
                              {isZh ? "有效期至：" : "Hạn sử dụng đến:"}{" "}
                              <strong className="text-slate-800">
                                {formatSubscriptionEndVi(dbProfile.subscription_end)}
                              </strong>
                            </span>
                          ) : null}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Search Quota Card */}
            <Card className="border border-slate-200 bg-white hover:border-slate-300 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 shadow-sm shadow-slate-200/50 rounded-2xl">
              <CardContent className="flex items-center gap-3.5 p-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-100 flex-shrink-0">
                  <Search className="h-5 w-5 text-indigo-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider whitespace-nowrap">
                    {isZh ? "今日搜索次数" : "Tìm kiếm hôm nay"}
                  </p>
                  <p className="font-black text-slate-900 text-sm mt-0.5 truncate">
                    {!mounted || (loading && !dbProfile) ? (
                      <span className="inline-block h-5 w-28 bg-slate-200 animate-pulse rounded-md mt-0.5" />
                    ) : isUnlimited ? (
                      <span className="text-purple-600 font-bold">{isZh ? "无限次 ∞" : "Không giới hạn ∞"}</span>
                    ) : (
                      <span>
                        <span className="text-indigo-600">{searchesRemaining}</span> / {planLimit} {isZh ? "次剩余" : "còn lại"}
                      </span>
                    )}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Favorites Card */}
            <Card className="border border-slate-200 bg-white hover:border-slate-300 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 shadow-sm shadow-slate-200/50 rounded-2xl">
              <CardContent className="flex items-center gap-3.5 p-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 border border-rose-100 flex-shrink-0">
                  <Heart className="h-5 w-5 text-rose-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider whitespace-nowrap">
                    {isZh ? "收藏总数" : "Tổng yêu thích"}
                  </p>
                  <p className="font-black text-slate-900 text-base mt-0.5">
                    {loading ? <Loader2 className="inline h-4 w-4 animate-spin text-slate-400" /> : totalFavorites}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Favorites Detail */}
            <Card className="border border-slate-200 bg-white shadow-md shadow-slate-200/50 rounded-2xl">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 text-white shadow-md shadow-rose-500/20">
                    <Heart className="h-6 w-6" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-bold text-slate-900">
                      {isZh ? "已收藏项目" : "Mục đã lưu"}
                    </CardTitle>
                    <CardDescription className="text-slate-500 text-xs">
                      {isZh ? "已标记收藏的各类资源明细" : "Chi tiết các tài nguyên đã đánh dấu bookmark"}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3.5">
                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:bg-white hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="bg-rose-50 border border-rose-100 p-2 rounded-lg">
                      <Video className="h-5 w-5 text-rose-600" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium">Video Ads</p>
                      <p className="font-extrabold text-slate-900 text-lg">{counts.video}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:bg-white hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="bg-emerald-50 border border-emerald-100 p-2 rounded-lg">
                      <Target className="h-5 w-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium">Offers</p>
                      <p className="font-extrabold text-slate-900 text-lg">{counts.offer}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:bg-white hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="bg-blue-50 border border-blue-100 p-2 rounded-lg">
                      <DollarSign className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium">Affiliates</p>
                      <p className="font-extrabold text-slate-900 text-lg">{counts.affiliate}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:bg-white hover:border-slate-300 hover:shadow-xs transition-all">
                    <div className="bg-amber-50 border border-amber-100 p-2 rounded-lg">
                      <Star className="h-5 w-5 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium">{isZh ? "品牌" : "Thương hiệu"}</p>
                      <p className="font-extrabold text-slate-900 text-lg">{counts.brand}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card className="border border-slate-200 bg-white shadow-md shadow-slate-200/50 rounded-2xl">
              <CardHeader className="pb-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-md shadow-indigo-500/20">
                    <Zap className="h-6 w-6" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-bold text-slate-900">
                      {isZh ? "快捷入口" : "Truy cập nhanh"}
                    </CardTitle>
                    <CardDescription className="text-slate-500 text-xs">
                      {isZh ? "核心广告研究工具" : "Các công cụ Nghiên cứu chính"}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href="/winning-products" className="block">
                  <div className="flex items-center gap-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-amber-300 hover:shadow-md transition-all cursor-pointer group">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 border border-amber-100 group-hover:bg-amber-500 transition-colors">
                      <Trophy className="h-5 w-5 text-amber-600 group-hover:text-white transition-colors" />
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-slate-900 group-hover:text-amber-600 transition-colors text-sm">
                        {isZh ? "爆款产品库 (Winning Products)" : "Kho Sản Phẩm Win (Winning Products)"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {isZh ? "500+ 越南及全球爆款，附带广告与落地页链接" : "500+ Sản phẩm win thị trường VN & Global, kèm link ads & landing"}
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-1 transition-all" />
                  </div>
                </Link>

                <Link href="/mkt" className="block">
                  <div className="flex items-center gap-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-purple-300 hover:shadow-md transition-all cursor-pointer group">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 border border-purple-100 group-hover:bg-purple-600 transition-colors">
                      <TrendingUp className="h-5 w-5 text-purple-600 group-hover:text-white transition-colors" />
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-slate-900 group-hover:text-purple-600 transition-colors text-sm">
                        {isZh ? "YouTube Ads 深度分析" : "YouTube Ads Chuyên Sâu"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {isZh ? "研究广告消耗、视频脚本与前 3 秒钩子" : "Nghiên cứu Spend, kịch bản video, hook 3s"}
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-purple-600 group-hover:translate-x-1 transition-all" />
                  </div>
                </Link>

                <Link href="/facebook-ads-search" className="block">
                  <div className="flex items-center gap-4 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 border border-blue-100 group-hover:bg-blue-600 transition-colors">
                      <DollarSign className="h-5 w-5 text-blue-600 group-hover:text-white transition-colors" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors text-sm">Facebook Ads Spy</p>
                      </div>
                      <p className="text-xs text-slate-500">
                        {isZh ? "查看预估消耗、触达量、复制数与扩量情况" : "Xem Spend, Reach, nhân bản và vít nhóm"}
                      </p>
                    </div>
                    <ArrowRight className="h-5 w-5 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                  </div>
                </Link>
              </CardContent>
            </Card>
          </div>

          {/* Affiliate Banner Card */}
          <Card className="border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-slate-900 to-slate-900 text-white shadow-xl shadow-emerald-950/20 rounded-2xl mt-6 overflow-hidden">
            <CardContent className="p-6 sm:p-7 space-y-4">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 shrink-0">
                    <Gift className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold text-white">
                        {isZh ? "推广联盟合作伙伴计划 (Affiliate)" : "Chương Trình Đối Tác Tiếp Thị (Affiliate)"}
                      </h3>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950">
                        {isZh ? "20% 佣金" : "Hoa hồng 20%"}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
                      {isZh
                        ? "您推荐的用户每次付费升级，均可获得 20% 终身佣金。Cookie 保留 30 天，支持自动提现至银行卡。"
                        : "Nhận 20% hoa hồng trọn đời trên mọi đơn hàng nâng cấp trả phí từ người dùng bạn giới thiệu. Cookie lưu 30 ngày, rút tiền tự động về ngân hàng."}
                    </p>
                  </div>
                </div>
                <Button asChild className="shrink-0 h-11 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md shadow-emerald-950 cursor-pointer">
                  <Link href="/affiliate">
                    {isZh ? "立即获取推广链接" : "Lấy Link Tiếp Thị Ngay"}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
              </div>

              {/* Nhập mã giới thiệu hoặc hiển thị trạng thái đã kết nối */}
              <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                {dbProfile?.referred_by ? (
                  <div className="flex items-center gap-2 text-emerald-400 font-medium">
                    <Check className="h-4 w-4" />
                    <span>
                      {isZh ? "账户已绑定邀请码：" : "Tài khoản đã liên kết mã giới thiệu:"}{" "}
                      <strong className="font-mono text-white bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
                        {dbProfile.referred_by}
                      </strong>
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-slate-300">
                      <Gift className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span>
                        {isZh ? "有好友分享的邀请码？输入即可享受专属优惠：" : "Bạn có mã giới thiệu từ bạn bè? Nhập mã để nhận ưu đãi:"}
                      </span>
                    </div>
                    <form onSubmit={handleApplyReferral} className="flex items-center gap-2 w-full sm:w-auto">
                      <Input
                        type="text"
                        placeholder={isZh ? "例如: ADS888" : "VD: ADS888"}
                        value={inputReferralCode}
                        onChange={(e) => setInputReferralCode(e.target.value.toUpperCase().trim())}
                        maxLength={20}
                        className="h-9 w-36 bg-slate-950 border-slate-700 text-white font-mono text-xs uppercase px-3 rounded-xl focus-visible:ring-emerald-500"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={isApplyingRef || !inputReferralCode.trim()}
                        className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        {isApplyingRef ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : (isZh ? "应用" : "Áp dụng")}
                      </Button>
                    </form>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Guide Section */}
          <Card className="border border-slate-200 bg-white shadow-md shadow-slate-200/50 rounded-2xl mt-6">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20">
                  <BookOpen className="h-6 w-6" />
                </div>
                <div>
                  <CardTitle className="text-xl font-bold text-slate-900">
                    {isZh ? "使用指南" : "Hướng dẫn sử dụng"}
                  </CardTitle>
                  <CardDescription className="text-slate-500 text-xs">
                    {isZh ? "4 步高效挖掘爆款广告流程" : "Quy trình 4 bước khai thác nền tảng hiệu quả"}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 md:grid-cols-2 mt-2">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-extrabold flex-shrink-0">
                    1
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 text-base">{isZh ? "搜索目标" : "Tìm kiếm mục tiêu"}</p>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {isZh
                        ? "使用搜索栏按关键词、落地页网址或竞品品牌 ID 查找广告与投放活动。"
                        : "Sử dụng thanh tìm kiếm để tra cứu quảng cáo, chiến dịch theo từ khóa, URL hoặc ID thương hiệu đối thủ."}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 border border-purple-200 text-purple-700 font-extrabold flex-shrink-0">
                    2
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 text-base">{isZh ? "筛选与分析结果" : "Lọc & Nghiên cứu kết quả"}</p>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {isZh
                        ? "运用行业、国家与时间筛选器，锁定正在大预算扩量的爆款广告。"
                        : "Áp dụng các bộ lọc chuyên sâu theo danh mục, quốc gia, và mốc thời gian để tìm ra mẫu ads đang vít tiền mạnh."}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-50 border border-pink-200 text-pink-700 font-extrabold flex-shrink-0">
                    3
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 text-base">{isZh ? "收藏保存" : "Lưu yêu thích"}</p>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {isZh
                        ? "将高转化创意素材或优质 Offer 加入收藏夹，便于后续团队复盘参考。"
                        : "Đánh dấu (bookmark) lại các mẫu creative hoặc offers chất lượng cao để tiện tra cứu và phân tích nhóm sau này."}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold flex-shrink-0">
                    4
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 text-base">{isZh ? "复制与放量" : "Nhân bản & Scale"}</p>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {isZh
                        ? "拆解竞品前 3 秒钩子脚本与落地页漏斗，持续优化自身广告投放 ROI。"
                        : "Học hỏi cấu trúc kịch bản Hook 3s, phễu landing page của đối thủ để tối ưu hóa ROI cho chiến dịch của bạn."}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      <footer className="border-t border-slate-200 py-8 mt-12 bg-white">
        <div className="container text-center text-sm text-slate-500">
          <p>
            {isZh
              ? "© 2026 Ads Spy Tool. 面向效果营销人员的专业广告数据分析与研究平台。"
              : "© 2026 Ads Spy Tool. Nền tảng phân tích và Nghiên cứu quảng cáo hàng đầu cho Performance Marketers."}
          </p>
        </div>
      </footer>
    </div>
  )
}

export default DashboardPage