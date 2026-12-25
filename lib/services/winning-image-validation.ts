import { createHash } from "crypto";
import { lookup } from "dns/promises";
import { isIP } from "net";
import {
  usableWinningImageCandidates,
  type WinningImageFields,
} from "../winning-product-image";

export type WinningImageValidationStatus = "valid" | "dead" | "unknown" | "no_candidate";
export type WinningImageValidationMode = "cached" | "bounded" | "refresh";

export interface WinningImageValidationFields extends WinningImageFields {
  image_validation_status?: WinningImageValidationStatus;
  image_validation_reason?: string | null;
  image_validation_checked_at?: string | null;
}

export interface WinningImageValidationSummary {
  mode: WinningImageValidationMode;
  urls_total: number;
  urls_cached: number;
  urls_attempted: number;
  urls_valid: number;
  urls_dead: number;
  urls_unknown: number;
  products_valid: number;
  products_dead: number;
  products_unknown: number;
  products_no_candidate: number;
  background_scheduled: boolean;
  reasons: Record<string, number>;
}

interface UrlValidationResult {
  status: Exclude<WinningImageValidationStatus, "no_candidate">;
  reason: string;
  checkedAt: number;
  expiresAt: number;
}

type FetchFn = typeof fetch;
type Resolver = (hostname: string) => Promise<Array<{ address: string; family: number }>>;

export interface WinningImageValidationOptions {
  mode?: WinningImageValidationMode;
  fetchFn?: FetchFn;
  resolver?: Resolver;
  concurrency?: number;
  timeoutMs?: number;
  maxUrls?: number;
  budgetMs?: number;
  backgroundKey?: string;
  scheduleBackground?: boolean;
  /** Restrict network validation to selected items (e.g. just recovered). */
  validateItem?: (item: WinningImageValidationFields, index: number) => boolean;
}

const SUCCESS_TTL_MS = 24 * 60 * 60 * 1000;
const DEAD_TTL_MS = 6 * 60 * 60 * 1000;
const UNKNOWN_TTL_MS = 15 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 4_000;
const MAX_REDIRECTS = 3;
const MAX_BYTES = 64 * 1024;

const globalForValidation = globalThis as unknown as {
  winningImageValidationCache?: Map<string, UrlValidationResult>;
  winningImageValidationInflight?: Map<string, Promise<UrlValidationResult>>;
  winningImageValidationBackground?: Map<string, Promise<WinningImageValidationSummary>>;
};
const cache =
  globalForValidation.winningImageValidationCache ||
  (globalForValidation.winningImageValidationCache = new Map());
const inflight =
  globalForValidation.winningImageValidationInflight ||
  (globalForValidation.winningImageValidationInflight = new Map());
const background =
  globalForValidation.winningImageValidationBackground ||
  (globalForValidation.winningImageValidationBackground = new Map());

function cacheKey(url: string): string {
  return createHash("sha256").update(url).digest("hex");
}

function isPrivateIpv4(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIp(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return isPrivateIpv4(address);
  if (family !== 6) return true;
  const normalized = address.toLowerCase().split("%")[0];
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice(7);
    if (isIP(mapped) === 4) return isPrivateIpv4(mapped);
  }
  return (
    normalized === "::" ||
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    /^fe[89ab]/.test(normalized) ||
    normalized.startsWith("ff") ||
    normalized.startsWith("2001:db8")
  );
}

async function assertPublicUrl(url: URL, resolver: Resolver): Promise<void> {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw Object.assign(new Error("unsupported_protocol"), { validationReason: "unsupported_protocol" });
  }
  if (url.username || url.password) {
    throw Object.assign(new Error("url_credentials"), { validationReason: "url_credentials" });
  }
  const port = url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80;
  if (![80, 443].includes(port)) {
    throw Object.assign(new Error("blocked_port"), { validationReason: "blocked_port" });
  }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname === "metadata.google.internal"
  ) {
    throw Object.assign(new Error("blocked_host"), { validationReason: "blocked_host" });
  }
  if (isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw Object.assign(new Error("blocked_private_ip"), {
        validationReason: "blocked_private_ip",
      });
    }
    return;
  }
  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await resolver(hostname);
  } catch {
    throw Object.assign(new Error("dns_lookup_failed"), {
      validationReason: "dns_lookup_failed",
      validationUnknown: true,
    });
  }
  if (!addresses.length || addresses.some(({ address }) => isPrivateIp(address))) {
    // Do not fetch (SSRF), but do not hide the product solely because the
    // server resolver/proxy returns private/CGNAT addresses for public
    // hosts. Browser image loading may still work; client hide remains.
    throw Object.assign(new Error("blocked_private_dns"), {
      validationReason: "blocked_private_dns",
      validationUnknown: true,
    });
  }
}

function hasImageMagic(bytes: Uint8Array, contentType: string): boolean {
  if (bytes.length < 3) return false;
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...bytes.slice(start, start + length));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true; // JPEG
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  ) return true; // PNG
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return true;
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return true;
  if (bytes.length >= 12 && ascii(4, 4) === "ftyp" && /^(avif|avis|heic|heix|mif1|msf1)$/.test(ascii(8, 4))) {
    return true;
  }
  if (ascii(0, 2) === "BM" || (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0)) {
    return true; // BMP / ICO
  }
  const text = new TextDecoder().decode(bytes.slice(0, Math.min(bytes.length, 512))).trimStart().toLowerCase();
  if (contentType.includes("image/svg+xml") && (text.startsWith("<svg") || text.startsWith("<?xml"))) {
    return true;
  }
  return false;
}

async function readPrefix(response: Response): Promise<Uint8Array> {
  if (!response.body) return new Uint8Array(await response.arrayBuffer()).slice(0, MAX_BYTES);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.length) continue;
      const slice = value.slice(0, MAX_BYTES - total);
      chunks.push(slice);
      total += slice.length;
      if (total >= 32) break; // magic bytes only; do not download whole image
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function result(
  status: UrlValidationResult["status"],
  reason: string
): UrlValidationResult {
  const checkedAt = Date.now();
  return {
    status,
    reason,
    checkedAt,
    expiresAt:
      checkedAt +
      (status === "valid" ? SUCCESS_TTL_MS : status === "dead" ? DEAD_TTL_MS : UNKNOWN_TTL_MS),
  };
}

async function validateUrlOnce(
  rawUrl: string,
  options: Required<Pick<WinningImageValidationOptions, "fetchFn" | "resolver" | "timeoutMs">>
): Promise<UrlValidationResult> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return result("dead", "invalid_url");
  }

  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
    try {
      await assertPublicUrl(url, options.resolver);
    } catch (error: any) {
      return result(
        error?.validationUnknown ? "unknown" : "dead",
        error?.validationReason || "blocked_url"
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    let response: Response;
    try {
      response = await options.fetchFn(url.toString(), {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8",
          Range: `bytes=0-${MAX_BYTES - 1}`,
          "User-Agent": "AdsSpyTool-ImageValidator/1.0",
        },
      });
    } catch (error: any) {
      return result(
        "unknown",
        error?.name === "AbortError" ? "timeout" : "network_error"
      );
    } finally {
      clearTimeout(timer);
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel().catch(() => undefined);
      if (!location) return result("dead", `http_${response.status}_no_location`);
      if (redirect === MAX_REDIRECTS) return result("dead", "too_many_redirects");
      try {
        url = new URL(location, url);
      } catch {
        return result("dead", "invalid_redirect");
      }
      continue;
    }

    if (response.status === 429 || response.status >= 500) {
      await response.body?.cancel().catch(() => undefined);
      return result("unknown", `http_${response.status}`);
    }
    if (response.status !== 200 && response.status !== 206) {
      await response.body?.cancel().catch(() => undefined);
      return result("dead", `http_${response.status}`);
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    const bytes = await readPrefix(response).catch(() => new Uint8Array());
    if (!bytes.length) return result("dead", "empty_body");
    if (hasImageMagic(bytes, contentType)) return result("valid", "image_magic");
    if (contentType.includes("text/html")) return result("dead", "html_body");
    if (contentType.startsWith("text/")) return result("dead", "text_body");
    if (contentType.startsWith("image/")) return result("dead", "invalid_image_bytes");
    return result("dead", "non_image_body");
  }
  return result("dead", "too_many_redirects");
}

async function validateUrl(
  url: string,
  options: WinningImageValidationOptions & { strictTransient?: boolean }
): Promise<{ result: UrlValidationResult; cached: boolean; attempted: boolean }> {
  const key = cacheKey(url);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return { result: cached, cached: true, attempted: false };
  }
  const pending = inflight.get(key);
  if (pending) return { result: await pending, cached: false, attempted: false };

  const fetchFn = options.fetchFn || fetch;
  const resolver =
    options.resolver ||
    (async (hostname: string) => lookup(hostname, { all: true, verbatim: true }));
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const promise = (async () => {
    let validation = await validateUrlOnce(url, { fetchFn, resolver, timeoutMs });
    // Refresh/background validation retries one transient failure. If it is
    // still timeout/network/5xx, treat it as dead for list purposes and cache
    // briefly as unknown-state reason with dead TTL handled by status.
    if (validation.status === "unknown" && options.strictTransient) {
      validation = await validateUrlOnce(url, { fetchFn, resolver, timeoutMs });
      if (
        validation.status === "unknown" &&
        !["blocked_private_dns", "dns_lookup_failed"].includes(validation.reason)
      ) {
        validation = result("dead", validation.reason);
      }
    }
    cache.set(key, validation);
    return validation;
  })().finally(() => {
    if (inflight.get(key) === promise) inflight.delete(key);
  });
  inflight.set(key, promise);
  return { result: await promise, cached: false, attempted: true };
}

function emptySummary(mode: WinningImageValidationMode): WinningImageValidationSummary {
  return {
    mode,
    urls_total: 0,
    urls_cached: 0,
    urls_attempted: 0,
    urls_valid: 0,
    urls_dead: 0,
    urls_unknown: 0,
    products_valid: 0,
    products_dead: 0,
    products_unknown: 0,
    products_no_candidate: 0,
    background_scheduled: false,
    reasons: {},
  };
}

export function mergeWinningImageValidationSummaries(
  a: WinningImageValidationSummary,
  b: WinningImageValidationSummary
): WinningImageValidationSummary {
  const reasons = { ...a.reasons };
  for (const [reason, count] of Object.entries(b.reasons)) {
    reasons[reason] = (reasons[reason] || 0) + count;
  }
  return {
    mode: b.mode === "refresh" || a.mode === "refresh" ? "refresh" : b.mode,
    urls_total: a.urls_total + b.urls_total,
    urls_cached: a.urls_cached + b.urls_cached,
    urls_attempted: a.urls_attempted + b.urls_attempted,
    urls_valid: a.urls_valid + b.urls_valid,
    urls_dead: a.urls_dead + b.urls_dead,
    urls_unknown: a.urls_unknown + b.urls_unknown,
    products_valid: b.products_valid,
    products_dead: b.products_dead,
    products_unknown: b.products_unknown,
    products_no_candidate: b.products_no_candidate,
    background_scheduled: a.background_scheduled || b.background_scheduled,
    reasons,
  };
}

/**
 * Validate product image candidates without making a normal user request wait
 * for the whole catalog. Cached dead candidates are pruned immediately;
 * unknown candidates remain visible (client hide is the last line) while a
 * background refresh populates the URL cache. Admin refresh uses mode=refresh
 * and waits for the full catalog, after which pagination is exact.
 */
export async function applyWinningImageValidation<T extends WinningImageValidationFields>(
  items: T[],
  options: WinningImageValidationOptions = {}
): Promise<{ items: T[]; summary: WinningImageValidationSummary }> {
  const mode = options.mode || "cached";
  const summary = emptySummary(mode);
  const output = items.map((item) => ({ ...item }));
  const candidatesByItem = output.map((item) => usableWinningImageCandidates(item));
  const selectedUrls = candidatesByItem.flatMap((candidates, index) =>
    !options.validateItem || options.validateItem(output[index], index) ? candidates : []
  );
  const uniqueUrls = [...new Set(selectedUrls)];
  summary.urls_total = uniqueUrls.length;

  const results = new Map<string, UrlValidationResult>();
  const missing: string[] = [];
  for (const url of uniqueUrls) {
    const cached = cache.get(cacheKey(url));
    if (cached && cached.expiresAt > Date.now()) {
      results.set(url, cached);
      summary.urls_cached += 1;
    } else {
      missing.push(url);
    }
  }

  const disabled = process.env.WINNING_IMAGE_VALIDATION === "0";
  let toValidate: string[] = [];
  if (!disabled && mode === "refresh") toValidate = missing;
  if (!disabled && mode === "bounded") {
    toValidate = missing.slice(0, Math.max(0, options.maxUrls ?? 64));
  }

  if (toValidate.length) {
    const startedAt = Date.now();
    const budgetMs = options.budgetMs ?? (mode === "bounded" ? 2_500 : Number.POSITIVE_INFINITY);
    let cursor = 0;
    const concurrency = Math.min(12, Math.max(1, options.concurrency || 8));
    async function worker() {
      while (cursor < toValidate.length) {
        if (Date.now() - startedAt > budgetMs) return;
        const url = toValidate[cursor++];
        const outcome = await validateUrl(url, {
          ...options,
          strictTransient: mode === "refresh",
        });
        results.set(url, outcome.result);
        if (outcome.cached) summary.urls_cached += 1;
        if (outcome.attempted) summary.urls_attempted += 1;
      }
    }
    await Promise.all(
      Array.from({ length: Math.min(concurrency, toValidate.length) }, () => worker())
    );
  }

  const stillUnknown = uniqueUrls.filter((url) => !results.has(url));
  if (
    !disabled &&
    stillUnknown.length &&
    mode !== "refresh" &&
    options.scheduleBackground !== false &&
    process.env.NODE_ENV !== "test"
  ) {
    const key =
      options.backgroundKey ||
      createHash("sha256").update(uniqueUrls.join("\n")).digest("hex");
    if (!background.has(key)) {
      const { validateItem: _validateItem, ...backgroundOptions } = options;
      const promise = applyWinningImageValidation(output, {
        ...backgroundOptions,
        mode: "refresh",
        scheduleBackground: false,
      })
        .then(({ summary: backgroundSummary }) => backgroundSummary)
        .catch(() => emptySummary("refresh"))
        .finally(() => {
          if (background.get(key) === promise) background.delete(key);
        });
      background.set(key, promise);
    }
    summary.background_scheduled = true;
  }

  for (const [index, item] of output.entries()) {
    if (options.validateItem && !options.validateItem(item, index)) {
      if (item.image_validation_status === "valid") summary.products_valid += 1;
      else if (item.image_validation_status === "dead") summary.products_dead += 1;
      else if (item.image_validation_status === "no_candidate") summary.products_no_candidate += 1;
      else summary.products_unknown += 1;
      continue;
    }
    const candidates = candidatesByItem[index];
    if (!candidates.length) {
      item.image_validation_status = "no_candidate";
      item.image_validation_reason = "no_usable_image_candidate";
      item.image_validation_checked_at = null;
      summary.products_no_candidate += 1;
      summary.reasons.no_usable_image_candidate =
        (summary.reasons.no_usable_image_candidate || 0) + 1;
      continue;
    }

    const valid: string[] = [];
    const unknown: string[] = [];
    const deadReasons: string[] = [];
    const unknownReasons: string[] = [];
    let checkedAt = 0;
    for (const url of candidates) {
      const validation = results.get(url);
      if (!validation) {
        unknown.push(url);
        continue;
      }
      checkedAt = Math.max(checkedAt, validation.checkedAt);
      if (validation.status === "valid") valid.push(url);
      else if (validation.status === "dead") deadReasons.push(validation.reason);
      else {
        unknown.push(url);
        unknownReasons.push(validation.reason);
      }
    }

    if (valid.length) {
      item.thumbnail_candidates = [...valid, ...unknown];
      item.thumbnail = valid[0];
      if (item.thumbnail_r2 && !valid.includes(item.thumbnail_r2)) item.thumbnail_r2 = valid[0];
      item.image_validation_status = "valid";
      item.image_validation_reason = null;
      summary.products_valid += 1;
    } else if (unknown.length) {
      item.thumbnail_candidates = unknown;
      item.thumbnail = unknown[0];
      if (item.thumbnail_r2 && !unknown.includes(item.thumbnail_r2)) item.thumbnail_r2 = unknown[0];
      item.image_validation_status = "unknown";
      item.image_validation_reason = unknownReasons[0] || "validation_pending";
      summary.products_unknown += 1;
      const reason = item.image_validation_reason;
      summary.reasons[reason] = (summary.reasons[reason] || 0) + 1;
    } else {
      item.thumbnail_candidates = [];
      item.thumbnail = null;
      item.thumbnail_r2 = null;
      item.image_validation_status = "dead";
      item.image_validation_reason = deadReasons[0] || "all_candidates_dead";
      summary.products_dead += 1;
      for (const reason of deadReasons) {
        summary.reasons[reason] = (summary.reasons[reason] || 0) + 1;
      }
    }
    item.image_validation_checked_at = checkedAt ? new Date(checkedAt).toISOString() : null;
  }

  for (const url of uniqueUrls) {
    const validation = results.get(url);
    if (!validation) summary.urls_unknown += 1;
    else if (validation.status === "valid") summary.urls_valid += 1;
    else if (validation.status === "dead") summary.urls_dead += 1;
    else summary.urls_unknown += 1;
  }

  return { items: output, summary };
}

export function clearWinningImageValidationCacheForTests(): void {
  cache.clear();
  inflight.clear();
  background.clear();
}

export function seedWinningImageValidationForTests(
  url: string,
  status: UrlValidationResult["status"],
  reason = status
): void {
  cache.set(cacheKey(url), result(status, reason));
}

export interface WinningImageValidationCacheEntry {
  url: string;
  url_hash: string;
  status: Exclude<WinningImageValidationStatus, "no_candidate">;
  reason: string;
  checked_at: string;
  expires_at: string;
}

export function primeWinningImageValidationCache(
  entries: WinningImageValidationCacheEntry[]
): number {
  let primed = 0;
  for (const entry of entries) {
    const expiresAt = new Date(entry.expires_at).getTime();
    if (!entry.url || !(expiresAt > Date.now())) continue;
    cache.set(cacheKey(entry.url), {
      status: entry.status,
      reason: entry.reason,
      checkedAt: new Date(entry.checked_at).getTime() || Date.now(),
      expiresAt,
    });
    primed += 1;
  }
  return primed;
}

export function exportWinningImageValidationCache(
  urls: string[]
): WinningImageValidationCacheEntry[] {
  const out: WinningImageValidationCacheEntry[] = [];
  for (const url of [...new Set(urls)]) {
    const entry = cache.get(cacheKey(url));
    if (!entry || entry.expiresAt <= Date.now()) continue;
    out.push({
      url,
      url_hash: cacheKey(url),
      status: entry.status,
      reason: entry.reason,
      checked_at: new Date(entry.checkedAt).toISOString(),
      expires_at: new Date(entry.expiresAt).toISOString(),
    });
  }
  return out;
}
