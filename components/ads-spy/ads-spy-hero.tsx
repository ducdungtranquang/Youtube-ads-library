"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Crown,
  Filter,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QuotaStatus } from "@/lib/search-quota";

interface AdsSpyHeroProps {
  platform: "facebook" | "youtube";
  quota?: QuotaStatus;
  onUpgradeClick?: () => void;
}

export function AdsSpyHero({ platform, quota, onUpgradeClick }: AdsSpyHeroProps) {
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
                  ? "Thư viện Facebook Ads • Cập nhật liên tục"
                  : "Thư viện YouTube Ads • Phân tích chuyên sâu"}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
              {isFacebook
                ? "Tìm kiếm & phân tích quảng cáo Facebook đang chạy hiệu quả"
                : "Nghiên cứu chiến dịch YouTube Ads & kịch bản Hook 3 giây"}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              {isFacebook
                ? "Lọc nhanh theo từ khóa, quốc gia, ngành hàng, mức chi tiêu ước tính và mở trực tiếp trên Facebook Ads Library."
                : "Tra cứu video quảng cáo Unlisted, ước tính chi tiêu, lượt tiếp cận và tìm nhanh các thương hiệu đang scale mạnh."}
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
                    <span>Khám phá Winning Products</span>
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
                  <span>Nâng cấp gói Unlimited</span>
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
                    <span>Nâng cấp gói Unlimited</span>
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
                  <span>Hướng dẫn sử dụng</span>
                </Link>
              </Button>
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
                  Mẹo tìm nhanh quảng cáo Win
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  {isFacebook
                    ? "Kết hợp từ khóa ngách + bộ lọc Quốc gia (VN, Thái Lan, Lào, Campuchia, Indonesia) và sắp xếp theo Điểm Scaling."
                    : "Lọc theo Quốc gia, Danh mục và khoảng Ngày đăng để tìm video quảng cáo đang chạy ngân sách lớn."}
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
                    Ưu đãi đến hết 12/12: Unlimited chỉ từ 79K/tháng
                  </h2>
                  <Link
                    href="/pricing"
                    className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 shrink-0"
                  >
                    Bảng giá →
                  </Link>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Tìm kiếm không giới hạn, mở khóa toàn bộ kho Winning Products &amp; kích hoạt tự động tức thì qua VietQR.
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
                    Kho Winning Products VN &amp; Trung Quốc
                  </h2>
                  <Link
                    href="/winning-products"
                    className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 shrink-0"
                  >
                    Xem ngay →
                  </Link>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Cập nhật sản phẩm đang bán chạy, kèm giá vốn ước tính, giá bán đề xuất và danh sách yêu thích theo dõi hết Win.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
