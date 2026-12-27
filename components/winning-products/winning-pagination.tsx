"use client";

import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/language-context";

interface WinningPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
}

function getPageNumbers(current: number, total: number): Array<number | "..."> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "..."> = [1];
  if (current > 3) pages.push("...");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

export function WinningPagination({
  currentPage,
  totalPages,
  onPageChange,
  isLoading = false,
}: WinningPaginationProps) {
  const { isZh } = useLanguage();
  const [jumpInput, setJumpInput] = useState(String(currentPage));

  useEffect(() => {
    setJumpInput(String(currentPage));
  }, [currentPage]);

  if (totalPages <= 1) return null;

  const goToPage = (target: number) => {
    const clamped = Math.min(totalPages, Math.max(1, Math.floor(target)));
    if (clamped === currentPage || isLoading) return;
    onPageChange(clamped);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(jumpInput);
    if (!Number.isFinite(parsed) || parsed < 1) {
      setJumpInput(String(currentPage));
      return;
    }
    goToPage(parsed);
  };

  const pageNumbers = getPageNumbers(Math.min(currentPage, totalPages), totalPages);

  return (
    <nav
      aria-label={isZh ? "分页导航" : "Phân trang"}
      className="flex flex-col sm:flex-row justify-center items-center gap-3 mt-8 pt-6 pb-4 border-t border-slate-200/80"
    >
      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage <= 1 || isLoading}
          onClick={() => goToPage(currentPage - 1)}
          className="h-10 px-3 sm:px-4 cursor-pointer bg-white border-slate-200 text-slate-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-600 rounded-xl font-semibold text-xs transition-colors disabled:opacity-45 disabled:cursor-not-allowed shadow-2xs"
          title={isZh ? "返回上一页" : "Về trang trước đó"}
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          <span className="hidden sm:inline">{isZh ? "上一页" : "Trang trước"}</span>
          <span className="sm:hidden">{isZh ? "上页" : "Trước"}</span>
        </Button>

        {/* Page numbers on Tablet & Desktop */}
        <div className="hidden md:flex items-center gap-1">
          {pageNumbers.map((item, idx) => {
            if (item === "...") {
              return (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-2 text-slate-400 select-none text-xs font-bold"
                  aria-hidden="true"
                >
                  •••
                </span>
              );
            }
            const isActive = item === currentPage;
            return (
              <button
                key={`page-${item}`}
                type="button"
                disabled={isLoading}
                onClick={() => goToPage(item)}
                aria-current={isActive ? "page" : undefined}
                aria-label={isZh ? `第 ${item} 页` : `Trang ${item}`}
                className={`h-10 min-w-10 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200 scale-[1.03]"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300 hover:text-slate-900"
                } disabled:opacity-60 disabled:cursor-not-allowed`}
              >
                {item}
              </button>
            );
          })}
        </div>

        {/* Summary badge on Mobile */}
        <span className="md:hidden text-xs font-bold text-slate-700 bg-white border border-slate-200 px-3.5 py-2.5 rounded-xl shadow-2xs">
          {isZh ? `第 ${currentPage} / ${totalPages} 页` : `Trang ${currentPage} / ${totalPages}`}
        </span>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages || isLoading}
          onClick={() => goToPage(currentPage + 1)}
          className="h-10 px-3 sm:px-4 cursor-pointer bg-white border-slate-200 text-slate-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-600 rounded-xl font-semibold text-xs transition-colors disabled:opacity-45 disabled:cursor-not-allowed shadow-2xs"
          title={isZh ? "前往下一页" : "Sang trang tiếp theo"}
        >
          <span className="hidden sm:inline">{isZh ? "下一页" : "Trang sau"}</span>
          <span className="sm:hidden">{isZh ? "下页" : "Sau"}</span>
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>

      {/* Quick Jump to Page */}
      {totalPages > 3 && (
        <form onSubmit={handleJumpSubmit} className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500 font-medium">
            {isZh ? "跳转" : "Đến trang"}
          </span>
          <Input
            type="text"
            inputMode="numeric"
            value={jumpInput}
            onChange={(e) => setJumpInput(e.target.value.replace(/\D/g, ""))}
            aria-label={isZh ? "输入页码" : "Nhập số trang"}
            className="h-9 w-14 text-center text-xs font-bold rounded-xl border-slate-200 bg-white focus-visible:ring-indigo-500 px-1.5"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={isLoading}
            className="h-9 px-3 rounded-xl border-slate-200 bg-white hover:bg-slate-100 hover:border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
          >
            {isZh ? "确定" : "Đi"}
          </Button>
        </form>
      )}
    </nav>
  );
}

