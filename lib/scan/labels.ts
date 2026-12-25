import { INDUSTRIES } from "@/lib/constants/industries";
import type { ScanRunDiagnostics } from "./types";
import { COUNTRIES } from "@/components/ads-spy/minea-country-select";

const EXTRA_INDUSTRY_LABELS: Record<string, { vi: string; zh: string }> = {
  toys: { vi: "Đồ chơi", zh: "玩具" },
  plants: { vi: "Cây cảnh", zh: "植物" },
};

export function getScanIndustryLabel(value: string, isZh: boolean): string {
  const key = value.trim().toLowerCase();
  const extra = EXTRA_INDUSTRY_LABELS[key];
  if (extra) {
    return isZh ? extra.zh : extra.vi;
  }
  const matched = INDUSTRIES.find((ind) => ind.value === key);
  if (matched) {
    return isZh ? matched.labelZh : matched.label;
  }
  return value;
}

export function getScanCountryMeta(
  code: string,
  isZh: boolean,
  otherLabel: string
): { code: string; flag: string; label: string } {
  const upper = code.trim().toUpperCase();
  if (upper === "OTHER") {
    return { code: "OTHER", flag: "", label: otherLabel };
  }
  const matched = COUNTRIES.find((c) => c.code === upper);
  if (matched) {
    return {
      code: matched.code,
      flag: matched.flag,
      label: isZh ? matched.zhName : matched.name,
    };
  }
  return { code: upper, flag: "", label: upper };
}

/**
 * Formats an ISO 8601 UTC timestamp in Asia/Ho_Chi_Minh timezone.
 * Returns fallback (default "—") for missing or invalid dates.
 */
export function formatScanDateTime(
  iso: string | null | undefined,
  isZh: boolean,
  fallback = "—"
): string {
  if (!iso) return fallback;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return fallback;
  try {
    return new Intl.DateTimeFormat(isZh ? "zh-CN" : "vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(parsed);
  } catch {
    return parsed.toISOString();
  }
}

export function formatScanDate(
  iso: string | null | undefined,
  isZh: boolean,
  fallback = "—"
): string {
  if (!iso) return fallback;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return fallback;
  try {
    return new Intl.DateTimeFormat(isZh ? "zh-CN" : "vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 10);
  }
}

export function formatScanNumber(
  value: number | null | undefined,
  fallback = "—"
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function formatScanUsd(
  value: number | null | undefined,
  fallback = "—"
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function foldDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function hasAlphaNumericToken(input: string): boolean {
  return /[\p{L}\p{N}]/u.test(input);
}

export function isValidScanId(value: string | null | undefined): value is string {
  if (!value) return false;
  return /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

export function isMp4Url(url: string | null | undefined): boolean {
  if (!url) return false;
  return /\.mp4(\?|$)/i.test(url);
}

export const SCAN_STALE_AFTER_MS = 48 * 60 * 60 * 1000;

export interface ScanStaleness {
  isStale: boolean;
  dataAsOf: string | null;
  ageHours: number | null;
}

/**
 * Data is stale when the backend flags it, or when the freshest known
 * timestamp (data_as_of, else last_seen_max, else analyzed_at) is >48h old.
 * Unknown timestamps are not labelled stale (shown as "chưa rõ" instead).
 */
export function getScanStaleness(
  input: {
    dataAsOf?: string | null;
    lastSeenMax?: string | null;
    analyzedAt?: string | null;
    staleFlag?: boolean | null;
  },
  now: number = Date.now()
): ScanStaleness {
  const dataAsOf = input.dataAsOf || input.lastSeenMax || input.analyzedAt || null;
  const parsed = dataAsOf ? new Date(dataAsOf).getTime() : Number.NaN;
  const ageHours = Number.isFinite(parsed) ? (now - parsed) / 3_600_000 : null;
  const isStale =
    input.staleFlag === true ||
    (ageHours !== null && ageHours * 3_600_000 > SCAN_STALE_AFTER_MS);
  return { isStale, dataAsOf, ageHours };
}

export interface NormalizedScanDiagnostics {
  esTotal: number | null;
  candidateCount: number | null;
  truncated: boolean | null;
  zeroReason: string | null;
  hints: string[];
}

function diagNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

function diagString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Tolerates current + planned backend diagnostic field names. */
export function normalizeScanDiagnostics(run: {
  candidate_count?: number | null;
  truncated?: boolean | null;
  es_total?: number | null;
  zero_reason?: string | null;
  reason_hints?: string[];
  diagnostics?: ScanRunDiagnostics | null;
}): NormalizedScanDiagnostics {
  const d: Record<string, unknown> = run.diagnostics ?? {};
  const rawHints = Array.isArray(d.hints)
    ? d.hints
    : Array.isArray(run.reason_hints)
      ? run.reason_hints
      : diagString(d.hint)
        ? [diagString(d.hint) as string]
        : [];
  return {
    esTotal:
      diagNumber(run.es_total) ??
      diagNumber(d.es_total) ??
      diagNumber(d.esTotal) ??
      diagNumber(d.elasticsearch_total),
    candidateCount:
      diagNumber(run.candidate_count) ?? diagNumber(d.candidate_count),
    truncated:
      typeof run.truncated === "boolean"
        ? run.truncated
        : typeof d.truncated === "boolean"
          ? d.truncated
          : null,
    zeroReason:
      diagString(run.zero_reason) ??
      diagString(d.zero_reason) ??
      diagString(d.reason),
    hints: rawHints.filter(
      (h): h is string => typeof h === "string" && h.trim().length > 0
    ),
  };
}

const DOMAIN_PATTERN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

export function normalizeDomainInput(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "";
  const withoutProtocol = trimmed.replace(/^https?:\/\//i, "");
  const host = withoutProtocol.split("/")[0]?.split("?")[0]?.split("#")[0]?.split(":")[0] || "";
  return host.replace(/^www\./, "");
}

export function isValidDomain(raw: string): boolean {
  const normalized = normalizeDomainInput(raw);
  if (!normalized || normalized.length > 253) return false;
  return DOMAIN_PATTERN.test(normalized);
}

