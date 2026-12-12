export type AppLocale = "vi" | "zh";

export const LOCALE_COOKIE = "app_locale";
export const LOCALE_STORAGE_KEY = "app_locale";

export const CHINESE_COUNTRY_CODES = new Set(["CN", "TW", "HK", "MO"]);

export const CHINESE_TIMEZONES = new Set([
  "Asia/Shanghai",
  "Asia/Chongqing",
  "Asia/Harbin",
  "Asia/Urumqi",
  "Asia/Kashgar",
  "Asia/Taipei",
  "Asia/Hong_Kong",
  "Asia/Macau",
]);

export function normalizeLocale(value?: string | null): AppLocale | null {
  if (!value) return null;
  const lower = value.trim().toLowerCase();
  if (lower === "zh" || lower.startsWith("zh-")) return "zh";
  if (lower === "vi" || lower.startsWith("vi-")) return "vi";
  return null;
}

export function detectLocaleFromRequestHeaders(
  headers: Headers,
  cookieLocale?: string | null
): AppLocale {
  const explicit = normalizeLocale(cookieLocale);
  if (explicit) return explicit;

  const country = (
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-country-code") ||
    ""
  )
    .trim()
    .toUpperCase();

  if (CHINESE_COUNTRY_CODES.has(country)) {
    return "zh";
  }

  const acceptLang = headers.get("accept-language") || "";
  const primaryLang = acceptLang.split(",")[0]?.trim().toLowerCase() || "";
  if (primaryLang === "zh" || primaryLang.startsWith("zh-")) {
    return "zh";
  }

  return "vi";
}

export function detectClientRegionLocale(): AppLocale {
  if (typeof window === "undefined") return "vi";

  try {
    const languages = Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

    const primary = (languages[0] || "").toLowerCase();
    if (primary === "zh" || primary.startsWith("zh-")) {
      return "zh";
    }

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && CHINESE_TIMEZONES.has(tz)) {
      return "zh";
    }
  } catch {
    // Fallback to Vietnamese if browser APIs are unavailable
  }

  return "vi";
}

