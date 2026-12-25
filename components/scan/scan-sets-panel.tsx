"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Clock,
  Lock,
  Plus,
  Radar,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { buildAuthPageUrl } from "@/lib/auth-redirect";
import {
  createScanSet,
  deleteScanSet,
  fetchScanMeta,
  fetchScanQuota,
  fetchScanRun,
  fetchScanRuns,
  fetchScanSets,
  fetchTelegramStatus,
  runScanSet,
  ScanApiError,
  TelegramLegacyError,
  updateScanSet,
} from "@/lib/scan/client";
import {
  formatScanDateTime,
  getScanStaleness,
  isValidScanId,
} from "@/lib/scan/labels";
import type {
  Criteria,
  Meta,
  Quota,
  ScanRun,
  ScanRunSummary,
  ScanSet,
  TelegramStatusResponse,
} from "@/lib/scan/types";
import { ScanHistory } from "./scan-history";
import { ScanRunResults } from "./scan-run-results";
import { ScanSetForm } from "./scan-set-form";
import { ScanSetList } from "./scan-set-list";
import { TelegramCard } from "./telegram-card";

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_ATTEMPTS = 40;

interface ScanSetsPanelProps {
  embedded?: boolean;
}

export function ScanSetsPanel({ embedded = false }: ScanSetsPanelProps) {
  const { user, loading: authLoading } = useAuth();
  const { t, isZh } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlSetParam = searchParams.get("set");
  const urlRunParam = searchParams.get("run");
  const urlSetId = isValidScanId(urlSetParam) ? urlSetParam : null;
  const urlRunId = isValidScanId(urlRunParam) ? urlRunParam : null;

  // Core data blocks
  const [meta, setMeta] = useState<Meta | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [quota, setQuota] = useState<Quota | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);

  const [sets, setSets] = useState<ScanSet[]>([]);
  const [setsLoading, setSetsLoading] = useState(false);
  const [setsError, setSetsError] = useState<string | null>(null);

  const [telegramStatus, setTelegramStatus] = useState<TelegramStatusResponse | null>(null);
  const [telegramLoading, setTelegramLoading] = useState(false);
  const [telegramError, setTelegramError] = useState<string | null>(null);

  // Selection & History
  const [selectedSetId, setSelectedSetId] = useState<string | null>(urlSetId);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(urlRunId);
  const [historyRuns, setHistoryRuns] = useState<ScanRunSummary[]>([]);
  const [historyNextBefore, setHistoryNextBefore] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [activeRun, setActiveRun] = useState<ScanRun | null>(null);
  const [activeRunLoading, setActiveRunLoading] = useState(false);
  const [activeRunError, setActiveRunError] = useState<{
    code?: string;
    message: string;
  } | null>(null);
  const [pollTimedOut, setPollTimedOut] = useState(false);

  // Form / mutation states
  const [formState, setFormState] = useState<{
    open: boolean;
    mode: "create" | "edit";
    targetSet: ScanSet | null;
  }>({ open: false, mode: "create", targetSet: null });
  const [savingForm, setSavingForm] = useState(false);
  const [formServerError, setFormServerError] = useState<{
    code?: string;
    message: string;
    details?: Record<string, unknown>;
  } | null>(null);

  const [runningSetId, setRunningSetId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingTelegramId, setTogglingTelegramId] = useState<string | null>(null);

  // Idempotency key per run intent (kept across retries on network/504)
  const idempotencyKeysRef = useRef<Map<string, string>>(new Map());
  // Synchronous guard: state updates are async, a double-click must not
  // fire two run triggers before runningSetId renders as disabled.
  const runTriggerInFlightRef = useRef<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deepLinkAppliedRef = useRef<string>("");

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const updateUrl = useCallback(
    (nextSetId: string | null, nextRunId: string | null) => {
      const params = new URLSearchParams();
      params.set("tab", "bo-quet");
      if (nextSetId) params.set("set", nextSetId);
      if (nextRunId) params.set("run", nextRunId);
      router.replace(`/theo-doi?${params.toString()}`, { scroll: false });
    },
    [router]
  );

  const loadMeta = useCallback(async () => {
    setMetaLoading(true);
    setMetaError(null);
    try {
      setMeta(await fetchScanMeta());
    } catch (err: unknown) {
      setMetaError(err instanceof Error ? err.message : t.boQuet.errors.loadFailed);
    } finally {
      setMetaLoading(false);
    }
  }, [t.boQuet.errors.loadFailed]);

  const loadQuota = useCallback(async () => {
    setQuotaLoading(true);
    setQuotaError(null);
    try {
      setQuota(await fetchScanQuota());
    } catch (err: unknown) {
      setQuotaError(err instanceof Error ? err.message : t.boQuet.errors.loadFailed);
    } finally {
      setQuotaLoading(false);
    }
  }, [t.boQuet.errors.loadFailed]);

  const loadSets = useCallback(async () => {
    setSetsLoading(true);
    setSetsError(null);
    try {
      setSets(await fetchScanSets());
    } catch (err: unknown) {
      setSetsError(err instanceof Error ? err.message : t.boQuet.errors.loadFailed);
    } finally {
      setSetsLoading(false);
    }
  }, [t.boQuet.errors.loadFailed]);

  const loadTelegram = useCallback(async () => {
    setTelegramLoading(true);
    setTelegramError(null);
    try {
      setTelegramStatus(await fetchTelegramStatus());
    } catch (err: unknown) {
      setTelegramError(
        err instanceof TelegramLegacyError ? err.message : t.boQuet.errors.loadFailed
      );
    } finally {
      setTelegramLoading(false);
    }
  }, [t.boQuet.errors.loadFailed]);

  useEffect(() => {
    if (authLoading || !user?.id) return;
    void Promise.all([loadMeta(), loadQuota(), loadSets(), loadTelegram()]);
  }, [authLoading, user?.id, loadMeta, loadQuota, loadSets, loadTelegram]);

  const loadHistoryForSet = useCallback(
    async (setId: string) => {
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const res = await fetchScanRuns(setId, { limit: 20 });
        setHistoryRuns(res.runs);
        setHistoryNextBefore(res.next_before);
      } catch (err: unknown) {
        setHistoryError(
          err instanceof Error ? err.message : t.boQuet.errors.loadFailed
        );
      } finally {
        setHistoryLoading(false);
      }
    },
    [t.boQuet.errors.loadFailed]
  );

  const loadMoreHistory = useCallback(async () => {
    if (!selectedSetId || !historyNextBefore) return;
    setHistoryLoadingMore(true);
    try {
      const res = await fetchScanRuns(selectedSetId, {
        limit: 20,
        before: historyNextBefore,
      });
      setHistoryRuns((prev) => [...prev, ...res.runs]);
      setHistoryNextBefore(res.next_before);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t.boQuet.errors.loadFailed);
    } finally {
      setHistoryLoadingMore(false);
    }
  }, [selectedSetId, historyNextBefore, t.boQuet.errors.loadFailed]);

  const pollRun = useCallback(
    (runId: string, setId: string, attempt: number) => {
      stopPolling();
      setPollTimedOut(false);
      pollTimerRef.current = setTimeout(async () => {
        try {
          const run = await fetchScanRun(runId);
          setActiveRun(run);
          if (run.status === "running") {
            if (attempt + 1 >= MAX_POLL_ATTEMPTS) {
              // Server may still be running: keep the run button disabled
              // and let the user re-check this same run instead of
              // double-submitting a new one.
              setPollTimedOut(true);
              return;
            }
            pollRun(runId, setId, attempt + 1);
          } else {
            idempotencyKeysRef.current.delete(setId);
            setRunningSetId(null);
            void loadQuota();
            void loadSets();
            void loadHistoryForSet(setId);
          }
        } catch (err: unknown) {
          setRunningSetId(null);
          setActiveRunError({
            code: err instanceof ScanApiError ? err.code : undefined,
            message: err instanceof Error ? err.message : t.boQuet.errors.loadFailed,
          });
        }
      }, POLL_INTERVAL_MS);
    },
    [stopPolling, loadQuota, loadSets, loadHistoryForSet, t.boQuet.errors.loadFailed]
  );

  const openRunDetail = useCallback(
    async (runId: string, setIdForUrl?: string | null) => {
      stopPolling();
      setActiveRunLoading(true);
      setActiveRunError(null);
      setPollTimedOut(false);
      setSelectedRunId(runId);
      try {
        const run = await fetchScanRun(runId);
        setActiveRun(run);
        const resolvedSetId = setIdForUrl || run.scan_set_id;
        setSelectedSetId(resolvedSetId);
        updateUrl(resolvedSetId, run.id);
        if (run.status === "running") {
          setRunningSetId(resolvedSetId);
          pollRun(run.id, resolvedSetId, 0);
        }
      } catch (err: unknown) {
        setActiveRun(null);
        setActiveRunError({
          code: err instanceof ScanApiError ? err.code : undefined,
          message:
            err instanceof ScanApiError &&
            (err.code === "SCAN_RUN_NOT_FOUND" || err.code === "SCAN_SET_NOT_FOUND")
              ? t.boQuet.errors.notFound
              : err instanceof Error
                ? err.message
                : t.boQuet.errors.loadFailed,
        });
      } finally {
        setActiveRunLoading(false);
      }
    },
    [stopPolling, updateUrl, pollRun, t.boQuet.errors.notFound, t.boQuet.errors.loadFailed]
  );

  // Apply deep links (?set=...&run=...) once user is authenticated
  useEffect(() => {
    if (authLoading || !user?.id) return;
    const key = `${urlSetId ?? ""}|${urlRunId ?? ""}`;
    if (deepLinkAppliedRef.current === key) return;
    deepLinkAppliedRef.current = key;

    if (urlRunId) {
      void openRunDetail(urlRunId, urlSetId);
      if (urlSetId) {
        void loadHistoryForSet(urlSetId);
      }
    } else if (urlSetId) {
      setSelectedSetId(urlSetId);
      void loadHistoryForSet(urlSetId);
    }
  }, [authLoading, user?.id, urlSetId, urlRunId, openRunDetail, loadHistoryForSet]);

  const handleViewHistory = (set: ScanSet) => {
    stopPolling();
    setSelectedSetId(set.id);
    setSelectedRunId(null);
    setActiveRun(null);
    setActiveRunError(null);
    setPollTimedOut(false);
    updateUrl(set.id, null);
    void loadHistoryForSet(set.id);
  };

  const handleRunNow = async (set: ScanSet, isRetry = false) => {
    if (runningSetId === set.id || runTriggerInFlightRef.current) return;
    runTriggerInFlightRef.current = set.id;
    stopPolling();
    setRunningSetId(set.id);
    setSelectedSetId(set.id);
    setActiveRunError(null);
    setPollTimedOut(false);

    let key = isRetry ? idempotencyKeysRef.current.get(set.id) : undefined;
    if (!key) {
      key = crypto.randomUUID();
      idempotencyKeysRef.current.set(set.id, key);
    }

    try {
      const { run, status } = await runScanSet(set.id, key);
      setActiveRun(run);
      setSelectedRunId(run.id);
      updateUrl(set.id, run.id);

      if (status === 202 || run.status === "running") {
        runTriggerInFlightRef.current = null;
        pollRun(run.id, set.id, 0);
        return;
      }

      // Finished (succeeded or failed replay) -> clear key so next click starts a fresh intent
      idempotencyKeysRef.current.delete(set.id);
      runTriggerInFlightRef.current = null;
      setRunningSetId(null);
      void loadQuota();
      void loadSets();
      void loadHistoryForSet(set.id);
    } catch (err: unknown) {
      runTriggerInFlightRef.current = null;
      setRunningSetId(null);
      if (err instanceof ScanApiError) {
        if (err.code === "SCAN_ALREADY_RUNNING" && typeof err.details?.run_id === "string") {
          const existingRunId = err.details.run_id;
          setSelectedRunId(existingRunId);
          setRunningSetId(set.id);
          updateUrl(set.id, existingRunId);
          pollRun(existingRunId, set.id, 0);
          return;
        }
        if (err.code === "MANUAL_RUN_LIMIT_REACHED") {
          idempotencyKeysRef.current.delete(set.id);
          void loadQuota();
        } else if (
          err.status !== 504 &&
          err.code !== "SCAN_BACKEND_UNAVAILABLE" &&
          err.code !== "INTERNAL_ERROR"
        ) {
          // Timeout/unavailable/internal: the run may exist server-side,
          // keep the idempotency key so retry replays instead of duplicating.
          idempotencyKeysRef.current.delete(set.id);
        }
        setActiveRunError({ code: err.code, message: err.message });
      } else {
        // Network error -> keep idempotency key for retry
        setActiveRunError({
          code: "SCAN_BACKEND_UNAVAILABLE",
          message: err instanceof Error ? err.message : t.boQuet.errors.loadFailed,
        });
      }
    }
  };

  const handleCheckRunAgain = async () => {
    if (!activeRun || activeRun.status !== "running") return;
    const runId = activeRun.id;
    const setId = activeRun.scan_set_id;
    setPollTimedOut(false);
    try {
      const run = await fetchScanRun(runId);
      setActiveRun(run);
      if (run.status === "running") {
        setRunningSetId(setId);
        pollRun(run.id, setId, 0);
      } else {
        idempotencyKeysRef.current.delete(setId);
        setRunningSetId(null);
        void loadQuota();
        void loadSets();
        void loadHistoryForSet(setId);
      }
    } catch (err: unknown) {
      setActiveRunError({
        code: err instanceof ScanApiError ? err.code : undefined,
        message: err instanceof Error ? err.message : t.boQuet.errors.loadFailed,
      });
    }
  };

  const handleLoosenSelectedSet = () => {
    if (!selectedSet) return;
    // Existing set is unchanged until the user edits + saves in the form.
    setFormServerError(null);
    setFormState({ open: true, mode: "edit", targetSet: selectedSet });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleFormSubmit = async (payload: {
    name: string;
    criteria?: Criteria;
    telegram_enabled?: boolean;
    is_active?: boolean;
  }) => {
    setSavingForm(true);
    setFormServerError(null);
    try {
      if (formState.mode === "create") {
        if (!payload.criteria) return;
        const created = await createScanSet({
          name: payload.name,
          criteria: payload.criteria,
          telegram_enabled: payload.telegram_enabled,
          is_active: payload.is_active,
        });
        setSets((prev) => [created, ...prev]);
        setFormState({ open: false, mode: "create", targetSet: null });
        void loadQuota();
        toast.success(created.name);
      } else if (formState.targetSet) {
        const updated = await updateScanSet(formState.targetSet.id, payload);
        setSets((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        setFormState({ open: false, mode: "create", targetSet: null });
        toast.success(updated.name);
      }
    } catch (err: unknown) {
      if (err instanceof ScanApiError) {
        setFormServerError({
          code: err.code,
          message: err.message,
          details: err.details,
        });
      } else {
        setFormServerError({
          message: err instanceof Error ? err.message : t.boQuet.errors.loadFailed,
        });
      }
    } finally {
      setSavingForm(false);
    }
  };

  const handleDeleteSet = async (set: ScanSet) => {
    setDeletingId(set.id);
    try {
      await deleteScanSet(set.id);
      setSets((prev) => prev.filter((s) => s.id !== set.id));
      if (selectedSetId === set.id) {
        stopPolling();
        setSelectedSetId(null);
        setSelectedRunId(null);
        setActiveRun(null);
        setHistoryRuns([]);
        updateUrl(null, null);
      }
      void loadQuota();
      toast.success(set.name);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t.boQuet.errors.loadFailed);
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleTelegramQuick = async (set: ScanSet, next: boolean) => {
    setTogglingTelegramId(set.id);
    try {
      const updated = await updateScanSet(set.id, { telegram_enabled: next });
      setSets((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t.boQuet.errors.loadFailed);
    } finally {
      setTogglingTelegramId(null);
    }
  };

  const currentUrlForLogin = (() => {
    const qs = searchParams.toString();
    return `/theo-doi${qs ? `?${qs}` : "?tab=bo-quet"}`;
  })();

  const activeLimits = quota?.limits ?? meta?.limits ?? null;
  const activePlan = quota?.plan ?? meta?.plan ?? "free";
  const setsLimitReached = Boolean(
    activeLimits && quota && quota.usage.sets >= activeLimits.sets
  );
  const manualRunsExhausted = Boolean(
    activeLimits && quota && quota.usage.manual_runs_today >= activeLimits.manual_runs_per_day
  );
  const planDisplayName =
    activePlan === "ultra"
      ? t.boQuet.quota.planUltra
      : activePlan === "unlimited"
        ? t.boQuet.quota.planUnlimited
        : t.boQuet.quota.planFree;

  const selectedSet = sets.find((s) => s.id === selectedSetId) ?? null;

  const analyzedText = meta?.data.analyzed_at
    ? formatScanDateTime(meta.data.analyzed_at, isZh, t.boQuet.quota.unknownTime)
    : t.boQuet.quota.unknownTime;
  const lastSeenText = meta?.data.last_seen_max
    ? formatScanDateTime(meta.data.last_seen_max, isZh, t.boQuet.quota.unknownTime)
    : t.boQuet.quota.unknownTime;
  const metaStaleness = getScanStaleness({
    dataAsOf: meta?.data.data_as_of,
    lastSeenMax: meta?.data.last_seen_max,
    analyzedAt: meta?.data.analyzed_at,
    staleFlag: meta?.data.stale,
  });
  const dataAsOfText = metaStaleness.dataAsOf
    ? formatScanDateTime(metaStaleness.dataAsOf, isZh, t.boQuet.quota.unknownTime)
    : null;

  return (
    <div className="flex flex-col flex-1">
      {/* Scanner Hero (hidden when embedded inside /theo-doi) */}
      {!embedded && (
        <section className="relative overflow-hidden bg-slate-950 text-white border-b border-slate-800 py-10 md:py-14">
          <div className="container relative z-10 max-w-6xl mx-auto px-4 md:px-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-indigo-500/20 text-indigo-200 border border-indigo-400/35 px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.boQuet.hero.badge}</span>
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white max-w-3xl">
              {t.boQuet.hero.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
              {t.boQuet.hero.subtitle}
            </p>
            <p className="text-xs text-slate-400 inline-flex items-start gap-2 max-w-3xl">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{t.boQuet.hero.note}</span>
            </p>
          </div>
        </section>
      )}

      <main className={embedded ? "space-y-6 flex-1" : "container max-w-6xl mx-auto px-4 md:px-6 py-8 space-y-6 flex-1"}>
        {authLoading ? (
          <div className="space-y-4">
            <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
            <div className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
          </div>
        ) : !user ? (
          /* Unauthenticated gate */
          <div className="rounded-2xl border border-slate-200 bg-card text-card-foreground shadow-sm p-8 sm:p-10 text-center max-w-xl mx-auto space-y-4">
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-foreground">
              {t.boQuet.auth.title}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t.boQuet.auth.desc}
            </p>
            <Button
              asChild
              className="min-h-[44px] px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer"
            >
              <Link href={buildAuthPageUrl("/login", currentUrlForLogin)}>
                <span>{t.boQuet.auth.loginBtn}</span>
                <ArrowRight className="h-4 w-4 ml-2" />
              </Link>
            </Button>
          </div>
        ) : (
          <>
            {/* Quota & Two Data Timestamps Bar */}
            <section className="rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xs p-4 sm:p-5 space-y-3.5">
              {metaLoading || quotaLoading ? (
                <div className="h-16 rounded-xl bg-slate-200/70 animate-pulse" />
              ) : metaError || quotaError ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive">
                  <span className="inline-flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {metaError || quotaError}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void loadMeta();
                      void loadQuota();
                    }}
                    className="rounded-lg border-destructive/30 text-destructive cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                    {t.boQuet.actions.retry}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm">
                      <Badge
                        className={
                          activePlan === "ultra"
                            ? "bg-amber-50 text-amber-800 border border-amber-200 font-bold"
                            : activePlan === "unlimited"
                              ? "bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold"
                              : "bg-slate-100 text-slate-700 border border-slate-200 font-semibold"
                        }
                      >
                        {t.boQuet.quota.planLabel}: {planDisplayName}
                      </Badge>
                      {quota && (
                        <>
                          <span className="text-slate-600">
                            {t.boQuet.quota.setsUsed}:{" "}
                            <strong className="font-mono text-slate-900">
                              {quota.usage.sets}/{quota.limits.sets}
                            </strong>
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-600">
                            {t.boQuet.quota.runsToday}:{" "}
                            <strong className="font-mono text-slate-900">
                              {quota.usage.manual_runs_today}/{quota.limits.manual_runs_per_day}
                            </strong>
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-xs text-slate-500 font-mono">
                            {t.boQuet.quota.resetDate}: {quota.date}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {activePlan === "free" && (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-9 px-3.5 rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold cursor-pointer"
                        >
                          <Link href="/pricing">{t.boQuet.quota.upgradeCta}</Link>
                        </Button>
                      )}
                      <Button
                        type="button"
                        disabled={!meta || !activeLimits || setsLimitReached}
                        title={setsLimitReached ? t.boQuet.quota.setsLimitReached : undefined}
                        onClick={() => {
                          setFormServerError(null);
                          setFormState({ open: true, mode: "create", targetSet: null });
                        }}
                        className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-2xs cursor-pointer"
                      >
                        <Plus className="h-4 w-4 mr-1.5" />
                        {t.boQuet.actions.createSet}
                      </Button>
                    </div>
                  </div>

                  {/* Two required data freshness timestamps */}
                  <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-indigo-600" />
                      {t.boQuet.quota.analyzedAt}:{" "}
                      <strong className="font-mono text-slate-800">{analyzedText}</strong>
                    </span>
                    <span>
                      {t.boQuet.quota.lastSeenMax}:{" "}
                      <strong className="font-mono text-slate-800">{lastSeenText}</strong>
                    </span>
                    {dataAsOfText && (
                      <span>
                        {t.boQuet.quota.dataAsOf}:{" "}
                        <strong className="font-mono text-slate-800">{dataAsOfText}</strong>
                      </span>
                    )}
                  </div>

                  {metaStaleness.isStale && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>{t.boQuet.quota.staleTitle}</strong>
                        {dataAsOfText
                          ? ` (${t.boQuet.quota.dataAsOf}: ${dataAsOfText})`
                          : ""}
                        {" — "}
                        {t.boQuet.quota.staleDesc}
                      </span>
                    </div>
                  )}

                  {(setsLimitReached || manualRunsExhausted) && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                      {setsLimitReached ? t.boQuet.quota.setsLimitReached : ""}{" "}
                      {manualRunsExhausted
                        ? `${t.boQuet.quota.runsLimitReached} (${quota?.date ?? "—"})`
                        : ""}
                    </p>
                  )}
                </>
              )}
            </section>

            {/* Telegram Connection Card */}
            <TelegramCard
              status={telegramStatus}
              loading={telegramLoading}
              error={telegramError}
              telegramAllowed={activeLimits ? activeLimits.telegram_enabled : null}
              dailyMessageLimit={activeLimits?.telegram_messages_per_day ?? 0}
              dailyMessageUsed={quota?.usage.telegram_messages_today}
              onRefresh={loadTelegram}
            />

            {/* Create/Edit Form */}
            {formState.open && meta && activeLimits && (
              <ScanSetForm
                mode={formState.mode}
                initialSet={formState.targetSet}
                meta={meta}
                limits={activeLimits}
                telegramConnected={Boolean(telegramStatus?.connected)}
                saving={savingForm}
                serverError={formServerError}
                onCancel={() => {
                  setFormState({ open: false, mode: "create", targetSet: null });
                  setFormServerError(null);
                }}
                onSubmit={handleFormSubmit}
              />
            )}

            {/* Scan Sets List */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-foreground inline-flex items-center gap-2">
                    <Radar className="h-5 w-5 text-indigo-600" />
                    {t.boQuet.list.title}
                  </h2>
                  <p className="text-xs text-muted-foreground">{t.boQuet.list.subtitle}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadSets()}
                  disabled={setsLoading}
                  className="rounded-xl border-border text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${setsLoading ? "animate-spin" : ""}`} />
                  {t.boQuet.actions.refresh}
                </Button>
              </div>

              {setsLoading ? (
                <div className="space-y-3">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-36 rounded-2xl bg-slate-200/70 animate-pulse" />
                  ))}
                </div>
              ) : setsError ? (
                <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-5 flex flex-wrap items-center justify-between gap-3 text-destructive text-xs">
                  <span className="inline-flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {setsError}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void loadSets()}
                    className="rounded-lg border-destructive/40 text-destructive cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                    {t.boQuet.actions.retry}
                  </Button>
                </div>
              ) : (
                <ScanSetList
                  sets={sets}
                  selectedSetId={selectedSetId}
                  runningSetId={runningSetId}
                  manualRunsExhausted={manualRunsExhausted}
                  runsExhaustedReason={
                    manualRunsExhausted
                      ? `${t.boQuet.quota.runsLimitReached} (${quota?.date ?? "—"})`
                      : null
                  }
                  telegramAllowed={Boolean(activeLimits?.telegram_enabled)}
                  telegramConnected={Boolean(telegramStatus?.connected)}
                  togglingTelegramId={togglingTelegramId}
                  deletingId={deletingId}
                  onRunNow={(set) => void handleRunNow(set, false)}
                  onViewHistory={handleViewHistory}
                  onEdit={(set) => {
                    setFormServerError(null);
                    setFormState({ open: true, mode: "edit", targetSet: set });
                  }}
                  onDelete={(set) => void handleDeleteSet(set)}
                  onToggleTelegram={(set, next) => void handleToggleTelegramQuick(set, next)}
                  onCreateFirst={() => {
                    setFormServerError(null);
                    setFormState({ open: true, mode: "create", targetSet: null });
                  }}
                />
              )}
            </section>

            {/* Results & History Section */}
            {(selectedSetId || activeRun || activeRunError || activeRunLoading) && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-4">
                  {selectedSetId && (
                    <ScanHistory
                      runs={historyRuns}
                      selectedRunId={selectedRunId}
                      loading={historyLoading}
                      loadingMore={historyLoadingMore}
                      error={historyError}
                      hasMore={Boolean(historyNextBefore)}
                      onSelectRun={(runId) => void openRunDetail(runId, selectedSetId)}
                      onLoadMore={() => void loadMoreHistory()}
                      onRefresh={() => void loadHistoryForSet(selectedSetId)}
                    />
                  )}
                </div>
                <div className="lg:col-span-8">
                  <ScanRunResults
                    setName={selectedSet?.name || activeRun?.scan_set_id || "—"}
                    run={activeRun}
                    loading={activeRunLoading}
                    error={activeRunError}
                    pollTimedOut={pollTimedOut}
                    onRetry={
                      selectedSet &&
                      activeRunError &&
                      (activeRunError.code === "SCAN_BACKEND_TIMEOUT" ||
                        activeRunError.code === "SCAN_BACKEND_UNAVAILABLE" ||
                        activeRunError.code === "INTERNAL_ERROR")
                        ? () => void handleRunNow(selectedSet, true)
                        : undefined
                    }
                    onCheckAgain={
                      activeRun?.status === "running"
                        ? () => void handleCheckRunAgain()
                        : undefined
                    }
                    onLoosen={selectedSet ? handleLoosenSelectedSet : undefined}
                    onRetryRun={
                      selectedSet && activeRun?.status === "failed"
                        ? () => void handleRunNow(selectedSet, false)
                        : undefined
                    }
                    onRefreshHistory={
                      selectedSetId ? () => void loadHistoryForSet(selectedSetId) : undefined
                    }
                  />
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

