import { createHash, timingSafeEqual } from "crypto";
import type { ChinaWinningProduct, WinningProduct } from "../types/winning-product";

export const WINNING_TEASER_LIMIT = 12;

export type WinningAccessPlan = "free" | "unlimited" | "ultra";

export function normalizeWinningAccessPlan(raw: unknown): WinningAccessPlan {
  const value = String(raw || "").trim().toLowerCase();
  if (value === "ultra") return "ultra";
  if (["unlimited", "business", "company", "personal"].includes(value)) return "unlimited";
  return "free";
}

export function isPaidWinningPlan(plan: WinningAccessPlan): boolean {
  return plan === "unlimited" || plan === "ultra";
}

const PLACEHOLDER_PATTERNS = [
  "không có landing",
  "khong co landing",
  "không lấy được",
  "khong lay duoc",
  "không rõ",
  "khong ro",
  "chưa rõ",
  "chua ro",
  "không có",
  "khong co",
  "n/a",
  "liên hệ",
  "lien he",
  "placeholder",
];

export function isPlaceholderText(value: unknown): boolean {
  if (typeof value !== "string") return value == null;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return true;
  // A URL is data, not a placeholder phrase. Substring matching "n/a" used
  // to reject real image URLs containing ".../mon-an/..." or
  // ".../gen/assets/...".
  if (/^https?:\/\//i.test(normalized)) return false;
  return PLACEHOLDER_PATTERNS.some(
    (pattern) =>
      normalized === pattern ||
      normalized.startsWith(pattern + " ") ||
      normalized.startsWith(pattern + "(")
  );
}

export function placeholderToNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return isPlaceholderText(trimmed) ? null : trimmed;
}

/** Only http(s) URLs may be rendered as href/src. Bare facebook.com is a placeholder, not a landing page. */
export function safeHttpUrl(
  value: unknown,
  options?: { rejectFacebookRoot?: boolean }
): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || isPlaceholderText(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (
      options?.rejectFacebookRoot &&
      /(^|\.)facebook\.com$/i.test(url.hostname) &&
      (url.pathname === "/" || url.pathname === "")
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export type SoldInVnStatus = {
  sold_in_vn: boolean | null;
  sold_in_vn_label: "Có" | "Có (ít)" | "Không" | "Chưa rõ";
  sold_in_vn_level: "normal" | "low" | "none" | "unknown";
};

export function parseSoldInVn(raw: unknown): SoldInVnStatus {
  const value = String(raw || "")
    .trim()
    .toLowerCase()
    .normalize("NFC");
  const folded = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  if (
    folded.includes("co (it)") ||
    folded.includes("co it") ||
    folded.includes("it)") ||
    folded === "low" ||
    folded.includes("few")
  ) {
    return { sold_in_vn: true, sold_in_vn_label: "Có (ít)", sold_in_vn_level: "low" };
  }
  if (["có", "co", "yes", "true", "1"].includes(value) || ["co", "yes", "true", "1"].includes(folded)) {
    return { sold_in_vn: true, sold_in_vn_label: "Có", sold_in_vn_level: "normal" };
  }
  if (["không", "khong", "no", "false", "0"].includes(value) || ["khong", "no", "false", "0"].includes(folded)) {
    return { sold_in_vn: false, sold_in_vn_label: "Không", sold_in_vn_level: "none" };
  }
  return { sold_in_vn: null, sold_in_vn_label: "Chưa rõ", sold_in_vn_level: "unknown" };
}

/**
 * Free teaser keeps only the fields already visible on the single free card.
 * Paid-only links/reasoning are removed server-side, not merely hidden in UI.
 */
export function redactWinningProductForTeaser<T extends Partial<WinningProduct>>(product: T): T {
  return {
    ...product,
    library_url: null,
    landing_url: null,
    ads_spy_url: null,
    win_reason: null,
    domain: null,
    product_key: undefined,
  };
}

export function redactChinaProductForTeaser<T extends Partial<ChinaWinningProduct>>(product: T): T {
  return {
    ...product,
    source_1688: null,
  };
}

export function sanitizeWinningFavoriteData<T extends Record<string, any>>(
  itemData: T,
  paid: boolean
): T {
  if (paid || !itemData || typeof itemData !== "object") return itemData;
  if (itemData.product_kind === "china") {
    return redactChinaProductForTeaser(itemData as Partial<ChinaWinningProduct>) as T;
  }
  return redactWinningProductForTeaser(itemData as Partial<WinningProduct>) as T;
}

export const WINNING_PRIVATE_CACHE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  Vary: "Authorization, Cookie",
} as const;

export function timingSafeTokenEqual(provided: string | null | undefined, expected: string | null | undefined): boolean {
  if (!provided || !expected) return false;
  const providedHash = createHash("sha256").update(provided).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedHash, expectedHash);
}

export class FixedWindowRateLimiter {
  private buckets = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number
  ) {}

  check(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }
    if (bucket.count >= this.limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      };
    }
    bucket.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }
}
