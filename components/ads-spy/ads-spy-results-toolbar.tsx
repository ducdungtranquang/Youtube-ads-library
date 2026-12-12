"use client";

import { X, Sparkles, Filter, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/language-context";

export interface ActiveFilterChip {
  id: string;
  label: string;
  onRemove: () => void;
}

interface AdsSpyResultsToolbarProps {
  title: string;
  subtitle?: string;
  count?: number;
  total?: number | null;
  currentPage?: number;
  totalPages?: number;
  hideTotalCount?: boolean;
  isLoading?: boolean;
  activeChips?: ActiveFilterChip[];
  onClearAll?: () => void;
  children?: React.ReactNode;
}

export function AdsSpyResultsToolbar({
  title,
  subtitle,
  count,
  total,
  currentPage,
  totalPages,
  hideTotalCount = false,
  isLoading = false,
  activeChips = [],
  onClearAll,
  children,
}: AdsSpyResultsToolbarProps) {
  const { isZh } = useLanguage();

  const renderBadgeText = () => {
    if (isLoading) {
      return (
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
          <span>{isZh ? "正在加载结果..." : "Đang tải kết quả..."}</span>
        </span>
      );
    }

    // Ẩn tổng số lượng ở phần Tất cả (tránh lộ số lượng crawl ban đầu chưa đầy đủ)
    if (hideTotalCount) {
      if (currentPage && totalPages) {
        return isZh ? `第 ${currentPage} / ${totalPages} 页` : `Trang ${currentPage} / ${totalPages}`;
      }
      return null;
    }

    if (total === null) {
      return isZh
        ? `统计中...${currentPage && totalPages ? ` (第 ${currentPage}/${totalPages} 页)` : ""}`
        : `Đang đếm...${currentPage && totalPages ? ` (Trang ${currentPage}/${totalPages})` : ""}`;
    }
    if (typeof total === "number") {
      return isZh
        ? `共 ${total.toLocaleString("vi-VN")} 条广告${currentPage && totalPages ? ` — 第 ${currentPage}/${totalPages} 页` : ""}`
        : `Tổng ${total.toLocaleString("vi-VN")} ad${currentPage && totalPages ? ` — trang ${currentPage}/${totalPages}` : ""}`;
    }
    if (typeof count === "number") {
      return isZh
        ? `${count.toLocaleString("vi-VN")} 条结果`
        : `${count.toLocaleString("vi-VN")} kết quả`;
    }
    return null;
  };

  const badgeText = renderBadgeText();

  return (
    <div className="space-y-3 mb-5">
      {/* Top Title & Controls Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
            {badgeText && (
              <Badge variant="secondary" className="bg-slate-100 text-slate-700 font-medium text-xs px-2.5 py-0.5 border border-slate-200">
                {badgeText}
              </Badge>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
          )}
        </div>

        {/* Right side controls (e.g. sorting dropdowns) */}
        {children && (
          <div className="flex items-center gap-2.5">{children}</div>
        )}
      </div>

      {/* Active Filter Chips Bar */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3 text-indigo-600" />
            {isZh ? "已选筛选：" : "Đang lọc:"}
          </span>

          {activeChips.map((chip) => (
            <span
              key={chip.id}
              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-700 shadow-2xs hover:border-slate-300 transition-colors"
            >
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  chip.onRemove?.();
                }}
                className="hover:bg-rose-50 hover:text-rose-600 p-1 rounded-full text-slate-400 transition-colors cursor-pointer inline-flex items-center justify-center"
                aria-label={isZh ? `移除筛选 ${chip.label}` : `Xóa bộ lọc ${chip.label}`}
              >
                <X className="w-3.5 h-3.5 pointer-events-none" />
              </button>
            </span>
          ))}

          {onClearAll && activeChips.length > 1 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium ml-1.5 hover:underline cursor-pointer"
            >
              {isZh ? "清除全部" : "Xóa tất cả"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
