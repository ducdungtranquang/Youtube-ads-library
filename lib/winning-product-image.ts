/**
 * Winning Products thumbnails come from many third-party hosts in Google
 * Sheets. Keep URL handling deliberately conservative: preserve the signed
 * path/query exactly (including Pancake's `//` and `:` segments), only
 * rejecting values that cannot be an image or are known HTML pages.
 */
// Exact placeholder phrases only. A substring check for "n/a" wrongly
// rejected real URLs such as ".../mon-an/..." and ".../gen/assets/...".
const PLACEHOLDER_RE =
  /^(không lấy được|khong lay duoc|không rõ|khong ro|chưa rõ|chua ro|không có|khong co|n\/a|placeholder)(\b|\s|$)/i;

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

export function normalizeWinningImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let trimmed = decodeHtmlEntities(value).trim().replace(/^["']|["']$/g, "").trim();
  if (!trimmed || PLACEHOLDER_RE.test(trimmed)) return null;
  if (trimmed.startsWith("//")) trimmed = `https:${trimmed}`;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  // A Facebook Ads Library page is HTML, not a thumbnail. Six Main rows
  // currently put that page URL in the image column.
  if ((host === "facebook.com" || host.endsWith(".facebook.com")) && path.startsWith("/ads/library")) {
    return null;
  }
  if ((host === "facebook.com" || host.endsWith(".facebook.com")) && (path === "/" || path === "")) {
    return null;
  }
  // Known empty/non-image endpoints observed in the Sheet. Bing's
  // R.* ?pid=ImgRaw URLs return HTTP 200 with a zero-byte text/plain body,
  // which may not fire <img> error in every browser. Other Bing OIP/OIF
  // thumbnails are valid and must be preserved. Lookaside crawler media
  // returns an HTML interstitial, not image bytes.
  if (
    host === "th.bing.com" &&
    /^\/th\/id\/R\./i.test(url.pathname) &&
    (url.searchParams.get("pid") || "").toLowerCase() === "imgraw"
  ) {
    return null;
  }
  if (host === "lookaside.fbsbx.com" && path.startsWith("/lookaside/crawler/media")) {
    return null;
  }
  // Direct video files cannot be rendered by <img>; a poster candidate, when
  // present, is handled by the caller.
  if (/\.(mp4|mov|webm|m4v)$/i.test(path)) return null;

  // Return the original string instead of url.toString() so signed paths are
  // not rewritten. URL parsing above is validation only.
  return trimmed;
}

function addCandidate(out: string[], seen: Set<string>, value: string | null) {
  if (!value || seen.has(value)) return;
  seen.add(value);
  out.push(value);
}

/**
 * Build an ordered fallback chain. The original URL is always tried first;
 * variants are only fallbacks for mixed-content/http and hosts that reject a
 * duplicated slash. Signed query strings are never stripped.
 */
export function winningImageCandidates(
  ...values: Array<string | null | undefined>
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();

  for (const value of values) {
    const normalized = normalizeWinningImageUrl(value);
    if (!normalized) continue;
    addCandidate(out, seen, normalized);

    try {
      const url = new URL(normalized);
      if (url.protocol === "http:") {
        const upgraded = new URL(normalized);
        upgraded.protocol = "https:";
        // Insert https immediately after the original for this source. The
        // browser will usually block http on an https page, so onError moves
        // to this candidate; keeping original first preserves exact behavior
        // where it is allowed.
        const httpsValue = upgraded.toString();
        if (!seen.has(httpsValue)) {
          seen.add(httpsValue);
          out.splice(out.indexOf(normalized) + 1, 0, httpsValue);
        }
      }
      if (url.pathname.includes("//")) {
        const singleSlash = normalized.replace(
          `${url.protocol}//${url.host}${url.pathname}`,
          `${url.protocol}//${url.host}${url.pathname.replace(/\/{2,}/g, "/")}`
        );
        addCandidate(out, seen, normalizeWinningImageUrl(singleSlash));
      }
    } catch {
      // normalizeWinningImageUrl already validated it; variants are optional.
    }
  }
  return out;
}

export function firstWinningImageUrl(
  ...values: Array<string | null | undefined>
): string | null {
  return winningImageCandidates(...values)[0] || null;
}

/** Empty HTTP 200 responses can decode as a 0x0 image instead of erroring. */
export function hasUsableWinningImageDimensions(
  naturalWidth: number,
  naturalHeight: number
): boolean {
  return Number.isFinite(naturalWidth) && Number.isFinite(naturalHeight) &&
    naturalWidth > 0 && naturalHeight > 0;
}

export interface WinningImageFields {
  thumbnail?: string | null;
  thumbnail_r2?: string | null;
  thumbnail_candidates?: string[] | null;
  image_recovery_status?: string | null;
  image_recovery_reason?: string | null;
  image_validation_status?: string | null;
  image_validation_reason?: string | null;
  image_validation_checked_at?: string | null;
}

export interface WinningImageFilterSummary {
  hidden_no_image: number;
  total_before_image_filter: number;
  total_visible: number;
  reasons: Record<string, number>;
}

/** Normalized, renderable candidates only; known dead patterns are removed. */
export function usableWinningImageCandidates(
  item: WinningImageFields | null | undefined
): string[] {
  if (!item) return [];
  return winningImageCandidates(
    item.thumbnail,
    item.thumbnail_r2,
    ...(Array.isArray(item.thumbnail_candidates) ? item.thumbnail_candidates : [])
  );
}

export function hasUsableWinningImage(
  item: WinningImageFields | null | undefined
): boolean {
  return usableWinningImageCandidates(item).length > 0;
}

/**
 * Bryan's rule: a Winning Product without a usable image is not shown in
 * user lists at all. Call this after normalization and backend recovery so
 * pagination/stats/teaser counts only include visible products.
 */
export function filterWinningProductsWithImages<T extends WinningImageFields>(
  items: T[]
): { items: T[]; summary: WinningImageFilterSummary } {
  const visible: T[] = [];
  const reasons: Record<string, number> = {};
  for (const item of items) {
    if (hasUsableWinningImage(item)) {
      visible.push(item);
      continue;
    }
    const reason =
      item.image_validation_status === "dead"
        ? `image_validation_dead:${item.image_validation_reason || "all_candidates_dead"}`
        : item.image_recovery_status === "failed"
          ? `image_recovery_failed:${item.image_recovery_reason || "unknown"}`
          : "no_usable_image_candidate";
    reasons[reason] = (reasons[reason] || 0) + 1;
  }
  return {
    items: visible,
    summary: {
      hidden_no_image: items.length - visible.length,
      total_before_image_filter: items.length,
      total_visible: visible.length,
      reasons,
    },
  };
}
