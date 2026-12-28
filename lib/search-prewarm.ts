import crypto from "crypto";
import { facebookAdsCache } from "@/lib/cache/facebook-ads-cache";
import {
  clampSearchPage,
  resolveRouteSortBy,
  resolveSearchCacheTtlMs,
} from "@/lib/ads-search-sort";

/**
 * Search cache prewarm (cron 16:05 UTC = 23:05 Asia/Saigon, ngay sau
 * analyzer FULL 23:00): gọi backend cho các truy vấn trang đầu phổ biến
 * nhất và nạp vào đúng facebookAdsCache mà route /api/search/facebook-ads
 * đọc, với cùng cache key + cùng TTL (preset 30 phút, còn lại 10 giờ).
 * Lượt vào trang đầu tiên sau FULL vì thế là cache HIT thay vì chờ
 * backend cold; preset hết TTL tươi vẫn còn bản stale trong grace 24h
 * (xem getStale) cho lượt xem sáng hôm sau.
 *
 * Điều kiện tiên quyết để HIT thật: params ở đây phải khớp params mà
 * client gửi + route chuẩn hóa. Client mặc định: page=1, limit=30,
 * sort_by/sort_order tường minh (trừ new_ads bỏ trống sort, route tự
 * điền start_date và không có sort_order). normalizePrewarmParams áp
 * lại đúng các bước chuẩn hóa của route (kẹp page/limit, new_max_days,
 * resolveRouteSortBy) trước khi tạo key và gọi backend.
 */

export const SEARCH_PREWARM_CONCURRENCY = 4;
export const SEARCH_PREWARM_TIMEOUT_MS = 15_000;

/** Từ khóa phổ biến mặc định (thị trường VN); ghi đè bằng SEARCH_PREWARM_TEXTS. */
export const DEFAULT_PREWARM_TEXTS = [
  "mua ngay",
  "giảm giá",
  "áo mưa",
  "kem chống nắng",
  "dép",
] as const;

const PRESETS = ["weekly_winner", "ready_to_scale", "new_ads"] as const;

export interface PrewarmQuery {
  name: string;
  params: URLSearchParams;
}

function baseParams(): URLSearchParams {
  // Khớp client: itemsPerPage = 30, trang đầu.
  return new URLSearchParams({ page: "1", limit: "30" });
}

function sortedParams(extra: Record<string, string>): URLSearchParams {
  const params = baseParams();
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  return params;
}

/**
 * Danh sách truy vấn hâm nóng: mặc định toàn cầu, VN, OTHER, 3 preset
 * (toàn cầu + VN) và từ khóa phổ biến (VN, relevance). Tổng 3 + 6 + 5
 * = 14 truy vấn trang 1.
 */
export function buildSearchPrewarmQueries(
  texts: readonly string[] = DEFAULT_PREWARM_TEXTS
): PrewarmQuery[] {
  const queries: PrewarmQuery[] = [
    { name: "default", params: sortedParams({ sort_by: "start_date", sort_order: "-1" }) },
    { name: "vn", params: sortedParams({ country: "VN", sort_by: "start_date", sort_order: "-1" }) },
    { name: "other", params: sortedParams({ country: "OTHER", sort_by: "start_date", sort_order: "-1" }) },
  ];

  for (const preset of PRESETS) {
    for (const country of [null, "VN"] as const) {
      const params = baseParams();
      params.set("filter", preset);
      if (country) params.set("country", country);
      if (preset === "new_ads") {
        // Client bỏ trống sort cho new_ads untouched; route điền
        // sort_by=start_date, không có sort_order trong cache key.
        params.set("new_max_days", "5");
      } else {
        params.set(
          "sort_by",
          preset === "weekly_winner" ? "trending_score" : "scaling_score"
        );
        params.set("sort_order", "-1");
      }
      queries.push({
        name: country ? `preset:${preset}:VN` : `preset:${preset}`,
        params,
      });
    }
  }

  for (const text of texts) {
    const trimmed = text.trim().slice(0, 100);
    if (!trimmed) continue;
    queries.push({
      name: `text:${trimmed}`,
      params: sortedParams({
        text: trimmed,
        country: "VN",
        sort_by: "relevance",
        sort_order: "-1",
      }),
    });
  }

  return queries;
}

/**
 * Áp lại chuẩn hóa của route /api/search/facebook-ads lên params thô để
 * cache key + query gửi backend khớp hệt một request thật của client.
 */
export function normalizePrewarmParams(raw: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(raw);

  const rawLimit = parseInt(params.get("limit") || "30", 10);
  params.set("limit", String(Math.min(Math.max(rawLimit || 30, 1), 30)));
  params.set("page", String(clampSearchPage(parseInt(params.get("page") || "1", 10))));

  const rawText = params.get("text");
  if (rawText) {
    const safeText = rawText.trim().slice(0, 100);
    if (safeText) params.set("text", safeText);
    else params.delete("text");
  }

  if (params.get("filter") === "new_ads" && !params.has("new_max_days")) {
    params.set("new_max_days", "5");
  }

  params.set("sort_by", resolveRouteSortBy(params));
  return params;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Cron auth: Bearer CRON_SECRET (Vercel Cron tự gửi khi env có
 * CRON_SECRET) hoặc Bearer / x-fb-internal-token bằng
 * INTERNAL_API_TOKEN cho lần chạy tay. Thiếu cả hai env -> từ chối
 * (fail closed); không chấp nhận token fallback cứng trong code.
 */
export function isSearchPrewarmAuthorized(
  headers: { get(name: string): string | null },
  env: Record<string, string | undefined> = process.env
): boolean {
  const cronSecret = env.CRON_SECRET?.trim();
  const internalToken = env.INTERNAL_API_TOKEN?.trim();
  if (!cronSecret && !internalToken) return false;

  const authorization = headers.get("authorization") || "";
  const bearer = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const internalHeader = headers.get("x-fb-internal-token")?.trim() || "";

  if (cronSecret && bearer && timingSafeEqualString(bearer, cronSecret)) return true;
  if (internalToken && bearer && timingSafeEqualString(bearer, internalToken)) return true;
  if (internalToken && internalHeader && timingSafeEqualString(internalHeader, internalToken)) return true;
  return false;
}

export interface SearchPrewarmResult {
  total: number;
  warmed: number;
  failed: number;
  durationMs: number;
}

interface PrewarmCache {
  createSearchKey(params: URLSearchParams): string;
  set(key: string, data: unknown, ttlMs: number): Promise<void>;
}

export interface SearchPrewarmOptions {
  queries?: PrewarmQuery[];
  fetchFn?: typeof fetch;
  cache?: PrewarmCache;
  baseUrl?: string;
  internalToken?: string;
  concurrency?: number;
  timeoutMs?: number;
}

/**
 * Chạy prewarm với concurrency bị chặn. Chỉ nạp cache khi backend trả
 * 200 + success (giống route search), TTL theo resolveSearchCacheTtlMs.
 * Luôn fetch mới và ghi đè: mục đích là thay bản trước FULL bằng bản
 * sau FULL, không phải tôn trọng entry cũ còn tươi. Kết quả chỉ gồm
 * số đếm — không lộ query/dữ liệu ads ra response cron.
 */
export async function runSearchPrewarm(
  options: SearchPrewarmOptions = {}
): Promise<SearchPrewarmResult> {
  const started = Date.now();
  const fetchFn = options.fetchFn ?? fetch;
  const cache: PrewarmCache = options.cache ?? facebookAdsCache;
  const baseUrl = (
    options.baseUrl ||
    process.env.SEARCH_API_URL ||
    "http://192.168.0.125:80"
  ).replace(/\/+$/, "");
  const internalToken = options.internalToken ?? process.env.INTERNAL_API_TOKEN?.trim() ?? "";
  const timeoutMs = options.timeoutMs ?? SEARCH_PREWARM_TIMEOUT_MS;
  const concurrency = Math.min(
    Math.max(1, Math.floor(options.concurrency ?? SEARCH_PREWARM_CONCURRENCY) || 1),
    8
  );

  const envTexts = process.env.SEARCH_PREWARM_TEXTS?.split(",")
    .map((text) => text.trim())
    .filter(Boolean)
    .slice(0, 10);
  const rawQueries =
    options.queries ??
    buildSearchPrewarmQueries(envTexts && envTexts.length > 0 ? envTexts : DEFAULT_PREWARM_TEXTS);

  // Chuẩn hóa + khử trùng theo cache key trước khi chạy.
  const seenKeys = new Set<string>();
  const jobs: Array<{ params: URLSearchParams; cacheKey: string; ttlMs: number }> = [];
  for (const query of rawQueries) {
    const params = normalizePrewarmParams(query.params);
    const cacheKey = cache.createSearchKey(params);
    if (seenKeys.has(cacheKey)) continue;
    seenKeys.add(cacheKey);
    jobs.push({ params, cacheKey, ttlMs: resolveSearchCacheTtlMs(params) });
  }

  let warmed = 0;
  let failed = 0;
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < jobs.length) {
      const job = jobs[nextIndex++];
      try {
        const headers: Record<string, string> = {};
        if (internalToken) headers["x-fb-internal-token"] = internalToken;
        const res = await fetchFn(`${baseUrl}/api/ads/search?${job.params.toString()}`, {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(timeoutMs),
          cache: "no-store",
        });
        const data = await res.json().catch(() => null);
        if (res.status === 200 && data?.success) {
          await cache.set(job.cacheKey, data, job.ttlMs);
          warmed++;
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, jobs.length) }, () => worker())
  );

  return {
    total: jobs.length,
    warmed,
    failed,
    durationMs: Date.now() - started,
  };
}
