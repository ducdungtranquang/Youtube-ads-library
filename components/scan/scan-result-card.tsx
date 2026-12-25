"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  ImageOff,
  Layers,
  MessageCircle,
  Search,
  Store,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import {
  formatScanDate,
  formatScanNumber,
  formatScanUsd,
  getScanCountryMeta,
  getScanIndustryLabel,
  isMp4Url,
} from "@/lib/scan/labels";
import type { LandingStatus, MatchedField, ScanResult, ScanResultState } from "@/lib/scan/types";

interface ScanResultCardProps {
  result: ScanResult;
  /** True when the run's data is >48h old: active badge gets a caveat. */
  dataStale?: boolean;
}

export function ScanResultCard({ result, dataStale = false }: ScanResultCardProps) {
  const { t, isZh } = useLanguage();
  const [mediaError, setMediaError] = useState(false);
  const [expandedText, setExpandedText] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const stateBadgeConfig: Record<
    ScanResultState,
    { label: string; className: string }
  > = {
    new: {
      label: t.boQuet.results.filterNew,
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    renotified: {
      label: t.boQuet.results.filterRenotified,
      className: "bg-amber-50 text-amber-800 border-amber-200",
    },
    seen: {
      label: t.boQuet.results.filterSeen,
      className: "bg-slate-100 text-slate-700 border-slate-200",
    },
    baseline: {
      label: t.boQuet.results.filterBaseline,
      className: "bg-sky-50 text-sky-700 border-sky-200",
    },
  };

  const landingBadgeConfig: Record<
    LandingStatus,
    { label: string; className: string }
  > = {
    alive: {
      label: t.boQuet.results.landingAlive,
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    dead: {
      label: t.boQuet.results.landingDead,
      className: "bg-destructive/10 text-destructive border-destructive/30",
    },
    unknown: {
      label: t.boQuet.results.landingUnknown,
      className: "bg-slate-100 text-slate-600 border-slate-200",
    },
    not_checked: {
      label: t.boQuet.results.landingNotChecked,
      className: "bg-slate-100 text-slate-600 border-slate-200",
    },
  };

  const fieldLabels: Record<MatchedField, string> = {
    text: t.boQuet.results.fieldText,
    headline: t.boQuet.results.fieldHeadline,
    description: t.boQuet.results.fieldDescription,
  };

  const stateBadge = stateBadgeConfig[result.state];
  const landingBadge = landingBadgeConfig[result.landing_status];
  const bodyText = result.text || result.headline || result.description || "";
  const showExpandToggle = bodyText.length > 180;
  const isVideo = isMp4Url(result.thumbnail_r2);
  const resolvedMediaType =
    result.media_type === "video" || result.media_type === "image"
      ? result.media_type
      : result.thumbnail_r2
        ? isVideo
          ? "video"
          : "image"
        : "unknown";
  const formatOptionalNum = (val: number | null | undefined): string =>
    typeof val === "number" && Number.isFinite(val) ? formatScanNumber(val) : "—";
  const signalLabels: Record<string, string> = {
    new_ads: t.boQuet.form.signalNewAds,
    weekly_winner: t.boQuet.form.signalWeeklyWinner,
    ready_to_scale: t.boQuet.form.signalReadyToScale,
  };
  const countrySourceLabel =
    result.country_inferred === true
      ? t.boQuet.results.detailCountryInferred
      : result.country_inferred === false
        ? t.boQuet.results.detailCountryExplicit
        : "—";

  const countriesText =
    result.countries.length > 0
      ? result.countries
          .map((code) => {
            const meta = getScanCountryMeta(code, isZh, t.boQuet.list.otherCountry);
            return meta.flag ? `${meta.flag} ${meta.code}` : meta.code;
          })
          .join(", ")
      : t.boQuet.results.noCountryLabel;

  const destinationLabel =
    result.destination === "messenger"
      ? "Messenger"
      : result.destination === "landing"
        ? "Landing"
        : t.boQuet.results.destUnknown;

  return (
    <article className="rounded-2xl border border-slate-200 bg-card text-card-foreground shadow-sm overflow-hidden flex flex-col">
      {/* Media Preview */}
      <div className="relative aspect-video w-full bg-slate-950 flex items-center justify-center overflow-hidden">
        {result.thumbnail_r2 && !mediaError ? (
          isVideo ? (
            <video
              src={result.thumbnail_r2}
              controls
              muted
              playsInline
              preload="metadata"
              onError={() => setMediaError(true)}
              className="h-full w-full object-contain bg-slate-950"
            />
          ) : (
            <img
              src={result.thumbnail_r2}
              alt={result.page_name || result.ad_archive_id}
              onError={() => setMediaError(true)}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          )
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 text-slate-400 p-4 text-center">
            <ImageOff className="h-6 w-6" />
            <span className="text-xs">{t.boQuet.results.noMedia}</span>
          </div>
        )}

        <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className={`text-[11px] font-bold shadow-sm ${stateBadge.className}`}>
            {stateBadge.label}
            {result.state === "renotified" && result.previous_duplicate_count !== null && (
              <span className="ml-1 font-mono">
                {result.previous_duplicate_count} → {result.duplicate_count}
              </span>
            )}
          </Badge>
          <Badge
            variant="outline"
            className={
              result.status === "active"
                ? "bg-emerald-950/85 text-emerald-300 border-emerald-500/40 text-[11px] font-semibold"
                : "bg-slate-900/90 text-slate-300 border-slate-600/60 text-[11px] font-semibold"
            }
          >
            {result.status === "active"
              ? dataStale
                ? `${t.boQuet.form.statusActive} · ${t.boQuet.results.staleBadge}`
                : t.boQuet.form.statusActive
              : t.boQuet.form.statusPaused}
          </Badge>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 flex-1 flex flex-col gap-3">
        {/* Page + Country + Industry */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <Store className="h-4 w-4 text-indigo-600 shrink-0" />
            <span className="text-sm font-bold text-foreground truncate">
              {result.page_name || "—"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
              <Globe className="h-3 w-3" />
              {countriesText}
            </span>
            {result.industry && (
              <Badge variant="outline" className="text-[11px] font-medium border-border text-muted-foreground">
                {getScanIndustryLabel(result.industry, isZh)}
              </Badge>
            )}
          </div>
        </div>

        {/* Duplicate + Duration + Dates */}
        <div className="rounded-xl bg-muted/60 border border-border p-2.5 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Layers className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
              <span>{t.boQuet.results.dupUnit}</span>
            </span>
            <span className="font-mono font-bold text-foreground">
              {formatScanNumber(result.duplicate_count)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-muted-foreground pt-1 border-t border-border">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3 shrink-0" />
              {t.boQuet.results.startDate}:{" "}
              <strong className="font-mono text-foreground">
                {formatScanDate(result.start_date, isZh)}
              </strong>
            </span>
            <span className="text-right">
              {result.duration_days !== null
                ? `${result.duration_days} ${t.boQuet.results.durationDays}`
                : "—"}
            </span>
            <span className="col-span-2">
              {t.boQuet.results.lastSeen}:{" "}
              <strong className="font-mono text-foreground">
                {formatScanDate(result.last_seen, isZh)}
              </strong>
            </span>
          </div>
        </div>

        {/* Mandatory Match Evidence */}
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-2.5 space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 font-bold text-indigo-900">
              <Search className="h-3 w-3" />
              {t.boQuet.results.matchedLabel} ({fieldLabels[result.matched_field]})
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {result.matched_keywords.length > 0 ? (
              result.matched_keywords.map((kw, idx) => (
                <Badge
                  key={`${kw}-${idx}`}
                  variant="secondary"
                  className="bg-white text-indigo-800 border border-indigo-200 text-[10px] font-semibold px-1.5 py-0"
                >
                  {kw}
                </Badge>
              ))
            ) : (
              <span className="text-[11px] text-muted-foreground">—</span>
            )}
          </div>
          <p className="text-[11px] text-slate-800 leading-relaxed break-words">
            {result.matched_snippet || "—"}
          </p>
        </div>

        {/* Ad Copy */}
        <div className="space-y-1 text-xs">
          {bodyText ? (
            <>
              <p
                className={`text-foreground leading-relaxed whitespace-pre-line break-words ${
                  expandedText ? "" : "line-clamp-3"
                }`}
              >
                {bodyText}
              </p>
              {showExpandToggle && (
                <button
                  type="button"
                  onClick={() => setExpandedText((prev) => !prev)}
                  className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  {expandedText
                    ? t.boQuet.actions.showLess
                    : t.boQuet.actions.showMore}
                </button>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">—</p>
          )}
        </div>

        {/* Destination & Media Type & Landing Status */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted text-foreground font-semibold">
            {result.destination === "messenger" ? (
              <MessageCircle className="h-3 w-3 text-sky-600" />
            ) : (
              <Globe className="h-3 w-3 text-indigo-600" />
            )}
            {destinationLabel}
          </span>
          {resolvedMediaType !== "unknown" && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
              {resolvedMediaType === "video" ? (
                <Video className="h-3 w-3" />
              ) : (
                <ImageIcon className="h-3 w-3" />
              )}
              {resolvedMediaType === "video"
                ? t.boQuet.results.mediaVideoBadge
                : t.boQuet.results.mediaImageBadge}
            </span>
          )}
          {result.destination === "landing" && (
            <Badge variant="outline" className={`text-[10px] font-semibold ${landingBadge.className}`}>
              {landingBadge.label}
            </Badge>
          )}
          {result.landing_url && (
            <a
              href={result.landing_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-semibold"
            >
              <span>{t.boQuet.actions.openLanding}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {/* Estimated Metrics */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
          <div className="rounded-lg bg-muted/50 p-1.5">
            <p className="text-[10px] text-muted-foreground truncate">
              {t.boQuet.results.spendEst}
            </p>
            <p className="font-mono text-xs font-bold text-foreground mt-0.5">
              {formatScanUsd(result.estimated_spend_usd)}
            </p>
          </div>
          <div className="rounded-lg bg-muted/50 p-1.5">
            <p className="text-[10px] text-muted-foreground truncate">
              {t.boQuet.results.reachEst}
            </p>
            <p className="font-mono text-xs font-bold text-foreground mt-0.5">
              {formatScanNumber(result.estimated_reach)}
            </p>
          </div>
          <div className="rounded-lg bg-muted/50 p-1.5">
            <p className="text-[10px] text-muted-foreground truncate">
              {t.boQuet.results.scalingEst}
            </p>
            <p className="font-mono text-xs font-bold text-foreground mt-0.5">
              {formatScanNumber(result.scaling_score)}
            </p>
          </div>
        </div>

        {/* Expandable Details (missing fields render "—", never crash) */}
        <div className="rounded-xl border border-border bg-muted/30">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="w-full px-2.5 py-2 flex items-center justify-between text-[11px] font-semibold text-foreground cursor-pointer"
          >
            <span>
              {showDetails
                ? t.boQuet.results.detailsCollapse
                : t.boQuet.results.detailsExpand}
            </span>
            {showDetails ? (
              <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </button>
          {showDetails && (
            <div className="px-2.5 pb-2.5 pt-1.5 border-t border-border space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t.boQuet.results.detailScore}</span>
                <span className="font-mono font-semibold text-foreground">
                  {formatOptionalNum(result.score)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t.boQuet.results.detailTrending}</span>
                <span className="font-mono font-semibold text-foreground">
                  {formatOptionalNum(result.trending_score)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t.boQuet.results.detailScaling}</span>
                <span className="font-mono font-semibold text-foreground">
                  {formatOptionalNum(result.scaling_score)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t.boQuet.results.detailTier}</span>
                <span className="font-mono font-semibold text-foreground">
                  {result.estimated_spend_tier || "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t.boQuet.results.detailAgeDays}</span>
                <span className="font-mono font-semibold text-foreground">
                  {formatOptionalNum(result.age_days)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">{t.boQuet.results.detailDomain}</span>
                <span className="font-mono font-semibold text-foreground truncate max-w-[160px]">
                  {result.domain || "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t.boQuet.results.detailPageAdsCount}
                </span>
                <span className="font-mono font-semibold text-foreground">
                  {formatOptionalNum(result.page_ads_count)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t.boQuet.results.detailDomainAdsCount}
                </span>
                <span className="font-mono font-semibold text-foreground">
                  {formatOptionalNum(result.domain_ads_count)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t.boQuet.results.detailCountrySource}
                </span>
                <span className="font-medium text-foreground">{countrySourceLabel}</span>
              </div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-muted-foreground shrink-0">
                  {t.boQuet.results.detailSignals}
                </span>
                {result.signals && result.signals.length > 0 ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    {result.signals.map((sig) => (
                      <Badge
                        key={sig}
                        variant="secondary"
                        className="text-[10px] px-1.5 py-0 font-medium"
                      >
                        {signalLabels[sig] || sig}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <span className="font-mono text-foreground">—</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-auto pt-2 flex flex-wrap items-center gap-2 border-t border-border">
          <Button
            asChild
            size="sm"
            className="flex-1 min-w-[120px] h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Link href={`/facebook-ads-search?ad=${encodeURIComponent(result.ad_archive_id)}`}>
              <span>{t.boQuet.actions.viewInTool}</span>
              <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </Link>
          </Button>
          {result.ad_library_url && (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-xl border-border text-xs font-semibold cursor-pointer"
            >
              <a
                href={result.ad_library_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{t.boQuet.actions.adLibrary}</span>
                <ExternalLink className="h-3 w-3 ml-1" />
              </a>
            </Button>
          )}
          <span className="sr-only">
            <Copy className="h-3 w-3" />
            {result.ad_archive_id}
          </span>
        </div>
      </div>
    </article>
  );
}

