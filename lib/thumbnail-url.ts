/**
 * Thumbnail URL helpers for the Next.js image optimizer.
 *
 * Card thumbnails are rendered at roughly 320-480 CSS px, but the source
 * files (R2 posters, Facebook CDN, Sheet hosts) are often full-size
 * originals. Routing them through `/_next/image` lets Next resize +
 * transcode to AVIF/WebP (see `images` in next.config.mjs) instead of
 * shipping the original bytes to every visitor.
 *
 * Everything here is pure and dependency-free so client components and
 * tests can use it. The contract is deliberately conservative:
 * - Only absolute https URLs (and same-origin paths) are optimized,
 *   matching `images.remotePatterns` in next.config.mjs.
 * - Anything else (http, data:, blob:, video files, SVG, an already
 *   optimized URL) is returned unchanged, so callers can always fall
 *   back to the original URL when the optimizer cannot help or fails.
 */

/** Widths offered in card thumbnail srcsets. Must exist in next.config imageSizes. */
export const THUMBNAIL_WIDTHS = [320, 480] as const;

/** Default `sizes` for a card in the ads/winning grids. */
export const THUMBNAIL_SIZES =
  "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 480px";

export const THUMBNAIL_QUALITY = 75;

const NON_IMAGE_PATH_RE = /\.(?:mp4|webm|mov|m4v|svg)$/i;

/**
 * True when `src` can go through the Next image optimizer: an absolute
 * https URL or a same-origin path that is not already an optimizer URL
 * and does not point at a video/SVG file (the optimizer rejects those
 * with the current config, so trying would only add a failed request
 * before the original fallback).
 */
export function isOptimizableThumbnailUrl(
  src: string | null | undefined
): src is string {
  if (!src || typeof src !== "string") return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/_next/image")) return false;
  if (trimmed.startsWith("//")) return false;

  let pathname: string;
  if (trimmed.startsWith("/")) {
    pathname = trimmed.split(/[?#]/)[0];
  } else {
    let url: URL;
    try {
      url = new URL(trimmed);
    } catch {
      return false;
    }
    if (url.protocol !== "https:") return false;
    pathname = url.pathname;
  }
  return !NON_IMAGE_PATH_RE.test(pathname);
}

/**
 * `/_next/image` URL for `src` at `width`, or the original `src`
 * unchanged when it cannot be optimized (fallback-original contract).
 * `width` must be one of the configured imageSizes/deviceSizes or the
 * optimizer answers 400; callers should stick to THUMBNAIL_WIDTHS for
 * cards and a configured small size (64/96) for avatars.
 */
export function optimizedThumbnailUrl(
  src: string | null | undefined,
  width: number = 480,
  quality: number = THUMBNAIL_QUALITY
): string | null {
  if (!src) return null;
  if (!isOptimizableThumbnailUrl(src)) return src;
  const safeWidth = Math.max(16, Math.floor(width) || 480);
  const safeQuality = Math.min(100, Math.max(1, Math.floor(quality) || THUMBNAIL_QUALITY));
  return `/_next/image?url=${encodeURIComponent(src.trim())}&w=${safeWidth}&q=${safeQuality}`;
}

/**
 * Responsive srcset (320w/480w by default) for an optimizable URL, or
 * undefined when the original must be used as-is.
 */
export function thumbnailSrcSet(
  src: string | null | undefined,
  widths: readonly number[] = THUMBNAIL_WIDTHS
): string | undefined {
  if (!isOptimizableThumbnailUrl(src)) return undefined;
  const parts = widths
    .map((width) => `${optimizedThumbnailUrl(src, width)} ${width}w`)
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : undefined;
}

export interface ThumbnailAttempt {
  src: string;
  srcSet?: string;
}

/**
 * Ordered load attempts for one image: optimized (with srcset) first,
 * then the untouched original. Non-optimizable URLs yield just the
 * original, so a component can walk the list on error and only show
 * its placeholder after the original itself has failed.
 */
export function thumbnailAttempts(
  src: string | null | undefined,
  widths: readonly number[] = THUMBNAIL_WIDTHS
): ThumbnailAttempt[] {
  if (!src) return [];
  if (!isOptimizableThumbnailUrl(src)) return [{ src }];
  const largest = Math.max(...widths);
  return [
    { src: optimizedThumbnailUrl(src, largest) as string, srcSet: thumbnailSrcSet(src, widths) },
    { src },
  ];
}
