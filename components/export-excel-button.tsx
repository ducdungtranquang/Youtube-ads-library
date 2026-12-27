"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Crown, Download, FileSpreadsheet, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLanguage } from "@/contexts/language-context";

interface ExportPolicy {
  paid: boolean;
  maxLimit: number;
  dailyLimit: number;
}

interface ExportProgressState {
  percent: number;
  current: number;
  total: number;
  stage: string;
}

const PAID_PRESETS = [50, 100, 300, 500, 1000];
const FREE_PRESETS = [10, 20];

function triggerBase64Download(base64: string, filename: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ExportExcelButton({
  endpoint,
  params,
  label,
  className = "",
}: {
  endpoint: string;
  params: URLSearchParams;
  label?: string;
  className?: string;
}) {
  const { isZh } = useLanguage();
  const resolvedLabel = label || (isZh ? "导出 Excel" : "Xuất Excel");

  const [open, setOpen] = useState(false);
  const [policy, setPolicy] = useState<ExportPolicy>({
    paid: false,
    maxLimit: 20,
    dailyLimit: 2,
  });
  const [policyLoaded, setPolicyLoaded] = useState(false);
  const [selectedLimit, setSelectedLimit] = useState<number>(20);
  const [limitInput, setLimitInput] = useState<string>("20");
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgressState | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/export/quota", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const maxLimit = Number(data.maxLimit) || (data.paid ? 1000 : 20);
        const dailyLimit = Number(data.dailyLimit) || (data.paid ? 20 : 2);
        setPolicy({
          paid: Boolean(data.paid),
          maxLimit,
          dailyLimit,
        });
        const defaultQty = data.paid ? 100 : Math.min(20, maxLimit);
        setSelectedLimit(defaultQty);
        setLimitInput(String(defaultQty));
        setPolicyLoaded(true);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const presets = policy.paid ? PAID_PRESETS : FREE_PRESETS;

  const handleSelectPreset = (qty: number) => {
    const clamped = Math.min(policy.maxLimit, Math.max(1, qty));
    setSelectedLimit(clamped);
    setLimitInput(String(clamped));
  };

  const handleInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    setLimitInput(digits);
    if (!digits) return;
    const num = Number(digits);
    if (Number.isFinite(num) && num > 0) {
      setSelectedLimit(Math.min(policy.maxLimit, num));
    }
  };

  const handleInputBlur = () => {
    const num = Number(limitInput);
    const clamped =
      Number.isFinite(num) && num > 0
        ? Math.min(policy.maxLimit, Math.floor(num))
        : 1;
    setSelectedLimit(clamped);
    setLimitInput(String(clamped));
  };

  const handleCancelExport = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setExporting(false);
    setProgress(null);
    toast.info(isZh ? "已取消导出 Excel" : "Đã hủy xuất Excel.");
  };

  async function startBackgroundExport() {
    if (exporting) return;

    const parsed = Number(limitInput);
    const finalLimit =
      Number.isFinite(parsed) && parsed > 0
        ? Math.min(policy.maxLimit, Math.floor(parsed))
        : selectedLimit;

    setSelectedLimit(finalLimit);
    setLimitInput(String(finalLimit));
    setOpen(false); // Close popover immediately so export runs in background
    setExporting(true);
    setProgress({
      percent: 2,
      current: 0,
      total: finalLimit,
      stage: isZh ? "正在准备导出..." : "Đang chuẩn bị dữ liệu...",
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const exportParams = new URLSearchParams(params.toString());
      exportParams.set("limit", String(finalLimit));
      exportParams.set("stream", "1");

      const res = await fetch(`${endpoint}?${exportParams.toString()}`, {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      });

      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(
          j?.error || (isZh ? "无法导出 Excel。" : "Không xuất được Excel.")
        );
      }

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("spreadsheetml.sheet")) {
        const blob = await res.blob();
        const cd = res.headers.get("content-disposition") || "";
        const name = cd.match(/filename="([^"]+)"/)?.[1] || "export.xlsx";
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success(
          isZh
            ? `已导出 ${res.headers.get("x-export-count") || ""} 行 Excel。`
            : `Đã xuất ${res.headers.get("x-export-count") || ""} dòng Excel.`
        );
        return;
      }

      if (!res.body) {
        throw new Error(isZh ? "导出流不可用。" : "Không đọc được luồng dữ liệu.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let newlineIdx = buffer.indexOf("\n");
        while (newlineIdx !== -1) {
          const line = buffer.slice(0, newlineIdx).trim();
          buffer = buffer.slice(newlineIdx + 1);
          if (line) {
            const evt = JSON.parse(line);
            if (evt.type === "progress") {
              setProgress({
                percent: Number(evt.percent) || 0,
                current: Number(evt.current) || 0,
                total: Number(evt.total) || finalLimit,
                stage: evt.stage || "",
              });
            } else if (evt.type === "done") {
              setProgress({
                percent: 100,
                current: Number(evt.count) || 0,
                total: Number(evt.count) || 0,
                stage: isZh ? "导出完成！" : "Hoàn tất!",
              });
              triggerBase64Download(evt.base64, evt.filename || "export.xlsx");
              toast.success(
                isZh
                  ? `已成功导出 ${evt.count} 行 Excel。`
                  : `Đã xuất ${evt.count} dòng Excel.`
              );
              finished = true;
            } else if (evt.type === "error") {
              throw new Error(evt.error || "Không xuất được Excel.");
            }
          }
          newlineIdx = buffer.indexOf("\n");
        }
      }

      if (!finished && !controller.signal.aborted) {
        throw new Error(
          isZh ? "导出未完成，请重试。" : "Quá trình xuất bị gián đoạn, vui lòng thử lại."
        );
      }
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      toast.error(
        e?.message || (isZh ? "无法导出 Excel。" : "Không xuất được Excel.")
      );
    } finally {
      abortRef.current = null;
      setExporting(false);
      setProgress(null);
    }
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={`relative overflow-hidden h-9 rounded-xl border-emerald-200 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-300 hover:shadow-xs text-emerald-700 text-xs font-bold shrink-0 cursor-pointer transition-all ${className}`}
          >
            {exporting && progress && (
              <span
                className="absolute inset-y-0 left-0 bg-emerald-200/70 transition-all duration-300 pointer-events-none"
                style={{ width: `${Math.max(4, progress.percent)}%` }}
              />
            )}
            <span className="relative z-10 inline-flex items-center">
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 mr-1.5" />
              )}
              {exporting
                ? `${isZh ? "导出中" : "Đang xuất"} ${progress?.percent ?? 0}%`
                : resolvedLabel}
            </span>
          </Button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          className="w-80 p-4 rounded-2xl border border-slate-200 bg-white shadow-xl space-y-3.5 z-50"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {isZh ? "选择导出数量" : "Chọn số lượng xuất Excel"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {policyLoaded
                    ? policy.paid
                      ? isZh
                        ? `每次最多 ${policy.maxLimit.toLocaleString("vi-VN")} 行`
                        : `Tối đa ${policy.maxLimit.toLocaleString("vi-VN")} dòng / lượt`
                      : isZh
                        ? `免费版：每次最多 ${policy.maxLimit} 行 • 每天 ${policy.dailyLimit} 次`
                        : `Free: tối đa ${policy.maxLimit} dòng • ${policy.dailyLimit} lượt/ngày`
                    : isZh
                      ? "正在检查套餐权限..."
                      : "Đang kiểm tra hạn mức..."}
                </p>
              </div>
            </div>
          </div>

          {/* Preset quantity pills */}
          <div className="flex flex-wrap gap-1.5">
            {presets.map((qty) => {
              const isSelected = Number(limitInput) === qty;
              return (
                <button
                  key={qty}
                  type="button"
                  onClick={() => handleSelectPreset(qty)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1 ${
                    isSelected
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
                  }`}
                >
                  {isSelected && <Check className="h-3 w-3" />}
                  <span>{qty.toLocaleString("vi-VN")}</span>
                </button>
              );
            })}
          </div>

          {/* Custom number input */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-600 block">
              {isZh
                ? `或输入自定义数量 (1 - ${policy.maxLimit.toLocaleString("vi-VN")}):`
                : `Hoặc nhập số lượng tùy chọn (1 – ${policy.maxLimit.toLocaleString("vi-VN")}):`}
            </label>
            <Input
              type="text"
              inputMode="numeric"
              value={limitInput}
              onChange={(e) => handleInputChange(e.target.value)}
              onBlur={handleInputBlur}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  startBackgroundExport();
                }
              }}
              placeholder={`1 - ${policy.maxLimit}`}
              className="h-9 text-xs font-semibold rounded-xl border-slate-200 focus-visible:ring-emerald-500"
            />
          </div>

          {!policy.paid && policyLoaded && (
            <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 text-[11px] text-amber-900 flex items-center justify-between gap-2">
              <span>
                {isZh
                  ? "升级可每次导出 1,000 行"
                  : "Nâng cấp để xuất tối đa 1.000 dòng/lượt"}
              </span>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1 font-bold text-amber-700 hover:text-amber-900 underline shrink-0"
              >
                <Crown className="h-3 w-3" />
                {isZh ? "升级" : "Nâng cấp"}
              </Link>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            {exporting ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleCancelExport}
                className="w-full h-9 rounded-xl border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
              >
                <X className="h-3.5 w-3.5 mr-1.5" />
                {isZh ? "取消正在进行的导出" : "Hủy xuất đang chạy ngầm"}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={startBackgroundExport}
                className="w-full h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shadow-xs"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                {isZh
                  ? `后台导出 ${selectedLimit.toLocaleString("vi-VN")} 行`
                  : `Xuất ${selectedLimit.toLocaleString("vi-VN")} dòng (chạy ngầm)`}
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>

      {/* Non-blocking Floating Background Progress Card */}
      {exporting && progress && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-emerald-200 bg-white/95 backdrop-blur-md p-4 shadow-2xl shadow-emerald-950/10 space-y-2.5 animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="h-4 w-4 text-emerald-600 animate-spin shrink-0" />
              <span className="text-xs font-bold text-slate-900 truncate">
                {isZh ? "正在后台导出 Excel" : "Đang xuất Excel chạy ngầm"}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-mono font-extrabold text-emerald-700">
                {progress.percent}%
              </span>
              <button
                type="button"
                onClick={handleCancelExport}
                title={isZh ? "取消导出" : "Hủy xuất"}
                className="h-6 w-6 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
              style={{ width: `${Math.max(3, progress.percent)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="truncate">{progress.stage}</span>
            {progress.total > 0 && (
              <span className="font-mono shrink-0 ml-2">
                {progress.current.toLocaleString("vi-VN")}/{progress.total.toLocaleString("vi-VN")}
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
}
