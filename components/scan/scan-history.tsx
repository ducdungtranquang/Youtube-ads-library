"use client";

import { AlertCircle, AlertTriangle, Clock, History, Loader2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import { formatScanDateTime, formatScanNumber } from "@/lib/scan/labels";
import type { ScanRunSummary } from "@/lib/scan/types";

interface ScanHistoryProps {
  runs: ScanRunSummary[];
  selectedRunId: string | null;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  onSelectRun: (runId: string) => void;
  onLoadMore: () => void;
  onRefresh: () => void;
}

export function ScanHistory({
  runs,
  selectedRunId,
  loading,
  loadingMore,
  error,
  hasMore,
  onSelectRun,
  onLoadMore,
  onRefresh,
}: ScanHistoryProps) {
  const { t, isZh } = useLanguage();

  return (
    <div className="rounded-2xl border border-slate-200 bg-card text-card-foreground shadow-sm p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-foreground inline-flex items-center gap-2">
          <History className="h-4 w-4 text-indigo-600" />
          {t.boQuet.history.title}
        </h4>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={loading}
          className="h-8 rounded-lg border-border text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />
          {t.boQuet.actions.refresh}
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : runs.length === 0 ? (
        <p className="text-xs text-muted-foreground py-4 text-center">
          {t.boQuet.history.empty}
        </p>
      ) : (
        <div className="space-y-2">
          {runs.map((item) => {
            const active = item.id === selectedRunId;
            const statusClass =
              item.status === "succeeded"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : item.status === "running"
                  ? "bg-sky-50 text-sky-700 border-sky-200"
                  : "bg-destructive/10 text-destructive border-destructive/30";
            const statusLabel =
              item.status === "succeeded"
                ? t.boQuet.results.statusSucceeded
                : item.status === "running"
                  ? t.boQuet.results.statusRunning
                  : t.boQuet.results.statusFailed;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectRun(item.id)}
                className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer space-y-1.5 ${
                  active
                    ? "border-indigo-500 bg-indigo-50/70"
                    : "border-border bg-background hover:bg-muted/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-foreground">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    {formatScanDateTime(item.started_at, isZh)}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px] border-border text-muted-foreground">
                      {item.trigger === "manual"
                        ? t.boQuet.results.triggerManual
                        : t.boQuet.results.triggerScheduled}
                    </Badge>
                    <Badge variant="outline" className={`text-[10px] font-semibold ${statusClass}`}>
                      {statusLabel}
                    </Badge>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span>
                    <strong className="font-mono text-foreground">{formatScanNumber(item.result_count)}</strong>{" "}
                    {t.boQuet.results.summaryResults}
                  </span>
                  <span>
                    <strong className="font-mono text-emerald-700">{formatScanNumber(item.new_count)}</strong>{" "}
                    {t.boQuet.results.summaryNew}
                  </span>
                  <span>
                    <strong className="font-mono text-amber-700">{formatScanNumber(item.renotified_count)}</strong>{" "}
                    {t.boQuet.results.summaryRenotified}
                  </span>
                  {item.truncated && (
                    <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                      <AlertTriangle className="h-3 w-3" />
                      {t.boQuet.results.partialBadge}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          {hasMore && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingMore}
              onClick={onLoadMore}
              className="w-full rounded-xl border-border text-xs font-semibold cursor-pointer"
            >
              {loadingMore && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
              {t.boQuet.actions.loadMore}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

