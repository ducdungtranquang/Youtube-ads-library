"use client";

import { Info } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";

interface AdsReferenceNoteProps {
  variant?: "banner" | "compact";
  className?: string;
}

export function AdsReferenceNote({
  variant = "banner",
  className = "",
}: AdsReferenceNoteProps) {
  const { isZh } = useLanguage();

  const noteText = isZh
    ? "所提供信息仅供参考，可能会随时间推移而发生变化或存在差异。"
    : "Thông tin cung cấp chỉ để tham khảo, có thể thay đổi, chênh lệch theo thời gian.";

  if (variant === "compact") {
    return (
      <div
        role="note"
        className={`flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-900 ${className}`.trim()}
      >
        <Info className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
        <span>
          <strong className="font-semibold">{isZh ? "提示：" : "Lưu ý: "}</strong>
          {noteText}
        </span>
      </div>
    );
  }

  return (
    <div
      role="note"
      className={`flex items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/75 px-3.5 py-2 text-xs text-amber-900 shadow-2xs ${className}`.trim()}
    >
      <Info className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
      <p className="leading-snug">
        <strong className="font-semibold">{isZh ? "提示：" : "Lưu ý: "}</strong>
        {noteText}
      </p>
    </div>
  );
}

