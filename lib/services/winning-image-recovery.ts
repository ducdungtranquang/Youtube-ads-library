import { winningImageCandidates } from "../winning-product-image";

export type WinningImageRecoveryStatus = "not_needed" | "recovered" | "failed";
export type WinningImageRecoverySource = "backend_detail" | "backend_search" | null;

export interface WinningImageRecoveryFields {
  thumbnail?: string | null;
  thumbnail_r2?: string | null;
  thumbnail_candidates?: string[];
  image_recovery_status?: WinningImageRecoveryStatus;
  image_recovery_source?: WinningImageRecoverySource;
  image_recovery_reason?: string | null;
  image_validation_status?: "valid" | "dead" | "unknown" | "no_candidate";
  image_validation_reason?: string | null;
  image_validation_checked_at?: string | null;
}

export interface WinningImageRecoveryInput extends WinningImageRecoveryFields {
  title?: string;
  page_name?: string;
  library_url?: string | null;
  ads_spy_url?: string | null;
  image_recovery_ad_id?: string | null;
}

export interface WinningImageRecoverySummary {
  attempted: number;
  recovered: number;
  failed: number;
  reasons: Record<string, number>;
}

type FetchFn = typeof fetch;

interface RecoveryResult {
  candidates: string[];
  source: WinningImageRecoverySource;
  reason: string | null;
}

interface CacheEntry {
  expiresAt: number;
  result: RecoveryResult;
}

const globalForRecovery = globalThis as unknown as {
  winningImageRecoveryCache?: Map<string, CacheEntry>;
  winningImageRecoveryInflight?: Map<string, Promise<RecoveryResult>>;
};
const cache =
  globalForRecovery.winningImageRecoveryCache ||
  (globalForRecovery.winningImageRecoveryCache = new Map());
const inflight =
  globalForRecovery.winningImageRecoveryInflight ||
  (globalForRecovery.winningImageRecoveryInflight = new Map());

const SUCCESS_TTL_MS = 24 * 60 * 60 * 1000;
const MISS_TTL_MS = 60 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 4_000;
const MAX_CONCURRENCY = 4;

/** Parse Meta ad_archive_id from Library/media URLs without trusting arbitrary numbers. */
export function parseAdArchiveId(...values: Array<string | null | undefined>): string | null {
  for (const value of values) {
    if (!value) continue;
    const trimmed = value.trim();
    if (/^\d{8,}$/.test(trimmed)) return trimmed;
    try {
      const url = new URL(trimmed);
      for (const key of ["id", "ad_archive_id", "archive_id", "ad_id"]) {
        const candidate = url.searchParams.get(key)?.trim();
        if (candidate && /^\d{8,}$/.test(candidate)) return candidate;
      }
      const pathMatch = url.pathname.match(/\/(?:ads\/library|ad|ads)\/(\d{8,})(?:\/|$)/i);
      if (pathMatch) return pathMatch[1];
    } catch {
      const match = trimmed.match(/(?:[?&](?:id|ad_archive_id|archive_id|ad_id)=)(\d{8,})/i);
      if (match) return match[1];
    }
  }
  return null;
}

function asRecord(value: unknown): Record<string, any> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : null;
}

function collectAdImageValues(ad: Record<string, any>): Array<string | null | undefined> {
  const values: Array<string | null | undefined> = [
    ad.thumbnail_r2,
    ad.thumbnail,
    ad.image_url,
    ad.video_preview_image_url,
    ad.preview_image_url,
    ad.poster_url,
    ad.page_profile_picture_url,
    ad.page_profile_image_url,
  ];
  for (const image of Array.isArray(ad.images) ? ad.images : []) {
    if (typeof image === "string") values.push(image);
    else if (image && typeof image === "object") {
      values.push(
        image.resized_image_url,
        image.original_image_url,
        image.url,
        image.image_url,
        image.src
      );
    }
  }
  for (const video of Array.isArray(ad.videos) ? ad.videos : []) {
    if (video && typeof video === "object") {
      values.push(
        video.video_preview_image_url,
        video.preview_image_url,
        video.thumbnail_url,
        video.poster_url,
        video.poster
      );
    }
  }
  const snapshot = asRecord(ad.snapshot);
  if (snapshot) values.push(...collectAdImageValues(snapshot));
  return values;
}

/** Extract image candidates from backend detail/search payloads. */
export function extractBackendImageCandidates(payload: unknown): string[] {
  const root = asRecord(payload);
  if (!root) return [];
  const ad = asRecord(root.data) || asRecord(root.ad) || root;
  return winningImageCandidates(...collectAdImageValues(ad));
}

function fold(value: unknown): string {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pageMatches(expected: string, actual: unknown): boolean {
  const a = fold(expected);
  const b = fold(actual);
  return Boolean(a && b && (a === b || a.includes(b) || b.includes(a)));
}

function titleOverlap(expected: string, ad: Record<string, any>): number {
  const expectedTokens = new Set(fold(expected).split(" ").filter((t) => t.length >= 3));
  if (!expectedTokens.size) return 0;
  const actual = fold([ad.headline, ad.title, ad.text, ad.description].filter(Boolean).join(" "));
  let hits = 0;
  for (const token of expectedTokens) if (actual.includes(token)) hits += 1;
  return hits / expectedTokens.size;
}

async function fetchJson(
  fetchFn: FetchFn,
  url: string,
  token: string,
  timeoutMs: number
): Promise<{ status: number; json: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, {
      method: "GET",
      headers: { "x-fb-internal-token": token },
      cache: "no-store",
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
  } finally {
    clearTimeout(timer);
  }
}

async function lookupBackend(
  item: WinningImageRecoveryInput,
  adId: string | null,
  options: { fetchFn: FetchFn; baseUrl: string; token: string; timeoutMs: number }
): Promise<RecoveryResult> {
  const { fetchFn, baseUrl, token, timeoutMs } = options;
  let lastReason = adId ? "backend_detail_not_found" : "missing_ad_archive_id";

  if (adId) {
    try {
      const detail = await fetchJson(
        fetchFn,
        `${baseUrl}/api/ads/detail/${encodeURIComponent(adId)}`,
        token,
        timeoutMs
      );
      if (detail.status >= 200 && detail.status < 300) {
        const candidates = extractBackendImageCandidates(detail.json);
        if (candidates.length) return { candidates, source: "backend_detail", reason: null };
        lastReason = "backend_detail_no_image";
      } else if (detail.status !== 404) {
        lastReason = `backend_detail_http_${detail.status}`;
      }
    } catch (error) {
      lastReason =
        error instanceof Error && error.name === "AbortError"
          ? "backend_detail_timeout"
          : "backend_detail_unavailable";
    }
  }

  const title = (item.title || "").trim();
  const pageName = (item.page_name || "").trim();
  if (!title && !pageName) return { candidates: [], source: null, reason: lastReason };

  const queries: URLSearchParams[] = [];
  if (pageName && title) queries.push(new URLSearchParams({ page_name: pageName, text: title, limit: "10" }));
  if (pageName) queries.push(new URLSearchParams({ page_name: pageName, limit: "10" }));
  if (!pageName && title) queries.push(new URLSearchParams({ text: title, limit: "10" }));

  for (const query of queries) {
    try {
      const search = await fetchJson(
        fetchFn,
        `${baseUrl}/api/ads/search?${query.toString()}`,
        token,
        timeoutMs
      );
      if (search.status < 200 || search.status >= 300) {
        lastReason = `backend_search_http_${search.status}`;
        continue;
      }
      const rows = Array.isArray(search.json?.data)
        ? search.json.data
        : Array.isArray(search.json?.items)
          ? search.json.items
          : [];
      const ranked = rows
        .map((row: any) => {
          const ad = asRecord(row);
          if (!ad) return null;
          const candidates = extractBackendImageCandidates(ad);
          if (!candidates.length) return null;
          const exactId = adId && String(ad.ad_archive_id || ad.id || "") === adId;
          const samePage = pageName ? pageMatches(pageName, ad.page_name) : false;
          const overlap = title ? titleOverlap(title, ad) : 0;
          // Avoid attaching another shop/product image: exact ID, same page,
          // or strong title overlap are the only accepted matches.
          if (!exactId && !samePage && overlap < 0.8) return null;
          return { candidates, score: (exactId ? 100 : 0) + (samePage ? 10 : 0) + overlap };
        })
        .filter(Boolean)
        .sort((a: any, b: any) => b.score - a.score);
      if (ranked[0]) {
        return { candidates: ranked[0].candidates, source: "backend_search", reason: null };
      }
      lastReason = rows.length ? "backend_search_no_matching_image" : "backend_search_not_found";
    } catch (error) {
      lastReason =
        error instanceof Error && error.name === "AbortError"
          ? "backend_search_timeout"
          : "backend_search_unavailable";
    }
  }

  return { candidates: [], source: null, reason: lastReason };
}

export function winningImageRecoveryCacheKey(item: WinningImageRecoveryInput, adId: string | null): string {
  return adId || `page-title:${fold(item.page_name)}|${fold(item.title)}`;
}

async function recoverOne(
  item: WinningImageRecoveryInput,
  options: { fetchFn: FetchFn; baseUrl: string; token: string; timeoutMs: number }
): Promise<RecoveryResult> {
  const adId =
    parseAdArchiveId(item.image_recovery_ad_id) ||
    parseAdArchiveId(item.library_url, item.ads_spy_url);
  const key = winningImageRecoveryCacheKey(item, adId);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.result;
  const pending = inflight.get(key);
  if (pending) return pending;

  const promise = lookupBackend(item, adId, options)
    .then((result) => {
      cache.set(key, {
        result,
        expiresAt: Date.now() + (result.candidates.length ? SUCCESS_TTL_MS : MISS_TTL_MS),
      });
      return result;
    })
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

/**
 * Enrich only rows with no usable Sheet image candidate (dead Bing ImgRaw,
 * Library HTML, missing thumbnail). Existing valid Sheet images are untouched.
 * Internal token stays server-side; returned fields contain image URLs only.
 */
export async function recoverWinningProductImages<T extends WinningImageRecoveryInput>(
  items: T[],
  options?: {
    fetchFn?: FetchFn;
    baseUrl?: string;
    token?: string;
    timeoutMs?: number;
    maxTargets?: number;
  }
): Promise<{ items: T[]; summary: WinningImageRecoverySummary }> {
  const summary: WinningImageRecoverySummary = { attempted: 0, recovered: 0, failed: 0, reasons: {} };
  const baseUrl = (options?.baseUrl || process.env.SEARCH_API_URL || "https://api.ads-spy-tool.tech").replace(/\/+$/, "");
  const token = options?.token ?? process.env.INTERNAL_API_TOKEN?.trim() ?? "";
  const fetchFn = options?.fetchFn || fetch;
  const timeoutMs = options?.timeoutMs || DEFAULT_TIMEOUT_MS;

  const output = items.map((item) => ({ ...item }));
  const allTargets = output
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !(item.thumbnail_candidates || []).length && !item.thumbnail && !item.thumbnail_r2);
  const targets =
    options?.maxTargets == null ? allTargets : allTargets.slice(0, Math.max(0, options.maxTargets));
  for (const { item } of allTargets.slice(targets.length)) {
    item.image_recovery_status = "failed";
    item.image_recovery_source = null;
    item.image_recovery_reason = "materialized_catalog_pending";
  }

  for (const { item } of output.map((item, index) => ({ item, index }))) {
    if ((item.thumbnail_candidates || []).length || item.thumbnail || item.thumbnail_r2) {
      item.image_recovery_status = "not_needed";
      item.image_recovery_source = null;
      item.image_recovery_reason = null;
    }
  }
  if (!targets.length) return { items: output, summary };

  if (!token) {
    for (const { item } of targets) {
      summary.attempted += 1;
      summary.failed += 1;
      summary.reasons.image_recovery_not_configured =
        (summary.reasons.image_recovery_not_configured || 0) + 1;
      item.image_recovery_status = "failed";
      item.image_recovery_source = null;
      item.image_recovery_reason = "image_recovery_not_configured";
    }
    return { items: output, summary };
  }

  let cursor = 0;
  async function worker() {
    while (cursor < targets.length) {
      const { item } = targets[cursor++];
      summary.attempted += 1;
      const result = await recoverOne(item, { fetchFn, baseUrl, token, timeoutMs });
      if (result.candidates.length) {
        item.thumbnail_candidates = result.candidates;
        item.thumbnail_r2 = result.candidates[0];
        item.thumbnail = result.candidates[0];
        item.image_recovery_status = "recovered";
        item.image_recovery_source = result.source;
        item.image_recovery_reason = null;
        summary.recovered += 1;
      } else {
        const reason = result.reason || "image_recovery_failed";
        item.image_recovery_status = "failed";
        item.image_recovery_source = null;
        item.image_recovery_reason = reason;
        summary.failed += 1;
        summary.reasons[reason] = (summary.reasons[reason] || 0) + 1;
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(MAX_CONCURRENCY, targets.length) }, () => worker())
  );
  return { items: output, summary };
}

export function clearWinningImageRecoveryCacheForTests(): void {
  cache.clear();
  inflight.clear();
}

export interface WinningImageRecoveryCacheEntry {
  cache_key: string;
  product_id?: string | null;
  ad_id?: string | null;
  candidates: string[];
  source: WinningImageRecoverySource;
  reason: string | null;
  checked_at: string;
  expires_at: string;
}

export function primeWinningImageRecoveryCache(
  entries: WinningImageRecoveryCacheEntry[]
): number {
  let primed = 0;
  for (const entry of entries) {
    const expiresAt = new Date(entry.expires_at).getTime();
    if (!entry.cache_key || !(expiresAt > Date.now())) continue;
    cache.set(entry.cache_key, {
      expiresAt,
      result: {
        candidates: Array.isArray(entry.candidates) ? entry.candidates : [],
        source: entry.source,
        reason: entry.reason,
      },
    });
    primed += 1;
  }
  return primed;
}

export function exportWinningImageRecoveryCache(
  items: Array<WinningImageRecoveryInput & { id?: string }>
): WinningImageRecoveryCacheEntry[] {
  const out: WinningImageRecoveryCacheEntry[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const adId =
      parseAdArchiveId(item.image_recovery_ad_id) ||
      parseAdArchiveId(item.library_url, item.ads_spy_url);
    const key = winningImageRecoveryCacheKey(item, adId);
    if (seen.has(key)) continue;
    seen.add(key);
    const entry = cache.get(key);
    if (!entry || entry.expiresAt <= Date.now()) continue;
    out.push({
      cache_key: key,
      product_id: item.id || null,
      ad_id: adId,
      candidates: entry.result.candidates,
      source: entry.result.source,
      reason: entry.result.reason,
      checked_at: new Date(
        entry.expiresAt -
          (entry.result.candidates.length ? SUCCESS_TTL_MS : MISS_TTL_MS)
      ).toISOString(),
      expires_at: new Date(entry.expiresAt).toISOString(),
    });
  }
  return out;
}
