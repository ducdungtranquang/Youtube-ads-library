"use client";

import { useEffect, useState } from "react";
import { Clock, Wrench, X } from "lucide-react";

const STORAGE_KEY = "ast_maintenance_dismissed_2026_12_06";

export function MaintenanceBanner() {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === "1") {
        setDismissed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative z-[60] w-full bg-gradient-to-r from-amber-500 via-amber-400 to-orange-400 text-slate-950 border-b border-amber-600/25 shadow-xs"
    >
      <div className="container mx-auto px-4 md:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-950/15 text-slate-950 mt-0.5 sm:mt-0">
            <Wrench className="h-3.5 w-3.5" />
          </span>
          <p className="text-xs sm:text-sm font-semibold leading-snug text-slate-950">
            <span className="inline-flex items-center gap-1 font-extrabold mr-1.5">
              <Clock className="h-3.5 w-3.5 inline shrink-0" />
              Thông báo bảo trì (06/12/2026):
            </span>
            <span>
              Hệ thống đang tiến hành nâng cấp &amp; bảo trì định kỳ trong ngày hôm nay. Một số tính năng tìm kiếm hoặc đồng bộ dữ liệu có thể gián đoạn tạm thời. Rất mong bạn thông cảm!
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Đóng thông báo bảo trì"
          className="h-8 w-8 shrink-0 rounded-full hover:bg-slate-950/10 active:bg-slate-950/20 flex items-center justify-center text-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

