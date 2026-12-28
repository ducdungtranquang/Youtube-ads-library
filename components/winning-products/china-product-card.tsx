"use client";

import { useEffect, useState } from "react";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FavoriteButton } from "@/components/favorite-button";
import { getWinningProductFavoriteId } from "@/lib/favorites";
import {
  ShoppingBag,
  Repeat,
  TrendingUp,
  Lock,
  Sparkles,
  Calendar,
  ArrowUpRight,
  LayoutTemplate,
} from "lucide-react";
import type { ChinaWinningProduct } from "@/types/winning-product";
import { ProductImage } from "./product-image";
import { useLanguage } from "@/contexts/language-context";

interface ChinaProductCardProps {
  product: ChinaWinningProduct;
  onViewDetails: (product: ChinaWinningProduct) => void;
  onCreateLanding?: (product: ChinaWinningProduct) => void;
  isLocked?: boolean;
  onLockedClick?: () => void;
  winStatus?: "active" | "expired";
  /** Above-the-fold card: eager/high-priority thumbnail. Default lazy. */
  priority?: boolean;
}

export function ChinaProductCard({
  product,
  onViewDetails,
  onCreateLanding,
  isLocked = false,
  onLockedClick,
  winStatus,
  priority = false,
}: ChinaProductCardProps) {
  const { isZh } = useLanguage();
  const [imageFailed, setImageFailed] = useState(false);
  const imageKey = [product.thumbnail, ...(product.thumbnail_candidates || [])]
    .filter(Boolean)
    .join("\n");
  useEffect(() => setImageFailed(false), [product.id, imageKey]);
  if (imageFailed || !imageKey) return null;

  const handleCardClick = () => {
    if (isLocked && onLockedClick) {
      onLockedClick();
      return;
    }
    onViewDetails(product);
  };

  return (
    <Card
      onClick={handleCardClick}
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs hover:shadow-xl hover:border-indigo-300/80 transition-all duration-300 cursor-pointer"
    >
      {/* Top Visual / Thumbnail */}
      <div className="relative w-full h-44 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 overflow-hidden shrink-0">
        <ProductImage
          candidates={[product.thumbnail, ...(product.thumbnail_candidates || [])]}
          alt={product.title}
          priority={priority}
          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
          onAllCandidatesFailed={() => setImageFailed(true)}
          placeholder={(
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-300">
              <ShoppingBag className="h-9 w-9 text-indigo-300" />
              <span className="px-4 text-center text-[11px] font-medium">{product.title || (isZh ? "图片更新中" : "Ảnh đang được cập nhật")}</span>
            </div>
          )}
        />

        {/* Top-left Status Badge: Đã bán tại VN hay Chưa */}
        <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5">
          {product.sold_in_vn === false ? (
            <Badge className="bg-emerald-600/95 hover:bg-emerald-600 text-white border-0 text-[11px] font-bold px-2.5 py-0.5 shadow-sm">
              {isZh ? "✨ 越南尚未销售" : "✨ Chưa bán ở VN"}
            </Badge>
          ) : product.sold_in_vn_level === "low" ? (
            <Badge className="bg-orange-500/95 hover:bg-orange-500 text-white border-0 text-[11px] font-bold px-2.5 py-0.5 shadow-sm">
              {isZh ? "🟠 越南已少量销售" : "🟠 Đã có ít ở VN"}
            </Badge>
          ) : product.sold_in_vn === true ? (
            <Badge className="bg-amber-500/95 hover:bg-amber-500 text-white border-0 text-[11px] font-bold px-2.5 py-0.5 shadow-sm">
              {isZh ? "🔥 越南已有销售" : "🔥 Đã có ở VN"}
            </Badge>
          ) : (
            <Badge className="bg-slate-600/95 hover:bg-slate-600 text-white border-0 text-[11px] font-bold px-2.5 py-0.5 shadow-sm">
              {isZh ? "越南销售情况未知" : "Chưa rõ tình trạng VN"}
            </Badge>
          )}
        </div>

        {/* Top-right China Flag or Win Status Badge */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
          {winStatus === "expired" ? (
            <Badge className="bg-rose-600/95 text-white border-0 text-[11px] font-bold px-2.5 py-0.5 shadow-sm">
              {isZh ? "⚠️ 已过爆款期" : "⚠️ Hàng hết Win"}
            </Badge>
          ) : winStatus === "active" ? (
            <Badge className="bg-emerald-600/95 text-white border-0 text-[11px] font-bold px-2.5 py-0.5 shadow-sm">
              {isZh ? "🔥 正在爆款" : "🔥 Đang Win"}
            </Badge>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-bold border border-white/15">
              {isZh ? "🇨🇳 中国" : "🇨🇳 Trung Quốc"}
            </span>
          )}
        </div>

        {/* Lock Overlay if Free Tier */}
        {isLocked && (
          <div className="absolute inset-0 z-20 bg-slate-950/65 backdrop-blur-[3px] flex flex-col items-center justify-center p-4 text-center text-white">
            <div className="h-10 w-10 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-2">
              <Lock className="h-5 w-5 text-amber-300" />
            </div>
            <p className="text-xs font-bold">{isZh ? "解锁中国爆款产品" : "Mở khóa sản phẩm Win TQ"}</p>
            <p className="text-[11px] text-slate-300 mt-0.5">{isZh ? "仅限 Unlimited 套餐" : "Dành cho gói Unlimited"}</p>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 flex flex-col flex-1 justify-between space-y-3.5">
        <div className="space-y-3">
          {/* Title */}
          <h3
            className={`font-bold text-sm text-slate-900 leading-snug line-clamp-2 group-hover:text-indigo-600 transition-colors ${isLocked ? "blur-[4px] select-none" : ""
              }`}
          >
            {product.title}
          </h3>

          {/* Key Metrics Row: Sales in China & Repurchase Rate */}
          <div className={`grid grid-cols-2 gap-2 ${isLocked ? "blur-[4px] select-none" : ""}`}>
            <div className="rounded-xl bg-rose-50/70 border border-rose-100 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-semibold text-rose-700 uppercase tracking-wide">
                <ShoppingBag className="h-3 w-3 shrink-0" />
                <span>{isZh ? "中国销量" : "Lượt bán TQ"}</span>
              </div>
              <p className="mt-0.5 text-sm font-black text-slate-900">
                {product.sales_volume_cn}
              </p>
            </div>

            <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-semibold text-indigo-700 uppercase tracking-wide">
                <Repeat className="h-3 w-3 shrink-0" />
                <span>{isZh ? "复购率" : "Tỷ lệ mua lại"}</span>
              </div>
              <p className="mt-0.5 text-sm font-black text-slate-900">
                {product.repurchase_rate}
              </p>
            </div>
          </div>

          {/* Pricing Breakdown */}
          <div
            className={`rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5 text-xs ${isLocked ? "blur-[4px] select-none" : ""
              }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">{isZh ? "中国原价：" : "Giá gốc tại TQ:"}</span>
              <span className="font-semibold text-slate-800">{product.price_cn}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">{isZh ? "预估进货价：" : "Giá nhập ước tính:"}</span>
              <span className="font-semibold text-slate-800">{product.estimated_import_price}</span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
              <span className="font-semibold text-emerald-700 flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5" />
                <span>{isZh ? "建议越南售价：" : "Giá bán VN đề xuất:"}</span>
              </span>
              <span className="font-black text-emerald-700">{product.estimated_vn_price}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-2.5 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
              <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                {product.launch_time && product.launch_time !== "Chưa rõ"
                  ? product.launch_time
                  : isZh ? `扫描 ${product.scan_date || "最新"}` : `Quét ${product.scan_date || "mới nhất"}`}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!isLocked && (
                <FavoriteButton
                  itemType="winning_product"
                  itemId={getWinningProductFavoriteId(product.title, "china")}
                  itemData={{ ...product, product_kind: "china" }}
                  size="sm"
                  className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-rose-50"
                />
              )}
              <Button
                type="button"
                size="sm"
                variant={isLocked ? "default" : "outline"}
                onClick={(e) => {
                  e.stopPropagation();
                  handleCardClick();
                }}
                className={
                  isLocked
                    ? "h-8 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer shrink-0"
                    : "h-8 px-3 rounded-xl border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-indigo-700 text-xs font-bold cursor-pointer shrink-0"
                }
              >
                {isLocked ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5 mr-1" />
                    {isZh ? "解锁" : "Mở khóa"}
                  </>
                ) : (
                  <>
                    {isZh ? "详情" : "Chi tiết"}
                    <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                  </>
                )}
              </Button>
            </div>
          </div>

          {!isLocked && onCreateLanding && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCreateLanding(product);
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white shadow-2xs transition-all hover:bg-indigo-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
              title={isZh ? "用此产品创建落地页" : "Tạo landing page từ sản phẩm này"}
            >
              <LayoutTemplate className="h-3.5 w-3.5 shrink-0" />
              <span>{isZh ? "创建落地页" : "Tạo landing"}</span>
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}

