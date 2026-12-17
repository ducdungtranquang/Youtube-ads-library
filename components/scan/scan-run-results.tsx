"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Inbox,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import {
  formatScanDateTime,
  formatScanNumber,
  getScanCountryMeta,
  getScanIndustryLabel,
} from "@/lib/scan/labels";
import type { ScanResultState, ScanRun } from "@/lib/scan/types";
import { ScanResultCard } from "./scan-result-card";

interface ScanRunResultsProps {
  setName: string;
  run: ScanRun | null;
  loading: boolean;
  error: { code?: string; message: string } | null;
  pollTimedOut?: boolean;
  onRetry?: () => void;
  onRefreshHistory?: () => void;
}

export function ScanRunResults({
  setName,
  run,
  loading,
  error,
  pollTimedOut = false,
  onRetry,
  onRefreshHistory,
}: ScanRunResultsProps) {
  const { t, isZh } = useLanguage();
  const [stateFilter, setStateFilter] = useState<"all" | ScanResultState>("all");
  const [showSnapshot, setShowSnapshot] = useState(false);

  const presentStates = useMemo(() => {
    const counts = new Map<ScanResultState, number>();
    if (!run?.results) return counts;
    for (const item of run.results) {
      counts.set(item.state, (counts.get(item.state) || 0) + 1);
    }
    return counts;
  }, [run?.results]);

  const filteredResults = useMemo(() => {
    if (!run?.results) return [];
    if (stateFilter === "all") return run.results;
    return run.results.filter((r) => r.state === stateFilter);
  }, [run?.results, stateFilter]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-card text-card-foreground shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3 text-sm font-semibold text-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          <span>{t.boQuet.actions.running}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-5 space-y-3 text-destructive">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-bold">{t.boQuet.results.runErrorTitle}</p>
            <p className="text-xs">{error.message}</p>
            {error.code && (
              <p className="text-[11px] font-mono opacity-80">{error.code}</p>
            )}
          </div>
        </div>
        {onRetry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="rounded-xl border-destructive/40 text-destructive hover:bg-destructive/15 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            {t.boQuet.actions.retry}
          </Button>
        )}
      </div>
    );
  }

  if (!run) return null;

  const statusBadge =
    run.status === "succeeded"
      ? {
          label: t.boQuet.results.statusSucceeded,
          className: "bg-emerald-50 text-emerald-700 border-emerald-200",
        }
      : run.status === "running"
        ? {
            label: t.boQuet.results.statusRunning,
            className: "bg-sky-50 text-sky-700 border-sky-200",
          }
        : {
            label: t.boQuet.results.statusFailed,
            className: "bg-destructive/10 text-destructive border-destructive/30",
          };

  const analyzedLabel = run.data_analyzed_at
    ? formatScanDateTime(run.data_analyzed_at, isZh, t.boQuet.quota.unknownTime)
    : t.boQuet.quota.unknownTime;
  const lastSeenLabel = run.data_last_seen_max
    ? formatScanDateTime(run.data_last_seen_max, isZh, t.boQuet.quota.unknownTime)
    : t.boQuet.quota.unknownTime;

  const snapshot = run.criteria_snapshot;
  const stateFilterOptions: Array<{
    key: "all" | ScanResultState;
    label: string;
    count: number;
  }> = [
    { key: "all" as const, label: t.boQuet.results.filterAll, count: run.results.length },
    { key: "new" as const, label: t.boQuet.results.filterNew, count: presentStates.get("new") || 0 },
    {
      key: "renotified" as const,
      label: t.boQuet.results.filterRenotified,
      count: presentStates.get("renotified") || 0,
    },
    { key: "seen" as const, label: t.boQuet.results.filterSeen, count: presentStates.get("seen") || 0 },
    {
      key: "baseline" as const,
      label: t.boQuet.results.filterBaseline,
      count: presentStates.get("baseline") || 0,
    },
  ].filter((opt) => opt.key === "all" || opt.count > 0);

  return (
    <section className="rounded-2xl border border-slate-200 bg-card text-card-foreground shadow-sm p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="space-y-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-foreground">
                {t.boQuet.results.title}: {setName}
              </h3>
              <Badge variant="outline" className={`text-[11px] font-semibold ${statusBadge.className}`}>
                {statusBadge.label}
              </Badge>
              <Badge variant="outline" className="text-[11px] font-medium border-border text-muted-foreground">
                {run.trigger === "manual"
                  ? t.boQuet.results.triggerManual
                  : t.boQuet.results.triggerScheduled}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock className="h-3.5 w-3.5" />
                {formatScanDateTime(run.started_at, isZh)}
              </span>
              <span>
                <strong className="font-mono text-foreground">{formatScanNumber(run.result_count)}</strong>{" "}
                {t.boQuet.results.summaryResults}
              </span>
              <span>
                <strong className="font-mono text-emerald-700">{formatScanNumber(run.new_count)}</strong>{" "}
                {t.boQuet.results.summaryNew}
              </span>
              <span>
                <strong className="font-mono text-amber-700">{formatScanNumber(run.renotified_count)}</strong>{" "}
                {t.boQuet.results.summaryRenotified}
              </span>
              <span>
                <strong className="font-mono text-foreground">{formatScanNumber(run.candidate_count)}</strong>{" "}
                {t.boQuet.results.summaryCandidates}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowSnapshot((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
          >
            <span>{t.boQuet.results.snapshotToggle}</span>
            {showSnapshot ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Two required data timestamps of this run */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>
            {t.boQuet.quota.analyzedAt}:{" "}
            <strong className="font-mono text-foreground">{analyzedLabel}</strong>
          </span>
          <span>
            {t.boQuet.quota.lastSeenMax}:{" "}
            <strong className="font-mono text-foreground">{lastSeenLabel}</strong>
          </span>
        </div>

        {/* Criteria Snapshot */}
        {showSnapshot && snapshot && (
          <div className="rounded-xl bg-muted/60 border border-border p-3 text-xs space-y-1.5">
            <div className="flex flex-wrap gap-1.5">
              {snapshot.keywords.map((kw, i) => (
                <Badge key={`${kw}-${i}`} variant="secondary" className="text-[11px]">
                  {kw}
                </Badge>
              ))}
              <Badge variant="outline" className="text-[11px]">
                {snapshot.keyword_mode === "all"
                  ? t.boQuet.list.allMode
                  : t.boQuet.list.anyMode}
              </Badge>
            </div>
            <p className="text-muted-foreground">
              {snapshot.countries.length > 0
                ? snapshot.countries
                    .map((c) => getScanCountryMeta(c, isZh, t.boQuet.list.otherCountry).label)
                    .join(", ")
                : t.boQuet.list.allCountries}{" "}
              ·{" "}
              {snapshot.industries.length > 0
                ? snapshot.industries.map((ind) => getScanIndustryLabel(ind, isZh)).join(", ")
                : t.boQuet.list.allIndustries}{" "}
              · {t.boQuet.list.dupPrefix} {snapshot.min_duplicate}
            </p>
          </div>
        )}
      </div>

      {/* Poll Timeout notice */}
      {pollTimedOut && run.status === "running" && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 flex flex-wrap items-center justify-between gap-2">
          <span>{t.boQuet.results.pollTimeout}</span>
          {onRefreshHistory && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefreshHistory}
              className="rounded-lg border-sky-300 bg-white text-sky-800 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              {t.boQuet.actions.refresh}
            </Button>
          )}
        </div>
      )}

      {/* Truncated Banner */}
      {run.truncated && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{t.boQuet.results.truncatedBanner}</span>
        </div>
      )}

      {/* Candidate cap note */}
      <p className="text-[11px] text-muted-foreground">
        {t.boQuet.results.candidateCapNote}
      </p>

      {/* Failed Run State */}
      {run.status === "failed" ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-destructive space-y-1.5">
          <p className="text-sm font-bold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {t.boQuet.results.runErrorTitle}
          </p>
          <p className="text-xs">{run.error?.message || t.boQuet.errors.loadFailed}</p>
          {run.error?.code && (
            <p className="text-[11px] font-mono opacity-80">{run.error.code}</p>
          )}
        </div>
      ) : run.status === "running" ? (
        <div className="py-10 flex flex-col items-center justify-center gap-3 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">{t.boQuet.actions.running}</p>
        </div>
      ) : run.results.length === 0 ? (
        /* True Empty State */
        <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-border bg-muted/30 space-y-2">
          <Inbox className="h-8 w-8 text-muted-foreground mx-auto" />
          <p className="text-sm font-bold text-foreground">
            {t.boQuet.results.emptyTitle}
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            {t.boQuet.results.emptyDesc}
          </p>
          <p className="text-[11px] text-muted-foreground font-mono pt-1">
            {t.boQuet.quota.analyzedAt}: {analyzedLabel} · {t.boQuet.quota.lastSeenMax}:{" "}
            {lastSeenLabel}
          </p>
        </div>
      ) : (
        <>
          {/* Client-side State Quick Filter */}
          {stateFilterOptions.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {stateFilterOptions.map((opt) => {
                const active = stateFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStateFilter(opt.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-card text-muted-foreground border-border hover:bg-muted"
                    }`}
                  >
                    {opt.label}{" "}
                    <span className="font-mono ml-1 opacity-85">{opt.count}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Result Cards Grid (1 col mobile, 2 md, 3 xl) */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredResults.map((result) => (
              <ScanResultCard
                key={`${result.product_key}-${result.ad_archive_id}`}
                result={result}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
