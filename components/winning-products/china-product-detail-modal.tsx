"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { FavoriteButton } from "@/components/favorite-button";
import { getWinningProductFavoriteId } from "@/lib/favorites";
import {
  ShoppingBag,
  Repeat,
  TrendingUp,
  Calendar,
  Package,
  CheckCircle2,
  Sparkles,
  X,
} from "lucide-react";
import type { ChinaWinningProduct } from "@/types/winning-product";
import { ProductImage } from "./product-image";
import { useLanguage } from "@/contexts/language-context";

interface ChinaProductDetailModalProps {
  product: ChinaWinningProduct | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChinaProductDetailModal({
  product,
  open,
  onOpenChange,
}: ChinaProductDetailModalProps) {
  const { isZh } = useLanguage();
  if (!product) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl p-0 border-slate-200"
      >
        {/* Pinned Header: Luôn cố định ở đầu modal, nút X không bị cuộn mất */}
        <div className="relative shrink-0 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 sm:p-6 pr-12 text-white">
          <div className="absolute top-3.5 right-3.5 z-30 flex items-center gap-2">
            <FavoriteButton
              itemType="winning_product"
              itemId={getWinningProductFavoriteId(product.title, "china")}
              itemData={{ ...product, product_kind: "china" }}
              size="sm"
              className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 shadow-md"
            />
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="p-2 rounded-full text-white/90 hover:text-white bg-white/15 hover:bg-white/25 active:scale-95 backdrop-blur-md transition-all cursor-pointer border border-white/20 shadow-md"
              aria-label={isZh ? "关闭" : "Đóng"}
              title={isZh ? "关闭 (ESC)" : "Đóng (ESC)"}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <Badge className="bg-white/15 text-white border border-white/20 text-xs font-bold">
              {isZh ? "🇨🇳 中国爆款" : "🇨🇳 Hàng Win Trung Quốc"}
            </Badge>
            {product.sold_in_vn === false ? (
              <Badge className="bg-emerald-500 text-white border-0 text-xs font-bold">
                {isZh ? "✨ 越南尚未销售" : "✨ Chưa bán tại Việt Nam"}
              </Badge>
            ) : product.sold_in_vn_level === "low" ? (
              <Badge className="bg-orange-500 text-white border-0 text-xs font-bold">
                {isZh ? "🟠 越南已少量销售" : "🟠 Đã có ít tại Việt Nam"}
              </Badge>
            ) : product.sold_in_vn === true ? (
              <Badge className="bg-amber-500 text-white border-0 text-xs font-bold">
                {isZh ? "🔥 越南已有销售" : "🔥 Đã có mặt tại Việt Nam"}
              </Badge>
            ) : (
              <Badge className="bg-slate-500 text-white border-0 text-xs font-bold">
                {isZh ? "越南销售情况未知" : "Chưa rõ tình trạng Việt Nam"}
              </Badge>
            )}
          </div>

          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl font-black text-white leading-snug text-left">
              {product.title}
            </DialogTitle>
          </DialogHeader>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-5">
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 max-h-72 flex items-center justify-center">
            <ProductImage
              candidates={[product.thumbnail, ...(product.thumbnail_candidates || [])]}
              alt={product.title}
              className="w-full h-full object-contain max-h-72"
              loading="eager"
              placeholder={(
            <div className="flex h-40 w-full items-center justify-center text-sm font-medium text-slate-500">
              {product.title || (isZh ? "图片更新中" : "Ảnh đang được cập nhật")}
            </div>
              )}
            />
          </div>

          {/* Sales & Repurchase Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-rose-50 border border-rose-100 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 uppercase">
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{isZh ? "中国销量" : "Lượt bán TQ"}</span>
              </div>
              <p className="mt-1 text-lg font-black text-slate-900">
                {product.sales_volume_cn}
              </p>
            </div>

            <div className="rounded-2xl bg-indigo-50 border border-indigo-100 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 uppercase">
                <Repeat className="h-3.5 w-3.5" />
                <span>{isZh ? "复购率" : "Tỷ lệ mua lại"}</span>
              </div>
              <p className="mt-1 text-lg font-black text-slate-900">
                {product.repurchase_rate}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase">
                <Calendar className="h-3.5 w-3.5" />
                <span>{isZh ? "开售时间" : "Thời điểm bán"}</span>
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {product.launch_time}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase">
                <Package className="h-3.5 w-3.5" />
                <span>{isZh ? "市场" : "Thị trường"}</span>
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {isZh ? "🇨🇳 中国" : "🇨🇳 Trung Quốc"}
              </p>
            </div>
          </div>

          {/* Pricing & Profit Analysis */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <TrendingUp className="h-4 w-4" />
              <span>{isZh ? "成本与建议售价分析" : "Phân tích giá vốn & giá bán đề xuất"}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-white border border-slate-200/80 p-3">
                <p className="text-xs text-slate-500">{isZh ? "中国原价" : "Giá gốc tại TQ"}</p>
                <p className="text-base font-bold text-slate-900 mt-0.5">{product.price_cn}</p>
              </div>
              <div className="rounded-xl bg-white border border-slate-200/80 p-3">
                <p className="text-xs text-slate-500">{isZh ? "预估进货到越南价格" : "Giá nhập ước tính về VN"}</p>
                <p className="text-base font-bold text-slate-900 mt-0.5">
                  {product.estimated_import_price}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-600 text-white p-3 shadow-xs">
                <p className="text-xs text-emerald-100">{isZh ? "预估越南售价" : "Giá bán tại VN ước tính"}</p>
                <p className="text-lg font-black mt-0.5">{product.estimated_vn_price}</p>
              </div>
            </div>
          </div>

          {/* Market Status Note */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex items-start gap-3 text-xs text-slate-600">
            {product.sold_in_vn === false ? (
              <Sparkles className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="font-bold text-slate-900">
                {isZh ? "越南市场情况：" : "Tình trạng thị trường Việt Nam: "}{product.sold_in_vn_label}
              </p>
              <p className="leading-relaxed">
                {product.sold_in_vn === false
                  ? (isZh ? "该产品目前在越南尚未普及，但在中国销量良好——是提前测试并抢占市场的绝佳机会。" : "Sản phẩm này hiện chưa phổ biến tại Việt Nam nhưng đang có lượt bán tốt tại Trung Quốc — cơ hội rất tốt để test sớm và chiếm lĩnh thị trường.")
                  : product.sold_in_vn_level === "low"
                    ? (isZh ? "该产品在越南已少量出现；市场仍较新，但测试前需进一步调查竞争对手。" : "Sản phẩm đã xuất hiện ít tại Việt Nam; thị trường còn mới nhưng cần kiểm tra thêm đối thủ trước khi test.")
                    : product.sold_in_vn === true
                      ? (isZh ? "该产品在越南已有人销售且有实际需求。您可以在 Facebook Ads 上查看竞争对手的广告以优化素材。" : "Sản phẩm đã có người bán tại Việt Nam và có nhu cầu thực tế. Bạn có thể kiểm tra quảng cáo của đối thủ trên Facebook Ads để tối ưu creative.")
                      : (isZh ? "无法从源数据确定该产品在越南的销售情况。" : "Chưa xác định được tình trạng bán tại Việt Nam từ dữ liệu nguồn.")}
              </p>
              {product.scan_date && (
                <p className="text-[11px] text-slate-400">
                  {isZh ? "数据更新日期：" : "Ngày cập nhật dữ liệu: "}{product.scan_date}
                </p>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

