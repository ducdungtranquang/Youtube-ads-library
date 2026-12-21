"use client";

import {
  AlertTriangle,
  Bell,
  BellOff,
  Clock,
  History,
  Loader2,
  Pencil,
  Play,
  Plus,
  Radar,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useLanguage } from "@/contexts/language-context";
import {
  formatScanDateTime,
  getScanCountryMeta,
  getScanIndustryLabel,
} from "@/lib/scan/labels";
import type { ScanSet } from "@/lib/scan/types";

interface ScanSetListProps {
  sets: ScanSet[];
  selectedSetId: string | null;
  runningSetId: string | null;
  manualRunsExhausted: boolean;
  runsExhaustedReason: string | null;
  telegramAllowed: boolean;
  telegramConnected: boolean;
  togglingTelegramId: string | null;
  deletingId: string | null;
  onRunNow: (set: ScanSet) => void;
  onViewHistory: (set: ScanSet) => void;
  onEdit: (set: ScanSet) => void;
  onDelete: (set: ScanSet) => void;
  onToggleTelegram: (set: ScanSet, next: boolean) => void;
  onCreateFirst: () => void;
}

export function ScanSetList({
  sets,
  selectedSetId,
  runningSetId,
  manualRunsExhausted,
  runsExhaustedReason,
  telegramAllowed,
  telegramConnected,
  togglingTelegramId,
  deletingId,
  onRunNow,
  onViewHistory,
  onEdit,
  onDelete,
  onToggleTelegram,
  onCreateFirst,
}: ScanSetListProps) {
  const { t, isZh } = useLanguage();

  if (sets.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-card p-10 text-center space-y-3">
        <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
          <Radar className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-foreground">{t.boQuet.list.emptyTitle}</h3>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
          {t.boQuet.list.emptyDesc}
        </p>
        <Button
          type="button"
          onClick={onCreateFirst}
          className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer mt-2"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          {t.boQuet.actions.createSet}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {sets.map((set) => {
        const c = set.criteria;
        const isSelected = set.id === selectedSetId;
        const isRunning = runningSetId === set.id;
        const keywordPreview = c.keywords.slice(0, 4);
        const extraKeywords = Math.max(0, c.keywords.length - keywordPreview.length);
        const countriesText =
          c.countries.length > 0
            ? c.countries
                .map((code) => {
                  const meta = getScanCountryMeta(code, isZh, t.boQuet.list.otherCountry);
                  return meta.flag ? `${meta.flag} ${meta.code}` : meta.label;
                })
                .join(", ")
            : t.boQuet.list.allCountries;
        const industriesText =
          c.industries.length > 0
            ? c.industries.map((ind) => getScanIndustryLabel(ind, isZh)).join(", ")
            : t.boQuet.list.allIndustries;

        const statusLabel =
          c.status === "active"
            ? t.boQuet.form.statusActive
            : c.status === "paused"
              ? t.boQuet.form.statusPaused
              : t.boQuet.form.statusAll;

        const destLabel =
          c.destination === "messenger"
            ? "Messenger"
            : c.destination === "landing"
              ? "Landing"
              : c.destination === "unknown"
                ? t.boQuet.form.destUnknown
                : t.boQuet.form.destAll;

        const lastRunStatusLabel =
          set.last_run_status === "succeeded"
            ? t.boQuet.results.statusSucceeded
            : set.last_run_status === "running"
              ? t.boQuet.results.statusRunning
              : set.last_run_status === "failed"
                ? t.boQuet.results.statusFailed
                : null;

        return (
          <div
            key={set.id}
            className={`rounded-2xl border bg-white text-slate-900 shadow-xs p-4 sm:p-5 space-y-3.5 transition-colors ${
              isSelected
                ? "border-indigo-500 ring-1 ring-indigo-500/20"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            {/* Top row */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-foreground break-words">
                    {set.name}
                  </h3>
                  {!set.is_active && (
                    <Badge variant="outline" className="text-[11px] bg-slate-100 text-slate-600 border-slate-200">
                      {t.boQuet.list.pausedBadge}
                    </Badge>
                  )}
                  <Badge
                    variant="outline"
                    className={
                      set.telegram_enabled
                        ? "bg-sky-50 text-sky-700 border-sky-200 text-[11px] font-semibold"
                        : "bg-muted text-muted-foreground border-border text-[11px]"
                    }
                  >
                    {set.telegram_enabled ? (
                      <Bell className="h-3 w-3 mr-1" />
                    ) : (
                      <BellOff className="h-3 w-3 mr-1" />
                    )}
                    {set.telegram_enabled ? t.boQuet.list.telegramOn : t.boQuet.list.telegramOff}
                  </Badge>
                </div>

                {/* Keywords summary */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {keywordPreview.map((kw, idx) => (
                    <Badge
                      key={`${kw}-${idx}`}
                      variant="secondary"
                      className="bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-semibold"
                    >
                      {kw}
                    </Badge>
                  ))}
                  {extraKeywords > 0 && (
                    <Badge variant="outline" className="text-[11px] font-mono border-border">
                      +{extraKeywords}
                    </Badge>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    ({c.keyword_mode === "all" ? t.boQuet.list.allMode : t.boQuet.list.anyMode})
                  </span>
                </div>
              </div>

              {/* Quick Telegram switch for paid plans */}
              {telegramAllowed && (
                <div className="flex items-center gap-2 shrink-0 text-xs text-muted-foreground">
                  <span className="text-[11px]">Telegram</span>
                  <Switch
                    checked={set.telegram_enabled}
                    disabled={togglingTelegramId === set.id || (!telegramConnected && !set.telegram_enabled)}
                    onCheckedChange={(checked) => onToggleTelegram(set, checked)}
                    aria-label={t.boQuet.form.telegramLabel}
                  />
                </div>
              )}
            </div>

            {/* Criteria pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-700">
              <span className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1 font-medium">
                {countriesText}
              </span>
              <span className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1 font-medium">
                {industriesText}
              </span>
              <span className="rounded-lg bg-indigo-50/60 border border-indigo-200/70 px-2.5 py-1 font-mono font-semibold text-indigo-900">
                {t.boQuet.list.dupPrefix} {c.min_duplicate}
              </span>
              {(c.run_days_min !== null || c.run_days_max !== null) && (
                <span className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1 font-mono">
                  {t.boQuet.list.daysRange}: {c.run_days_min ?? "—"}–{c.run_days_max ?? "—"}
                </span>
              )}
              <span className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1">
                {statusLabel}
              </span>
              <span className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1">
                {destLabel}
              </span>
              {c.exclude_keywords.length > 0 && (
                <span className="rounded-lg bg-rose-50/70 border border-rose-200/70 px-2.5 py-1 text-rose-800">
                  {t.boQuet.list.excludePrefix}: {c.exclude_keywords.slice(0, 2).join(", ")}
                  {c.exclude_keywords.length > 2 ? ` +${c.exclude_keywords.length - 2}` : ""}
                </span>
              )}
            </div>

            {/* Warning if Telegram enabled while disconnected */}
            {set.telegram_enabled && !telegramConnected && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                <span>{t.boQuet.list.telegramWarnDisconnected}</span>
              </div>
            )}

            {/* Footer: Last run + Actions */}
            <div className="pt-3 border-t border-border flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {t.boQuet.list.lastRun}:{" "}
                  {set.last_run_at ? (
                    <span className="font-mono text-foreground">
                      {formatScanDateTime(set.last_run_at, isZh)}
                    </span>
                  ) : (
                    t.boQuet.list.neverRun
                  )}
                </span>
                {lastRunStatusLabel && (
                  <Badge variant="outline" className="text-[10px] border-border">
                    {lastRunStatusLabel}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={isRunning || manualRunsExhausted}
                  title={manualRunsExhausted ? runsExhaustedReason ?? undefined : undefined}
                  onClick={() => onRunNow(set)}
                  className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-2xs cursor-pointer"
                >
                  {isRunning ? (
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 mr-1.5" />
                  )}
                  {isRunning ? t.boQuet.actions.running : t.boQuet.actions.runNow}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onViewHistory(set)}
                  className="h-9 rounded-xl border-border text-xs font-semibold cursor-pointer"
                >
                  <History className="h-3.5 w-3.5 mr-1.5" />
                  {t.boQuet.actions.viewHistory}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(set)}
                  className="h-9 rounded-xl border-border text-xs font-semibold cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 mr-1.5" />
                  {t.boQuet.actions.edit}
                </Button>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={deletingId === set.id}
                      aria-label={t.boQuet.actions.delete}
                      className="h-9 w-9 rounded-xl text-destructive hover:bg-destructive/10 cursor-pointer"
                    >
                      {deletingId === set.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t.boQuet.list.deleteTitle}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {t.boQuet.list.deleteDesc}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t.boQuet.actions.cancel}</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => onDelete(set)}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {t.boQuet.list.deleteConfirm}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

