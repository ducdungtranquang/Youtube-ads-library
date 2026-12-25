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
  getScanStaleness,
  normalizeScanDiagnostics,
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
  /** Re-check this same run on the server (never starts a new run). */
  onCheckAgain?: () => void;
  /** Open the edit form so the user can loosen criteria themselves. */
  onLoosen?: () => void;
  /** Start a fresh run after a failed run (consumes daily quota). */
  onRetryRun?: () => void;
}

export function ScanRunResults({
  setName,
  run,
  loading,
  error,
  pollTimedOut = false,
  onRetry,
  onRefreshHistory,
  onCheckAgain,
  onLoosen,
  onRetryRun,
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
            <p className="text-xs">{t.boQuet.results.errorRetryHint}</p>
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

  const staleness = getScanStaleness({
    dataAsOf: run.data_as_of ?? run.diagnostics?.data_as_of,
    lastSeenMax: run.data_last_seen_max,
    analyzedAt: run.data_analyzed_at,
    staleFlag: run.stale ?? run.diagnostics?.stale,
  });
  const diagnostics = normalizeScanDiagnostics(run);
  const dataAsOfLabel = staleness.dataAsOf
    ? formatScanDateTime(staleness.dataAsOf, isZh, t.boQuet.quota.unknownTime)
    : null;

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
              {run.truncated && (
                <Badge variant="outline" className="text-[11px] font-semibold bg-amber-50 text-amber-800 border-amber-200">
                  {t.boQuet.results.partialBadge}
                </Badge>
              )}
              {staleness.isStale && (
                <Badge variant="outline" className="text-[11px] font-semibold bg-amber-50 text-amber-800 border-amber-200">
                  {t.boQuet.quota.staleTitle}
                </Badge>
              )}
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
          {dataAsOfLabel && (
            <span>
              {t.boQuet.quota.dataAsOf}:{" "}
              <strong className="font-mono text-foreground">{dataAsOfLabel}</strong>
            </span>
          )}
        </div>

        {staleness.isStale && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>{t.boQuet.quota.staleTitle}</strong>
              {dataAsOfLabel ? ` (${t.boQuet.quota.dataAsOf}: ${dataAsOfLabel})` : ""}
              {" — "}
              {t.boQuet.quota.staleDesc}
            </span>
          </div>
        )}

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
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 space-y-2">
          <p>{t.boQuet.results.pollTimeout}</p>
          <p>{t.boQuet.results.runningPendingDesc}</p>
          <div className="flex flex-wrap gap-2">
            {onCheckAgain && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCheckAgain}
                className="rounded-lg border-sky-300 bg-white text-sky-800 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                {t.boQuet.results.checkAgain}
              </Button>
            )}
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
          <p className="text-xs">{t.boQuet.results.failedRetryHint}</p>
          {onRetryRun && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetryRun}
              className="rounded-xl border-destructive/40 text-destructive hover:bg-destructive/15 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              {t.boQuet.actions.retry}
            </Button>
          )}
        </div>
      ) : run.status === "running" ? (
        <div className="py-10 flex flex-col items-center justify-center gap-3 text-muted-foreground text-center px-4">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">{t.boQuet.actions.running}</p>
          <p className="text-xs max-w-md">{t.boQuet.results.runningPendingDesc}</p>
          {onCheckAgain && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCheckAgain}
              className="rounded-xl border-border text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              {t.boQuet.results.checkAgain}
            </Button>
          )}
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
          <div className="text-left max-w-md mx-auto rounded-xl border border-border bg-card px-3.5 py-3 space-y-1.5">
            <p className="text-xs font-bold text-foreground">{t.boQuet.results.diagTitle}</p>
            {diagnostics.esTotal !== null && (
              <p className="text-xs text-muted-foreground">
                {t.boQuet.results.diagEsTotal}:{" "}
                <strong className="font-mono text-foreground">{formatScanNumber(diagnostics.esTotal)}</strong>
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {t.boQuet.results.diagCandidates}:{" "}
              <strong className="font-mono text-foreground">
                {formatScanNumber(diagnostics.candidateCount ?? run.candidate_count)}
              </strong>
            </p>
            <p className="text-xs text-muted-foreground">
              {diagnostics.truncated
                ? t.boQuet.results.diagTruncated
                : t.boQuet.results.diagNotTruncated}
            </p>
            {diagnostics.zeroReason && (
              <p className="text-xs text-muted-foreground">
                {t.boQuet.results.diagReason}: {diagnostics.zeroReason}
              </p>
            )}
            {diagnostics.hints.map((hint, i) => (
              <p key={i} className="text-xs text-muted-foreground">{hint}</p>
            ))}
            <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-0.5 pt-1">
              {snapshot && snapshot.min_duplicate > 1 && (
                <li>{t.boQuet.results.loosenDupHint}</li>
              )}
              {snapshot && (snapshot.run_days_min !== null || snapshot.run_days_max !== null) && (
                <li>{t.boQuet.results.loosenDaysHint}</li>
              )}
              {snapshot && snapshot.status === "active" && (
                <li>{t.boQuet.results.loosenStatusHint}</li>
              )}
              <li>{t.boQuet.results.loosenGenericHint}</li>
            </ul>
            {onLoosen && (
              <Button
                type="button"
                size="sm"
                onClick={onLoosen}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer mt-1"
              >
                {t.boQuet.results.loosenBtn}
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground font-mono pt-1">
            {t.boQuet.quota.analyzedAt}: {analyzedLabel} · {t.boQuet.quota.lastSeenMax}:{" "}
            {lastSeenLabel}
          </p>
        </div>
      ) : (
        <>
          {run.status === "succeeded" && run.new_count === 0 && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 space-y-1">
              <p className="font-bold">{t.boQuet.results.zeroNewTitle}</p>
              <p>{t.boQuet.results.zeroNewDesc}</p>
              {onLoosen && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onLoosen}
                  className="rounded-lg border-sky-300 bg-white text-sky-800 text-xs font-semibold cursor-pointer mt-1"
                >
                  {t.boQuet.results.loosenBtn}
                </Button>
              )}
            </div>
          )}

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
                dataStale={staleness.isStale}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
