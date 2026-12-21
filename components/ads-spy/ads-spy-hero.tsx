"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Crown,
  Filter,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QuotaStatus } from "@/lib/search-quota";
import { useLanguage } from "@/contexts/language-context";

interface AdsSpyHeroProps {
  platform: "facebook" | "youtube";
  quota?: QuotaStatus;
  onUpgradeClick?: () => void;
}

export function AdsSpyHero({ platform, quota, onUpgradeClick }: AdsSpyHeroProps) {
  const { t, isZh } = useLanguage();
  const isUnlimited = Boolean(quota?.isUnlimited);
  const isFacebook = platform === "facebook";

  return (
    <section className="relative w-full overflow-hidden bg-slate-950 py-8 md:py-11 text-white border-b border-slate-800">
      <div className="container relative z-10 mx-auto px-4 md:px-6 lg:px-8 max-w-7xl">
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left: Platform Intro & Primary CTAs */}
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-900 border border-slate-700/80 px-3.5 py-1 text-xs font-semibold text-indigo-300">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span>
                {isFacebook
                  ? t.adsSpy.fbHeroBadge
                  : t.adsSpy.ytHeroBadge}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
              {isFacebook
                ? t.adsSpy.fbHeroTitle
                : t.adsSpy.ytHeroTitle}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              {isFacebook
                ? t.adsSpy.fbHeroSubtitle
                : t.adsSpy.ytHeroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isUnlimited ? (
                <Button
                  asChild
                  size="default"
                  className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Link href="/winning-products">
                    <Trophy className="h-4 w-4 mr-2 text-amber-300" />
                    <span>{t.adsSpy.exploreWinning}</span>
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Link>
                </Button>
              ) : onUpgradeClick ? (
                <Button
                  type="button"
                  size="default"
                  onClick={onUpgradeClick}
                  className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Crown className="h-4 w-4 mr-2 text-amber-300" />
                  <span>{t.adsSpy.upgradeUnlimited}</span>
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              ) : (
                <Button
                  asChild
                  size="default"
                  className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Link href="/pricing">
                    <Crown className="h-4 w-4 mr-2 text-amber-300" />
                    <span>{t.adsSpy.upgradeUnlimited}</span>
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Link>
                </Button>
              )}

              <Button
                asChild
                variant="outline"
                size="default"
                className="h-10 px-4 rounded-xl border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white font-semibold cursor-pointer"
              >
                <Link href="/tutorials">
                  <BookOpen className="h-4 w-4 mr-2 text-slate-400" />
                  <span>{isZh ? "使用教程" : "Hướng dẫn sử dụng"}</span>
                </Link>
              </Button>

              {isFacebook && (
                <Button
                  asChild
                  variant="outline"
                  size="default"
                  className="h-10 px-4 rounded-xl border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 hover:text-white font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Link href="/theo-doi?tab=bo-quet">
                    <Bell className="h-4 w-4 mr-2 text-sky-300" />
                    <span>
                      {isZh ? "自动监控广告筛选" : "Theo dõi Bộ lọc ads tự động"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 ml-1.5 text-sky-300" />
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {/* Right: 3 Clean Actionable Feature & Promo Cards */}
          <div className="lg:col-span-5 grid gap-3">
            <div className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
                <Filter className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-semibold text-white">
                  {isZh ? "快速发现爆款广告技巧" : "Mẹo tìm nhanh quảng cáo Win"}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  {isFacebook
                    ? (isZh
                        ? "结合细分关键词 + 国家筛选（越南、泰国、老挝、柬埔寨、印尼）并按 Scaling 评分排序。"
                        : "Kết hợp từ khóa ngách + bộ lọc Quốc gia (VN, Thái Lan, Lào, Campuchia, Indonesia) và sắp xếp theo Điểm Scaling.")
                    : (isZh
                        ? "按国家、类目与发布时间筛选，快速发现高预算放量中的视频广告。"
                        : "Lọc theo Quốc gia, Danh mục và khoảng Ngày đăng để tìm video quảng cáo đang chạy ngân sách lớn.")}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/25">
                <Zap className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs sm:text-sm font-semibold text-white">
                    {isZh ? "本月特惠（月底恢复 159k）：无限版低至 99K–119K/月" : "Ưu đãi tháng này (hết tháng về 159k): Unlimited từ 99K–119K/tháng"}
                  </h2>
                  <Link
                    href="/pricing"
                    className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 shrink-0"
                  >
                    {isZh ? "查看价格 →" : "Bảng giá →"}
                  </Link>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  {isZh
                    ? "无限次搜索，解锁全套爆品库，支持 VietQR 扫码即时自动开通。"
                    : "Tìm kiếm không giới hạn, mở khóa toàn bộ kho Winning Products & kích hoạt tự động tức thì qua VietQR."}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                <Trophy className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs sm:text-sm font-semibold text-white">
                    {isZh ? "越南 & 中国爆品库 (Winning Products)" : "Kho Winning Products VN & Trung Quốc"}
                  </h2>
                  <Link
                    href="/winning-products"
                    className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 shrink-0"
                  >
                    {isZh ? "立即查看 →" : "Xem ngay →"}
                  </Link>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  {isZh
                    ? "实时更新热销爆品，附预估成本价、建议零售价及收藏追踪清单。"
                    : "Cập nhật sản phẩm đang bán chạy, kèm giá vốn ước tính, giá bán đề xuất và danh sách yêu thích theo dõi hết Win."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
