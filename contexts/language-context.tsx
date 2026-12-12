"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  AppLocale,
  LOCALE_COOKIE,
  LOCALE_STORAGE_KEY,
  detectClientRegionLocale,
  normalizeLocale,
} from "@/lib/i18n/locale";
import { AppDictionary, dictionaries } from "@/lib/i18n/dictionaries";

interface LanguageContextValue {
  locale: AppLocale;
  setLocale: (next: AppLocale) => void;
  t: AppDictionary;
  isZh: boolean;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function readCookieLocale(): AppLocale | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${LOCALE_COOKIE}=`));
  if (!match) return null;
  return normalizeLocale(decodeURIComponent(match.split("=")[1] || ""));
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>("vi");

  useEffect(() => {
    // Priority: 1. Explicit user choice in localStorage -> 2. Cookie from middleware/previous toggle -> 3. Client region/language
    let resolved: AppLocale | null = null;
    try {
      resolved = normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
    } catch {
      // Ignore storage errors
    }

    if (!resolved) {
      resolved = readCookieLocale();
    }

    if (!resolved) {
      resolved = detectClientRegionLocale();
    }

    setLocaleState(resolved);
    if (typeof document !== "undefined") {
      document.documentElement.lang = resolved === "zh" ? "zh-CN" : "vi";
    }
  }, []);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
    if (typeof document !== "undefined") {
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
      document.documentElement.lang = next === "zh" ? "zh-CN" : "vi";
    }
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const value: LanguageContextValue = {
    locale,
    setLocale,
    t: dictionaries[locale],
    isZh: locale === "zh",
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}

