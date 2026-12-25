"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  Lock,
  Plus,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/contexts/language-context";
import {
  foldDiacritics,
  formatScanDateTime,
  getScanCountryMeta,
  getScanStaleness,
  getScanIndustryLabel,
  hasAlphaNumericToken,
  isValidDomain,
  normalizeDomainInput,
} from "@/lib/scan/labels";
import type {
  Criteria,
  KeywordMode,
  Limits,
  MediaType,
  Meta,
  ScanCountry,
  ScanDestination,
  ScanSet,
  ScanSortBy,
  ScanSortOrder,
  ScanStatus,
  SignalFlag,
  SpendTier,
} from "@/lib/scan/types";

const MAX_SOURCE_ITEMS = 20;

const DEFAULT_SPEND_TIERS: SpendTier[] = ["LOW", "MEDIUM", "HIGH", "VERY HIGH"];
const DEFAULT_MEDIA_TYPES: MediaType[] = ["all", "image", "video"];
const DEFAULT_SIGNALS: SignalFlag[] = ["new_ads", "weekly_winner", "ready_to_scale"];
const DEFAULT_SORT_BY: ScanSortBy[] = [
  "duplicates",
  "estimated_spend_usd",
  "estimated_reach",
  "score",
  "trending_score",
  "scaling_score",
  "last_seen",
  "start_date",
  "duration_days",
];
const DEFAULT_SORT_ORDERS: ScanSortOrder[] = ["desc", "asc"];

interface ScanSetFormProps {
  mode: "create" | "edit";
  initialSet?: ScanSet | null;
  meta: Meta;
  limits: Limits;
  telegramConnected: boolean;
  saving: boolean;
  serverError: { code?: string; message: string; details?: Record<string, unknown> } | null;
  onCancel: () => void;
  onSubmit: (payload: {
    name: string;
    criteria?: Criteria;
    telegram_enabled?: boolean;
    is_active?: boolean;
  }) => Promise<void>;
}

function getSuggestedDays(countries: ScanCountry[]): { min: number; max: number } {
  if (countries.length === 1 && countries[0] === "VN") {
    return { min: 3, max: 15 };
  }
  return { min: 3, max: 21 };
}

function createDefaultCriteria(): Criteria {
  return {
    keywords: [],
    exclude_keywords: [],
    keyword_mode: "any",
    countries: ["VN"],
    industries: [],
    // Loosened default (2026-12-24): >=1 keeps recall; VN / 3-15 days /
    // status active (seen within 7 days) / physical_only stay as before.
    min_duplicate: 1,
    run_days_min: 3,
    run_days_max: 15,
    status: "active",
    destination: "all",
    min_spend_usd: null,
    min_reach: null,
    min_scaling: null,
    physical_only: true,
  };
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return Number.NaN;
  return num;
}

function numOrNull(val: number | null | undefined): number | null {
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

function arrOrEmpty<T>(val: T[] | undefined): T[] {
  return Array.isArray(val) ? val : [];
}

function hasNonNeutralAdvanced(c: Criteria): boolean {
  return Boolean(
    numOrNull(c.min_spend_usd) !== null ||
      numOrNull(c.min_reach) !== null ||
      numOrNull(c.min_scaling) !== null ||
      numOrNull(c.max_duplicate) !== null ||
      numOrNull(c.last_seen_days_min) !== null ||
      numOrNull(c.last_seen_days_max) !== null ||
      numOrNull(c.age_days_min) !== null ||
      numOrNull(c.age_days_max) !== null ||
      numOrNull(c.max_spend_usd) !== null ||
      numOrNull(c.max_reach) !== null ||
      arrOrEmpty(c.spend_tiers).length > 0 ||
      numOrNull(c.min_score) !== null ||
      numOrNull(c.max_score) !== null ||
      numOrNull(c.min_trending) !== null ||
      numOrNull(c.max_trending) !== null ||
      numOrNull(c.max_scaling) !== null ||
      (c.media_type && c.media_type !== "all") ||
      c.real_thumbnail_only === true ||
      c.product_only === true ||
      arrOrEmpty(c.signals).length > 0 ||
      c.explicit_country_only === true ||
      arrOrEmpty(c.exclude_industries).length > 0 ||
      arrOrEmpty(c.page_names).length > 0 ||
      arrOrEmpty(c.exclude_page_names).length > 0 ||
      arrOrEmpty(c.domains).length > 0 ||
      arrOrEmpty(c.exclude_domains).length > 0 ||
      numOrNull(c.page_ads_count_min) !== null ||
      numOrNull(c.page_ads_count_max) !== null ||
      numOrNull(c.domain_ads_count_min) !== null ||
      numOrNull(c.domain_ads_count_max) !== null ||
      (c.sort_by && c.sort_by !== "duplicates") ||
      (c.sort_order && c.sort_order !== "desc")
  );
}

function normalizeCriteriaForCompare(c: Criteria): string {
  const normalized: Record<string, unknown> = {
    keywords: c.keywords.map((k) => foldDiacritics(k)),
    exclude_keywords: c.exclude_keywords.map((k) => foldDiacritics(k)),
    keyword_mode: c.keyword_mode,
    countries: [...c.countries].sort(),
    industries: [...c.industries].sort(),
    min_duplicate: c.min_duplicate,
    run_days_min: c.run_days_min,
    run_days_max: c.run_days_max,
    status: c.status,
    destination: c.destination,
    min_spend_usd: c.min_spend_usd,
    min_reach: c.min_reach,
    min_scaling: c.min_scaling,
    physical_only: c.physical_only,
  };

  // Only include non-neutral delta fields so old sets never compare as changed
  const addNum = (key: string, val: number | null | undefined) => {
    const n = numOrNull(val);
    if (n !== null) normalized[key] = n;
  };
  const addArr = (key: string, val: string[] | undefined) => {
    const arr = arrOrEmpty(val);
    if (arr.length > 0) normalized[key] = [...arr].sort();
  };

  addNum("max_duplicate", c.max_duplicate);
  addNum("last_seen_days_min", c.last_seen_days_min);
  addNum("last_seen_days_max", c.last_seen_days_max);
  addNum("age_days_min", c.age_days_min);
  addNum("age_days_max", c.age_days_max);
  addNum("max_spend_usd", c.max_spend_usd);
  addNum("max_reach", c.max_reach);
  addArr("spend_tiers", c.spend_tiers);
  addNum("min_score", c.min_score);
  addNum("max_score", c.max_score);
  addNum("min_trending", c.min_trending);
  addNum("max_trending", c.max_trending);
  addNum("max_scaling", c.max_scaling);
  if (c.media_type && c.media_type !== "all") normalized.media_type = c.media_type;
  if (c.real_thumbnail_only === true) normalized.real_thumbnail_only = true;
  if (c.product_only === true) normalized.product_only = true;
  const sigs = arrOrEmpty(c.signals);
  if (sigs.length > 0) {
    normalized.signals = [...sigs].sort();
    if (c.signals_mode && c.signals_mode !== "any") {
      normalized.signals_mode = c.signals_mode;
    }
  }
  if (c.explicit_country_only === true) normalized.explicit_country_only = true;
  addArr("exclude_industries", c.exclude_industries);
  addArr("page_names", c.page_names);
  addArr("exclude_page_names", c.exclude_page_names);
  addArr("domains", c.domains);
  addArr("exclude_domains", c.exclude_domains);
  addNum("page_ads_count_min", c.page_ads_count_min);
  addNum("page_ads_count_max", c.page_ads_count_max);
  addNum("domain_ads_count_min", c.domain_ads_count_min);
  addNum("domain_ads_count_max", c.domain_ads_count_max);
  if (c.sort_by && c.sort_by !== "duplicates") normalized.sort_by = c.sort_by;
  if (c.sort_order && c.sort_order !== "desc") normalized.sort_order = c.sort_order;

  return JSON.stringify(normalized);
}

function toInputStr(val: number | null | undefined): string {
  return typeof val === "number" && Number.isFinite(val) ? String(val) : "";
}

export function ScanSetForm({
  mode,
  initialSet,
  meta,
  limits,
  telegramConnected,
  saving,
  serverError,
  onCancel,
  onSubmit,
}: ScanSetFormProps) {
  const { t, isZh } = useLanguage();
  const baseCriteria = initialSet?.criteria ?? createDefaultCriteria();

  const [name, setName] = useState(initialSet?.name ?? "");
  const [keywords, setKeywords] = useState<string[]>([...baseCriteria.keywords]);
  const [keywordInput, setKeywordInput] = useState("");
  const [excludeKeywords, setExcludeKeywords] = useState<string[]>([
    ...baseCriteria.exclude_keywords,
  ]);
  const [excludeInput, setExcludeInput] = useState("");
  const [keywordMode, setKeywordMode] = useState<KeywordMode>(baseCriteria.keyword_mode);
  const [countries, setCountries] = useState<ScanCountry[]>([...baseCriteria.countries]);
  const [industries, setIndustries] = useState<string[]>([...baseCriteria.industries]);
  const [minDuplicate, setMinDuplicate] = useState(String(baseCriteria.min_duplicate));
  const [daysMin, setDaysMin] = useState(
    baseCriteria.run_days_min !== null ? String(baseCriteria.run_days_min) : ""
  );
  const [daysMax, setDaysMax] = useState(
    baseCriteria.run_days_max !== null ? String(baseCriteria.run_days_max) : ""
  );
  const [userEditedDays, setUserEditedDays] = useState(mode === "edit");
  const [status, setStatus] = useState<ScanStatus>(baseCriteria.status);
  const [destination, setDestination] = useState<ScanDestination>(baseCriteria.destination);
  const [minSpendUsd, setMinSpendUsd] = useState(toInputStr(baseCriteria.min_spend_usd));
  const [maxSpendUsd, setMaxSpendUsd] = useState(toInputStr(baseCriteria.max_spend_usd));
  const [minReach, setMinReach] = useState(toInputStr(baseCriteria.min_reach));
  const [maxReach, setMaxReach] = useState(toInputStr(baseCriteria.max_reach));
  const [minScaling, setMinScaling] = useState(toInputStr(baseCriteria.min_scaling));
  const [maxScaling, setMaxScaling] = useState(toInputStr(baseCriteria.max_scaling));
  const [maxDuplicate, setMaxDuplicate] = useState(toInputStr(baseCriteria.max_duplicate));
  const [lastSeenDaysMin, setLastSeenDaysMin] = useState(
    toInputStr(baseCriteria.last_seen_days_min)
  );
  const [lastSeenDaysMax, setLastSeenDaysMax] = useState(
    toInputStr(baseCriteria.last_seen_days_max)
  );
  const [ageDaysMin, setAgeDaysMin] = useState(toInputStr(baseCriteria.age_days_min));
  const [ageDaysMax, setAgeDaysMax] = useState(toInputStr(baseCriteria.age_days_max));
  const [spendTiers, setSpendTiers] = useState<SpendTier[]>([
    ...arrOrEmpty(baseCriteria.spend_tiers),
  ]);
  const [minScore, setMinScore] = useState(toInputStr(baseCriteria.min_score));
  const [maxScore, setMaxScore] = useState(toInputStr(baseCriteria.max_score));
  const [minTrending, setMinTrending] = useState(toInputStr(baseCriteria.min_trending));
  const [maxTrending, setMaxTrending] = useState(toInputStr(baseCriteria.max_trending));
  const [mediaType, setMediaType] = useState<MediaType>(baseCriteria.media_type ?? "all");
  const [realThumbnailOnly, setRealThumbnailOnly] = useState(
    Boolean(baseCriteria.real_thumbnail_only)
  );
  const [productOnly, setProductOnly] = useState(Boolean(baseCriteria.product_only));
  const [signals, setSignals] = useState<SignalFlag[]>([...arrOrEmpty(baseCriteria.signals)]);
  const [signalsMode, setSignalsMode] = useState<"any" | "all">(
    baseCriteria.signals_mode ?? "any"
  );
  const [explicitCountryOnly, setExplicitCountryOnly] = useState(
    Boolean(baseCriteria.explicit_country_only)
  );
  const [excludeIndustries, setExcludeIndustries] = useState<string[]>([
    ...arrOrEmpty(baseCriteria.exclude_industries),
  ]);
  const [pageNames, setPageNames] = useState<string[]>([...arrOrEmpty(baseCriteria.page_names)]);
  const [pageNameInput, setPageNameInput] = useState("");
  const [excludePageNames, setExcludePageNames] = useState<string[]>([
    ...arrOrEmpty(baseCriteria.exclude_page_names),
  ]);
  const [excludePageNameInput, setExcludePageNameInput] = useState("");
  const [domains, setDomains] = useState<string[]>([...arrOrEmpty(baseCriteria.domains)]);
  const [domainInput, setDomainInput] = useState("");
  const [excludeDomains, setExcludeDomains] = useState<string[]>([
    ...arrOrEmpty(baseCriteria.exclude_domains),
  ]);
  const [excludeDomainInput, setExcludeDomainInput] = useState("");
  const [pageAdsCountMin, setPageAdsCountMin] = useState(
    toInputStr(baseCriteria.page_ads_count_min)
  );
  const [pageAdsCountMax, setPageAdsCountMax] = useState(
    toInputStr(baseCriteria.page_ads_count_max)
  );
  const [domainAdsCountMin, setDomainAdsCountMin] = useState(
    toInputStr(baseCriteria.domain_ads_count_min)
  );
  const [domainAdsCountMax, setDomainAdsCountMax] = useState(
    toInputStr(baseCriteria.domain_ads_count_max)
  );
  const [sortBy, setSortBy] = useState<ScanSortBy>(baseCriteria.sort_by ?? "duplicates");
  const [sortOrder, setSortOrder] = useState<ScanSortOrder>(baseCriteria.sort_order ?? "desc");
  const [physicalOnly, setPhysicalOnly] = useState(baseCriteria.physical_only);
  const [isActive, setIsActive] = useState(initialSet?.is_active ?? true);
  const [telegramEnabled, setTelegramEnabled] = useState(
    initialSet?.telegram_enabled ?? false
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  const spendTierOptions = useMemo<SpendTier[]>(() => {
    const raw = meta.enums.spend_tiers;
    return raw && raw.length > 0 ? (raw as SpendTier[]) : DEFAULT_SPEND_TIERS;
  }, [meta.enums.spend_tiers]);

  const mediaTypeOptions = useMemo<MediaType[]>(() => {
    const raw = meta.enums.media_types;
    return raw && raw.length > 0 ? (raw as MediaType[]) : DEFAULT_MEDIA_TYPES;
  }, [meta.enums.media_types]);

  const signalOptions = useMemo<SignalFlag[]>(() => {
    const raw = meta.enums.signals;
    return raw && raw.length > 0 ? (raw as SignalFlag[]) : DEFAULT_SIGNALS;
  }, [meta.enums.signals]);

  const sortByOptions = useMemo<ScanSortBy[]>(() => {
    const raw = meta.enums.sort_by;
    return raw && raw.length > 0 ? (raw as ScanSortBy[]) : DEFAULT_SORT_BY;
  }, [meta.enums.sort_by]);

  const sortOrderOptions = useMemo<ScanSortOrder[]>(() => {
    const raw = meta.enums.sort_orders;
    return raw && raw.length > 0 ? (raw as ScanSortOrder[]) : DEFAULT_SORT_ORDERS;
  }, [meta.enums.sort_orders]);

  const serverFieldErrors = useMemo(() => {
    const rawFields = serverError?.details?.fields;
    if (typeof rawFields === "object" && rawFields !== null && !Array.isArray(rawFields)) {
      const mapped: Record<string, string> = {};
      for (const [key, val] of Object.entries(rawFields as Record<string, unknown>)) {
        if (typeof val === "string") {
          mapped[key] = val;
        } else if (Array.isArray(val) && typeof val[0] === "string") {
          mapped[key] = val[0];
        }
      }
      return mapped;
    }
    return {};
  }, [serverError?.details?.fields]);

  const getFieldError = (field: string): string | undefined =>
    localErrors[field] || serverFieldErrors[field];

  const isOverLimit =
    keywords.length > limits.keywords_per_set ||
    excludeKeywords.length > limits.exclude_keywords_per_set;

  const builtCriteria: Criteria = useMemo(() => {
    const parsedDup = Number.parseInt(minDuplicate, 10);
    const parsedMin = parseOptionalNumber(daysMin);
    const parsedMax = parseOptionalNumber(daysMax);
    const parsedSpend = parseOptionalNumber(minSpendUsd);
    const parsedReach = parseOptionalNumber(minReach);
    const parsedScaling = parseOptionalNumber(minScaling);

    const optNum = (raw: string): number | undefined => {
      const n = parseOptionalNumber(raw);
      return n !== null && Number.isFinite(n) ? n : undefined;
    };

    const next: Criteria = {
      keywords,
      exclude_keywords: excludeKeywords,
      keyword_mode: keywordMode,
      countries,
      industries,
      min_duplicate: Number.isFinite(parsedDup) ? parsedDup : 1,
      run_days_min: parsedMin !== null && Number.isFinite(parsedMin) ? parsedMin : null,
      run_days_max: parsedMax !== null && Number.isFinite(parsedMax) ? parsedMax : null,
      status,
      destination,
      min_spend_usd:
        parsedSpend !== null && Number.isFinite(parsedSpend) ? parsedSpend : null,
      min_reach:
        parsedReach !== null && Number.isFinite(parsedReach) ? parsedReach : null,
      min_scaling:
        parsedScaling !== null && Number.isFinite(parsedScaling) ? parsedScaling : null,
      physical_only: physicalOnly,
    };

    // Omit neutral new fields so old sets keep identical JSON/version
    const maxDupVal = optNum(maxDuplicate);
    if (maxDupVal !== undefined) next.max_duplicate = maxDupVal;
    const lsMinVal = optNum(lastSeenDaysMin);
    if (lsMinVal !== undefined) next.last_seen_days_min = lsMinVal;
    const lsMaxVal = optNum(lastSeenDaysMax);
    if (lsMaxVal !== undefined) next.last_seen_days_max = lsMaxVal;
    const ageMinVal = optNum(ageDaysMin);
    if (ageMinVal !== undefined) next.age_days_min = ageMinVal;
    const ageMaxVal = optNum(ageDaysMax);
    if (ageMaxVal !== undefined) next.age_days_max = ageMaxVal;
    const maxSpendVal = optNum(maxSpendUsd);
    if (maxSpendVal !== undefined) next.max_spend_usd = maxSpendVal;
    const maxReachVal = optNum(maxReach);
    if (maxReachVal !== undefined) next.max_reach = maxReachVal;
    if (spendTiers.length > 0) next.spend_tiers = spendTiers;
    const minScoreVal = optNum(minScore);
    if (minScoreVal !== undefined) next.min_score = minScoreVal;
    const maxScoreVal = optNum(maxScore);
    if (maxScoreVal !== undefined) next.max_score = maxScoreVal;
    const minTrendingVal = optNum(minTrending);
    if (minTrendingVal !== undefined) next.min_trending = minTrendingVal;
    const maxTrendingVal = optNum(maxTrending);
    if (maxTrendingVal !== undefined) next.max_trending = maxTrendingVal;
    const maxScalingVal = optNum(maxScaling);
    if (maxScalingVal !== undefined) next.max_scaling = maxScalingVal;
    if (mediaType !== "all") next.media_type = mediaType;
    if (realThumbnailOnly) next.real_thumbnail_only = true;
    if (productOnly) next.product_only = true;
    if (signals.length > 0) {
      next.signals = signals;
      if (signalsMode !== "any") next.signals_mode = signalsMode;
    }
    if (explicitCountryOnly) next.explicit_country_only = true;
    if (excludeIndustries.length > 0) next.exclude_industries = excludeIndustries;
    if (pageNames.length > 0) next.page_names = pageNames;
    if (excludePageNames.length > 0) next.exclude_page_names = excludePageNames;
    if (domains.length > 0) next.domains = domains;
    if (excludeDomains.length > 0) next.exclude_domains = excludeDomains;
    const pageCntMinVal = optNum(pageAdsCountMin);
    if (pageCntMinVal !== undefined) next.page_ads_count_min = pageCntMinVal;
    const pageCntMaxVal = optNum(pageAdsCountMax);
    if (pageCntMaxVal !== undefined) next.page_ads_count_max = pageCntMaxVal;
    const domCntMinVal = optNum(domainAdsCountMin);
    if (domCntMinVal !== undefined) next.domain_ads_count_min = domCntMinVal;
    const domCntMaxVal = optNum(domainAdsCountMax);
    if (domCntMaxVal !== undefined) next.domain_ads_count_max = domCntMaxVal;
    if (sortBy !== "duplicates") next.sort_by = sortBy;
    if (sortOrder !== "desc") next.sort_order = sortOrder;

    return next;
  }, [
    keywords,
    excludeKeywords,
    keywordMode,
    countries,
    industries,
    minDuplicate,
    daysMin,
    daysMax,
    status,
    destination,
    minSpendUsd,
    maxSpendUsd,
    minReach,
    maxReach,
    minScaling,
    maxScaling,
    maxDuplicate,
    lastSeenDaysMin,
    lastSeenDaysMax,
    ageDaysMin,
    ageDaysMax,
    spendTiers,
    minScore,
    maxScore,
    minTrending,
    maxTrending,
    mediaType,
    realThumbnailOnly,
    productOnly,
    signals,
    signalsMode,
    explicitCountryOnly,
    excludeIndustries,
    pageNames,
    excludePageNames,
    domains,
    excludeDomains,
    pageAdsCountMin,
    pageAdsCountMax,
    domainAdsCountMin,
    domainAdsCountMax,
    sortBy,
    sortOrder,
    physicalOnly,
  ]);

  const criteriaChanged = useMemo(() => {
    if (mode !== "edit" || !initialSet) return false;
    return (
      normalizeCriteriaForCompare(builtCriteria) !==
      normalizeCriteriaForCompare(initialSet.criteria)
    );
  }, [mode, initialSet, builtCriteria]);

  const suggestedDays = getSuggestedDays(countries);

  const toggleCountry = (code: ScanCountry) => {
    const next = countries.includes(code)
      ? countries.filter((c) => c !== code)
      : [...countries, code];
    setCountries(next);
    if (!userEditedDays) {
      const sug = getSuggestedDays(next);
      setDaysMin(String(sug.min));
      setDaysMax(String(sug.max));
    }
  };

  const clearCountries = () => {
    setCountries([]);
    if (!userEditedDays) {
      const sug = getSuggestedDays([]);
      setDaysMin(String(sug.min));
      setDaysMax(String(sug.max));
    }
  };

  const toggleIndustry = (value: string) => {
    setIndustries((prev) =>
      prev.includes(value) ? prev.filter((i) => i !== value) : [...prev, value]
    );
  };

  const toggleExcludeIndustry = (value: string) => {
    setExcludeIndustries((prev) =>
      prev.includes(value) ? prev.filter((i) => i !== value) : [...prev, value]
    );
  };

  const toggleSpendTier = (tier: SpendTier) => {
    setSpendTiers((prev) =>
      prev.includes(tier) ? prev.filter((x) => x !== tier) : [...prev, tier]
    );
  };

  const toggleSignal = (sig: SignalFlag) => {
    setSignals((prev) =>
      prev.includes(sig) ? prev.filter((x) => x !== sig) : [...prev, sig]
    );
  };

  const addSourceChip = (
    raw: string,
    target: "page_names" | "exclude_page_names" | "domains" | "exclude_domains"
  ) => {
    const isDomain = target === "domains" || target === "exclude_domains";
    const cleaned = isDomain ? normalizeDomainInput(raw) : raw.trim();
    if (!cleaned) return;

    const currentMap = {
      page_names: pageNames,
      exclude_page_names: excludePageNames,
      domains,
      exclude_domains: excludeDomains,
    };
    const current = currentMap[target];

    let errorMsg = "";
    if (isDomain && !isValidDomain(cleaned)) {
      errorMsg = isZh ? "域名格式无效。" : "Domain không hợp lệ (vd: shop.vn).";
    } else if (current.length >= MAX_SOURCE_ITEMS) {
      errorMsg = isZh
        ? `最多可添加 ${MAX_SOURCE_ITEMS} 项。`
        : `Tối đa ${MAX_SOURCE_ITEMS} mục.`;
    }

    if (errorMsg) {
      setLocalErrors((prev) => ({ ...prev, [target]: errorMsg }));
      return;
    }

    const exists = current.some((item) =>
      isDomain ? item.toLowerCase() === cleaned.toLowerCase() : item === cleaned
    );
    const next = exists ? current : [...current, cleaned];

    setLocalErrors((prev) => ({ ...prev, [target]: "" }));
    if (target === "page_names") {
      setPageNames(next);
      setPageNameInput("");
    } else if (target === "exclude_page_names") {
      setExcludePageNames(next);
      setExcludePageNameInput("");
    } else if (target === "domains") {
      setDomains(next);
      setDomainInput("");
    } else {
      setExcludeDomains(next);
      setExcludeDomainInput("");
    }
  };

  const hasActiveAdvanced = hasNonNeutralAdvanced(builtCriteria);

  const addChip = (
    raw: string,
    target: "keywords" | "exclude_keywords"
  ) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (parts.length === 0) return;

    const current = target === "keywords" ? keywords : excludeKeywords;
    const other = target === "keywords" ? excludeKeywords : keywords;
    const maxLen = target === "keywords" ? limits.keywords_per_set : limits.exclude_keywords_per_set;

    const next = [...current];
    let errorMsg = "";

    for (const part of parts) {
      if (part.length > 100) {
        errorMsg = isZh ? "单个短语最多 100 个字符。" : "Mỗi cụm tối đa 100 ký tự.";
        continue;
      }
      if (!hasAlphaNumericToken(part)) {
        errorMsg = isZh
          ? "短语必须至少包含一个字母或数字。"
          : "Cụm từ phải có ít nhất 1 chữ cái hoặc số.";
        continue;
      }
      const folded = foldDiacritics(part);
      if (next.some((existing) => foldDiacritics(existing) === folded)) {
        continue;
      }
      if (other.some((existing) => foldDiacritics(existing) === folded)) {
        errorMsg = isZh
          ? "关键词不能与排除词重复。"
          : "Từ khóa không được trùng với từ khóa loại trừ.";
        continue;
      }
      if (next.length >= maxLen) {
        errorMsg = isZh
          ? `已达到套餐上限（${maxLen} 个短语）。`
          : `Đã đạt trần gói hiện tại (${maxLen} cụm).`;
        break;
      }
      next.push(part);
    }

    if (target === "keywords") {
      setKeywords(next);
      setKeywordInput("");
      setLocalErrors((prev) => ({
        ...prev,
        ...(errorMsg ? { keywords: errorMsg } : { keywords: "" }),
      }));
    } else {
      setExcludeKeywords(next);
      setExcludeInput("");
      setLocalErrors((prev) => ({
        ...prev,
        ...(errorMsg ? { exclude_keywords: errorMsg } : { exclude_keywords: "" }),
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 120) {
      errs.name = isZh
        ? "方案名称需为 1–120 个字符。"
        : "Tên bộ quét cần từ 1–120 ký tự.";
    }

    const skipCriteriaOnEdit = mode === "edit" && !criteriaChanged;

    if (!skipCriteriaOnEdit) {
      if (keywords.length < 1) {
        errs.keywords = isZh
          ? "请至少添加一个关键词短语。"
          : "Vui lòng thêm ít nhất 1 cụm từ khóa.";
      } else if (keywords.length > limits.keywords_per_set) {
        errs.keywords = isZh
          ? `最多允许 ${limits.keywords_per_set} 个关键词。`
          : `Tối đa ${limits.keywords_per_set} cụm từ khóa theo gói hiện tại.`;
      }

      if (excludeKeywords.length > limits.exclude_keywords_per_set) {
        errs.exclude_keywords = isZh
          ? `最多允许 ${limits.exclude_keywords_per_set} 个排除词。`
          : `Tối đa ${limits.exclude_keywords_per_set} từ khóa loại trừ theo gói hiện tại.`;
      }

      const dup = Number(minDuplicate);
      if (!Number.isInteger(dup) || dup < 1 || dup > 1000) {
        errs.min_duplicate = isZh
          ? "最少重复数须为 1–1000 的整数。"
          : "Số bản tối thiểu phải là số nguyên 1–1000.";
      }

      const dMin = parseOptionalNumber(daysMin);
      const dMax = parseOptionalNumber(daysMax);
      if (
        (dMin !== null && (!Number.isInteger(dMin) || dMin < 1 || dMin > 365)) ||
        (dMax !== null && (!Number.isInteger(dMax) || dMax < 1 || dMax > 365))
      ) {
        errs.run_days = isZh
          ? "天数须为 1–365 的整数或留空。"
          : "Số ngày chạy phải là số nguyên 1–365 hoặc để trống.";
      } else if (dMin !== null && dMax !== null && dMin > dMax) {
        errs.run_days = isZh
          ? "起始天数不能大于结束天数。"
          : "Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.";
      }

      const sVal = parseOptionalNumber(minSpendUsd);
      const sMaxVal = parseOptionalNumber(maxSpendUsd);
      const rVal = parseOptionalNumber(minReach);
      const rMaxVal = parseOptionalNumber(maxReach);
      const scVal = parseOptionalNumber(minScaling);
      const scMaxVal = parseOptionalNumber(maxScaling);
      const checkRange = (
        fieldKey: string,
        minStr: string,
        maxStr: string,
        opts?: { int?: boolean; minBound?: number; maxBound?: number }
      ) => {
        const minV = parseOptionalNumber(minStr);
        const maxV = parseOptionalNumber(maxStr);
        const minBound = opts?.minBound ?? 0;
        const maxBound = opts?.maxBound;
        const invalidNum = (v: number | null) =>
          v !== null &&
          (!Number.isFinite(v) ||
            v < minBound ||
            (maxBound !== undefined && v > maxBound) ||
            (opts?.int === true && !Number.isInteger(v)));
        if (invalidNum(minV) || invalidNum(maxV)) {
          errs[fieldKey] =
            maxBound !== undefined
              ? isZh
                ? `须为 ${minBound}–${maxBound} 的${opts?.int ? "整数" : "数字"}。`
                : `Phải là số${opts?.int ? " nguyên" : ""} trong khoảng ${minBound}–${maxBound}.`
              : isZh
                ? `须 ≥ ${minBound}。`
                : `Phải ≥ ${minBound}.`;
        } else if (minV !== null && maxV !== null && minV > maxV) {
          errs[fieldKey] = isZh
            ? "最小值不能大于最大值。"
            : "Giá trị tối thiểu phải nhỏ hơn hoặc bằng tối đa.";
        }
      };

      if (sVal !== null && (!Number.isFinite(sVal) || sVal < 0)) {
        errs.min_spend_usd = isZh ? "须 ≥ 0。" : "Phải ≥ 0.";
      }
      if (sMaxVal !== null && (!Number.isFinite(sMaxVal) || sMaxVal < 0)) {
        errs.max_spend_usd = isZh ? "须 ≥ 0。" : "Phải ≥ 0.";
      } else if (sVal !== null && sMaxVal !== null && sVal > sMaxVal) {
        errs.spend_range = isZh ? "最小值不能大于最大值。" : "Spend min phải ≤ max.";
      }
      if (rVal !== null && (!Number.isFinite(rVal) || rVal < 0)) {
        errs.min_reach = isZh ? "须 ≥ 0。" : "Phải ≥ 0.";
      }
      if (rMaxVal !== null && (!Number.isFinite(rMaxVal) || rMaxVal < 0)) {
        errs.max_reach = isZh ? "须 ≥ 0。" : "Phải ≥ 0.";
      } else if (rVal !== null && rMaxVal !== null && rVal > rMaxVal) {
        errs.reach_range = isZh ? "最小值不能大于最大值。" : "Reach min phải ≤ max.";
      }
      if (scVal !== null && (!Number.isFinite(scVal) || scVal < 0)) {
        errs.min_scaling = isZh ? "须 ≥ 0。" : "Phải ≥ 0.";
      }
      if (scMaxVal !== null && (!Number.isFinite(scMaxVal) || scMaxVal < 0)) {
        errs.max_scaling = isZh ? "须 ≥ 0。" : "Phải ≥ 0.";
      } else if (scVal !== null && scMaxVal !== null && scVal > scMaxVal) {
        errs.scaling_range = isZh ? "最小值不能大于最大值。" : "Scaling min phải ≤ max.";
      }

      const maxDupV = parseOptionalNumber(maxDuplicate);
      if (maxDupV !== null && (!Number.isInteger(maxDupV) || maxDupV < 1 || maxDupV > 1000)) {
        errs.max_duplicate = isZh
          ? "最多重复数须为 1–1000 的整数。"
          : "Duplicates tối đa phải là số nguyên 1–1000.";
      } else if (Number.isInteger(dup) && maxDupV !== null && maxDupV < dup) {
        errs.max_duplicate = isZh
          ? "最多重复数不能小于最少重复数。"
          : "Duplicates tối đa phải ≥ tối thiểu.";
      }

      checkRange("last_seen_days", lastSeenDaysMin, lastSeenDaysMax, {
        int: true,
        minBound: 0,
        maxBound: 45,
      });
      checkRange("age_days", ageDaysMin, ageDaysMax, { int: true, minBound: 0 });
      checkRange("score_range", minScore, maxScore, { minBound: 0 });
      checkRange("trending_range", minTrending, maxTrending, { minBound: 0 });
      checkRange("page_ads_count", pageAdsCountMin, pageAdsCountMax, {
        int: true,
        minBound: 0,
      });
      checkRange("domain_ads_count", domainAdsCountMin, domainAdsCountMax, {
        int: true,
        minBound: 0,
      });

      if (pageNames.length > MAX_SOURCE_ITEMS) {
        errs.page_names = isZh
          ? `最多 ${MAX_SOURCE_ITEMS} 个主页。`
          : `Tối đa ${MAX_SOURCE_ITEMS} page.`;
      }
      if (excludePageNames.length > MAX_SOURCE_ITEMS) {
        errs.exclude_page_names = isZh
          ? `最多 ${MAX_SOURCE_ITEMS} 个主页。`
          : `Tối đa ${MAX_SOURCE_ITEMS} page.`;
      }
      if (domains.length > MAX_SOURCE_ITEMS) {
        errs.domains = isZh
          ? `最多 ${MAX_SOURCE_ITEMS} 个域名。`
          : `Tối đa ${MAX_SOURCE_ITEMS} domain.`;
      } else if (domains.some((d) => !isValidDomain(d))) {
        errs.domains = isZh ? "包含无效域名。" : "Có domain không hợp lệ.";
      }
      if (excludeDomains.length > MAX_SOURCE_ITEMS) {
        errs.exclude_domains = isZh
          ? `最多 ${MAX_SOURCE_ITEMS} 个域名。`
          : `Tối đa ${MAX_SOURCE_ITEMS} domain.`;
      } else if (excludeDomains.some((d) => !isValidDomain(d))) {
        errs.exclude_domains = isZh ? "包含无效域名。" : "Có domain không hợp lệ.";
      }
    }

    setLocalErrors(errs);
    if (Object.values(errs).some(Boolean)) return;

    const payload: {
      name: string;
      criteria?: Criteria;
      telegram_enabled?: boolean;
      is_active?: boolean;
    } = {
      name: trimmedName,
      ...(skipCriteriaOnEdit ? {} : { criteria: builtCriteria }),
    };

    if (limits.telegram_enabled) {
      payload.is_active = isActive;
      payload.telegram_enabled = telegramEnabled;
    }

    await onSubmit(payload);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-card text-card-foreground shadow-sm p-4 sm:p-6 space-y-5"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-foreground">
            {mode === "create" ? t.boQuet.form.createTitle : t.boQuet.form.editTitle}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t.boQuet.form.subtitle}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onCancel}
          className="h-8 w-8 rounded-lg cursor-pointer shrink-0"
          aria-label={t.boQuet.actions.cancel}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {isOverLimit && mode === "edit" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{t.boQuet.form.overLimitWarn}</span>
        </div>
      )}

      {serverError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive space-y-0.5">
          <p className="font-semibold">{serverError.message}</p>
          {serverError.code && (
            <p className="font-mono text-[11px] opacity-80">{serverError.code}</p>
          )}
        </div>
      )}

      {(() => {
        const staleness = getScanStaleness({
          dataAsOf: meta.data.data_as_of,
          lastSeenMax: meta.data.last_seen_max,
          analyzedAt: meta.data.analyzed_at,
          staleFlag: meta.data.stale,
        });
        if (!staleness.isStale) return null;
        return (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>{t.boQuet.quota.staleTitle}</strong>
              {staleness.dataAsOf
                ? ` (${t.boQuet.quota.dataAsOf}: ${formatScanDateTime(staleness.dataAsOf, isZh, t.boQuet.quota.unknownTime)})`
                : ""}
              {" — "}
              {t.boQuet.quota.staleDesc}
            </span>
          </div>
        );
      })()}

      {/* Name */}
      <div className="space-y-1.5">
        <Label htmlFor="scan-set-name" className="text-xs font-bold text-foreground">
          {t.boQuet.form.nameLabel}
        </Label>
        <Input
          id="scan-set-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          placeholder={t.boQuet.form.namePlaceholder}
          className="h-10 rounded-xl border-input bg-background"
        />
        {getFieldError("name") && (
          <p className="text-xs text-destructive">{getFieldError("name")}</p>
        )}
      </div>

      {/* Keywords Chips */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="scan-set-keywords" className="text-xs font-bold text-foreground">
            {t.boQuet.form.keywordsLabel}{" "}
            <span className="font-mono text-muted-foreground font-normal">
              ({keywords.length}/{limits.keywords_per_set})
            </span>
          </Label>
          <span className="text-[11px] text-muted-foreground">
            {t.boQuet.form.keywordsHint}
          </span>
        </div>
        {keywords.length > 0 && (
          <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200">
            {keywords.map((kw, idx) => (
              <span
                key={`${kw}-${idx}`}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-indigo-200 px-2.5 py-1 text-xs font-semibold text-indigo-900"
              >
                <span>{kw}</span>
                <button
                  type="button"
                  onClick={() => setKeywords((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-destructive cursor-pointer"
                  aria-label={`Remove ${kw}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Input
            id="scan-set-keywords"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addChip(keywordInput, "keywords");
              }
            }}
            placeholder={t.boQuet.form.keywordsPlaceholder}
            className="h-10 rounded-xl border-input bg-background text-sm"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => addChip(keywordInput, "keywords")}
            disabled={!keywordInput.trim()}
            className="h-10 px-3 rounded-xl border-border shrink-0 cursor-pointer"
            aria-label="Add keyword"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {getFieldError("keywords") && (
          <p className="text-xs text-destructive">{getFieldError("keywords")}</p>
        )}
      </div>

      {/* Exclude Keywords */}
      <div className="space-y-2">
        <Label htmlFor="scan-set-exclude" className="text-xs font-bold text-foreground">
          {t.boQuet.form.excludeLabel}{" "}
          <span className="font-mono text-muted-foreground font-normal">
            ({excludeKeywords.length}/{limits.exclude_keywords_per_set})
          </span>
        </Label>
        {excludeKeywords.length > 0 && (
          <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-muted/60 border border-border">
            {excludeKeywords.map((kw, idx) => (
              <span
                key={`${kw}-${idx}`}
                className="inline-flex items-center gap-1 rounded-lg bg-background border border-border px-2.5 py-1 text-xs font-medium text-foreground"
              >
                <span>{kw}</span>
                <button
                  type="button"
                  onClick={() =>
                    setExcludeKeywords((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="text-muted-foreground hover:text-destructive cursor-pointer"
                  aria-label={`Remove ${kw}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Input
            id="scan-set-exclude"
            value={excludeInput}
            onChange={(e) => setExcludeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addChip(excludeInput, "exclude_keywords");
              }
            }}
            placeholder={t.boQuet.form.excludePlaceholder}
            className="h-10 rounded-xl border-input bg-background text-sm"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => addChip(excludeInput, "exclude_keywords")}
            disabled={!excludeInput.trim()}
            className="h-10 px-3 rounded-xl border-border shrink-0 cursor-pointer"
            aria-label="Add exclude keyword"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {getFieldError("exclude_keywords") && (
          <p className="text-xs text-destructive">{getFieldError("exclude_keywords")}</p>
        )}
      </div>

      {/* Keyword Mode */}
      <div className="space-y-1.5">
        <Label className="text-xs font-bold text-foreground">{t.boQuet.form.modeLabel}</Label>
        <div className="flex flex-wrap gap-2">
          {(["any", "all"] as KeywordMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setKeywordMode(m)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                keywordMode === m
                  ? "bg-indigo-600 text-white border-indigo-600"
                  : "bg-background text-foreground border-border hover:bg-muted"
              }`}
            >
              {m === "any" ? t.boQuet.form.modeAny : t.boQuet.form.modeAll}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {t.boQuet.form.modeHelper}
        </p>
      </div>

      {/* Countries (multi-select) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs font-bold text-foreground">
            {t.boQuet.form.countriesLabel}
          </Label>
          {countries.length > 0 && (
            <button
              type="button"
              onClick={clearCountries}
              className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              {t.boQuet.form.clearSelection}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {meta.enums.countries.map((code) => {
            const c = code as ScanCountry;
            const info = getScanCountryMeta(code, isZh, t.boQuet.list.otherCountry);
            const active = countries.includes(c);
            return (
              <button
                key={code}
                type="button"
                onClick={() => toggleCountry(c)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {info.flag && <span>{info.flag}</span>}
                <span>{info.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Industries (multi-select, preserving API order) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs font-bold text-foreground">
            {t.boQuet.form.industriesLabel}
          </Label>
          {industries.length > 0 && (
            <button
              type="button"
              onClick={() => setIndustries([])}
              className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              {t.boQuet.form.clearSelection}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {meta.enums.industries.map((ind) => {
            const active = industries.includes(ind);
            return (
              <button
                key={ind}
                type="button"
                onClick={() => toggleIndustry(ind)}
                className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? "bg-indigo-600 text-white border-indigo-600 font-semibold"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {getScanIndustryLabel(ind, isZh)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Min Duplicate + Date Window */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="scan-min-dup" className="text-xs font-bold text-foreground">
            {t.boQuet.form.minDupLabel}
          </Label>
          <div className="flex items-center gap-2">
            <Input
              id="scan-min-dup"
              type="number"
              min={1}
              max={1000}
              value={minDuplicate}
              onChange={(e) => setMinDuplicate(e.target.value)}
              className="h-10 w-28 rounded-xl border-input bg-background font-mono"
            />
            <span className="text-xs text-muted-foreground">{t.boQuet.form.minDupUnit}</span>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t.boQuet.form.minDupHelper}
          </p>
          {getFieldError("min_duplicate") && (
            <p className="text-xs text-destructive">{getFieldError("min_duplicate")}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-xs font-bold text-foreground">{t.boQuet.form.daysLabel}</Label>
            <button
              type="button"
              onClick={() => {
                setDaysMin(String(suggestedDays.min));
                setDaysMax(String(suggestedDays.max));
              }}
              className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              {t.boQuet.form.applySuggested} {suggestedDays.min}–{suggestedDays.max}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              min={1}
              max={365}
              value={daysMin}
              onChange={(e) => {
                setUserEditedDays(true);
                setDaysMin(e.target.value);
              }}
              placeholder={t.boQuet.form.daysFrom}
              className="h-10 rounded-xl border-input bg-background font-mono text-sm"
            />
            <Input
              type="number"
              min={1}
              max={365}
              value={daysMax}
              onChange={(e) => {
                setUserEditedDays(true);
                setDaysMax(e.target.value);
              }}
              placeholder={t.boQuet.form.daysTo}
              className="h-10 rounded-xl border-input bg-background font-mono text-sm"
            />
          </div>
          {(getFieldError("run_days") || getFieldError("run_days_min") || getFieldError("run_days_max")) && (
            <p className="text-xs text-destructive">
              {getFieldError("run_days") || getFieldError("run_days_min") || getFieldError("run_days_max")}
            </p>
          )}
        </div>
      </div>

      {/* Status + Destination */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-foreground">{t.boQuet.form.statusLabel}</Label>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { value: "active", label: t.boQuet.form.statusActive },
                { value: "paused", label: t.boQuet.form.statusPaused },
                { value: "all", label: t.boQuet.form.statusAll },
              ] as Array<{ value: ScanStatus; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatus(opt.value)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  status === opt.value
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t.boQuet.form.statusHelper}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-foreground">{t.boQuet.form.destLabel}</Label>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { value: "messenger", label: t.boQuet.form.destMessenger },
                { value: "landing", label: t.boQuet.form.destLanding },
                { value: "unknown", label: t.boQuet.form.destUnknown },
                { value: "all", label: t.boQuet.form.destAll },
              ] as Array<{ value: ScanDestination; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDestination(opt.value)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  destination === opt.value
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-background text-foreground border-border hover:bg-muted"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">{t.boQuet.form.destNote}</p>
        </div>
      </div>

      {/* Collapsible Advanced Filters (default closed, neutral defaults) */}
      <div className="rounded-xl border border-border bg-muted/30">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold text-foreground cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <span>{t.boQuet.form.advancedToggle}</span>
            {hasActiveAdvanced && (
              <Badge
                variant="secondary"
                className="bg-indigo-100 text-indigo-800 border border-indigo-200 text-[10px] font-semibold px-1.5 py-0"
              >
                {isZh ? "已启用" : "Đang bật"}
              </Badge>
            )}
          </span>
          {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showAdvanced && (
          <div className="px-4 pb-4 space-y-5 border-t border-border pt-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
              <span>{t.boQuet.form.advancedCandidateWarn}</span>
            </div>

            {/* Group 1: Duplicates & Time */}
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t.boQuet.form.groupDupTime}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.maxDupLabel}
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    max={1000}
                    value={maxDuplicate}
                    onChange={(e) => setMaxDuplicate(e.target.value)}
                    placeholder="—"
                    className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                  />
                  {getFieldError("max_duplicate") && (
                    <p className="text-[11px] text-destructive">{getFieldError("max_duplicate")}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.lastSeenDaysLabel}
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      max={45}
                      value={lastSeenDaysMin}
                      onChange={(e) => setLastSeenDaysMin(e.target.value)}
                      placeholder={t.boQuet.form.fromPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      max={45}
                      value={lastSeenDaysMax}
                      onChange={(e) => setLastSeenDaysMax(e.target.value)}
                      placeholder={t.boQuet.form.toPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                  </div>
                  {(getFieldError("last_seen_days") ||
                    getFieldError("last_seen_days_min") ||
                    getFieldError("last_seen_days_max")) && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("last_seen_days") ||
                        getFieldError("last_seen_days_min") ||
                        getFieldError("last_seen_days_max")}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.ageDaysLabel}
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      value={ageDaysMin}
                      onChange={(e) => setAgeDaysMin(e.target.value)}
                      placeholder={t.boQuet.form.fromPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={ageDaysMax}
                      onChange={(e) => setAgeDaysMax(e.target.value)}
                      placeholder={t.boQuet.form.toPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                  </div>
                  {(getFieldError("age_days") ||
                    getFieldError("age_days_min") ||
                    getFieldError("age_days_max")) && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("age_days") ||
                        getFieldError("age_days_min") ||
                        getFieldError("age_days_max")}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Group 2: Estimated Performance */}
            <div className="space-y-3 pt-3 border-t border-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t.boQuet.form.groupPerformance}
                </p>
                <span className="text-[11px] text-muted-foreground">
                  {t.boQuet.form.toolEstimateNote}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.spendRangeLabel}
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      value={minSpendUsd}
                      onChange={(e) => setMinSpendUsd(e.target.value)}
                      placeholder={t.boQuet.form.fromPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={maxSpendUsd}
                      onChange={(e) => setMaxSpendUsd(e.target.value)}
                      placeholder={t.boQuet.form.toPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                  </div>
                  {(getFieldError("spend_range") ||
                    getFieldError("min_spend_usd") ||
                    getFieldError("max_spend_usd")) && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("spend_range") ||
                        getFieldError("min_spend_usd") ||
                        getFieldError("max_spend_usd")}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.reachRangeLabel}
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      value={minReach}
                      onChange={(e) => setMinReach(e.target.value)}
                      placeholder={t.boQuet.form.fromPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={maxReach}
                      onChange={(e) => setMaxReach(e.target.value)}
                      placeholder={t.boQuet.form.toPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                  </div>
                  {(getFieldError("reach_range") ||
                    getFieldError("min_reach") ||
                    getFieldError("max_reach")) && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("reach_range") ||
                        getFieldError("min_reach") ||
                        getFieldError("max_reach")}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] text-foreground">
                  {t.boQuet.form.spendTiersLabel}
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {spendTierOptions.map((tier) => {
                    const active = spendTiers.includes(tier);
                    return (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => toggleSpendTier(tier)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-background text-foreground border-border hover:bg-muted"
                        }`}
                      >
                        {tier}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.scoreRangeLabel}
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      value={minScore}
                      onChange={(e) => setMinScore(e.target.value)}
                      placeholder={t.boQuet.form.fromPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={maxScore}
                      onChange={(e) => setMaxScore(e.target.value)}
                      placeholder={t.boQuet.form.toPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                  </div>
                  {(getFieldError("score_range") ||
                    getFieldError("min_score") ||
                    getFieldError("max_score")) && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("score_range") ||
                        getFieldError("min_score") ||
                        getFieldError("max_score")}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.trendingRangeLabel}
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      value={minTrending}
                      onChange={(e) => setMinTrending(e.target.value)}
                      placeholder={t.boQuet.form.fromPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={maxTrending}
                      onChange={(e) => setMaxTrending(e.target.value)}
                      placeholder={t.boQuet.form.toPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                  </div>
                  {(getFieldError("trending_range") ||
                    getFieldError("min_trending") ||
                    getFieldError("max_trending")) && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("trending_range") ||
                        getFieldError("min_trending") ||
                        getFieldError("max_trending")}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.scalingRangeLabel}
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      value={minScaling}
                      onChange={(e) => setMinScaling(e.target.value)}
                      placeholder={t.boQuet.form.fromPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={maxScaling}
                      onChange={(e) => setMaxScaling(e.target.value)}
                      placeholder={t.boQuet.form.toPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                  </div>
                  {(getFieldError("scaling_range") ||
                    getFieldError("min_scaling") ||
                    getFieldError("max_scaling")) && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("scaling_range") ||
                        getFieldError("min_scaling") ||
                        getFieldError("max_scaling")}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Group 3: Creative & Signals */}
            <div className="space-y-3 pt-3 border-t border-border">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t.boQuet.form.groupCreativeSignals}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.mediaTypeLabel}
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {mediaTypeOptions.map((mt) => {
                      const label =
                        mt === "image"
                          ? t.boQuet.form.mediaImage
                          : mt === "video"
                            ? t.boQuet.form.mediaVideo
                            : t.boQuet.form.mediaAll;
                      return (
                        <button
                          key={mt}
                          type="button"
                          onClick={() => setMediaType(mt)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                            mediaType === mt
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-background text-foreground border-border hover:bg-muted"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
                    <Label htmlFor="scan-real-thumb" className="text-xs font-medium cursor-pointer">
                      {t.boQuet.form.realThumbnailOnlyLabel}
                    </Label>
                    <Switch
                      id="scan-real-thumb"
                      checked={realThumbnailOnly}
                      onCheckedChange={setRealThumbnailOnly}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
                    <Label htmlFor="scan-product-only" className="text-xs font-medium cursor-pointer">
                      {t.boQuet.form.productOnlyLabel}
                    </Label>
                    <Switch
                      id="scan-product-only"
                      checked={productOnly}
                      onCheckedChange={setProductOnly}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.signalsLabel}
                  </Label>
                  {signals.length > 0 && (
                    <div className="flex items-center gap-1">
                      {(["any", "all"] as const).map((modeVal) => (
                        <button
                          key={modeVal}
                          type="button"
                          onClick={() => setSignalsMode(modeVal)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border cursor-pointer ${
                            signalsMode === modeVal
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-background text-muted-foreground border-border"
                          }`}
                        >
                          {modeVal === "any"
                            ? t.boQuet.form.signalsModeAny
                            : t.boQuet.form.signalsModeAll}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {signalOptions.map((sig) => {
                    const active = signals.includes(sig);
                    const label =
                      sig === "new_ads"
                        ? t.boQuet.form.signalNewAds
                        : sig === "weekly_winner"
                          ? t.boQuet.form.signalWeeklyWinner
                          : sig === "ready_to_scale"
                            ? t.boQuet.form.signalReadyToScale
                            : sig;
                    return (
                      <button
                        key={sig}
                        type="button"
                        onClick={() => toggleSignal(sig)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-background text-foreground border-border hover:bg-muted"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Group 4: Market & Source */}
            <div className="space-y-3 pt-3 border-t border-border">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t.boQuet.form.groupMarketSource}
              </p>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
                <Label htmlFor="scan-explicit-country" className="text-xs font-medium cursor-pointer">
                  {t.boQuet.form.explicitCountryOnlyLabel}
                </Label>
                <Switch
                  id="scan-explicit-country"
                  checked={explicitCountryOnly}
                  onCheckedChange={setExplicitCountryOnly}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.excludeIndustriesLabel}
                  </Label>
                  {excludeIndustries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setExcludeIndustries([])}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      {t.boQuet.form.clearSelection}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {meta.enums.industries.map((ind) => {
                    const active = excludeIndustries.includes(ind);
                    return (
                      <button
                        key={ind}
                        type="button"
                        onClick={() => toggleExcludeIndustry(ind)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? "bg-destructive/15 text-destructive border-destructive/40 font-semibold"
                            : "bg-background text-muted-foreground border-border hover:bg-muted"
                        }`}
                      >
                        {getScanIndustryLabel(ind, isZh)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Page Names & Exclude Page Names */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.pageNamesLabel}{" "}
                    <span className="font-mono text-muted-foreground">
                      ({pageNames.length}/{MAX_SOURCE_ITEMS})
                    </span>
                  </Label>
                  {pageNames.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {pageNames.map((item, idx) => (
                        <span
                          key={`${item}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-md bg-white border border-border px-2 py-0.5 text-[11px] font-medium text-foreground"
                        >
                          <span className="truncate max-w-[160px]">{item}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setPageNames((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-muted-foreground hover:text-destructive cursor-pointer"
                            aria-label={`Remove ${item}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <Input
                      value={pageNameInput}
                      onChange={(e) => setPageNameInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSourceChip(pageNameInput, "page_names");
                        }
                      }}
                      placeholder={t.boQuet.form.chipExactHint}
                      className="h-9 rounded-lg border-input bg-background text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => addSourceChip(pageNameInput, "page_names")}
                      disabled={!pageNameInput.trim()}
                      className="h-9 w-9 rounded-lg border-border shrink-0 cursor-pointer"
                      aria-label="Add page name"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {getFieldError("page_names") && (
                    <p className="text-[11px] text-destructive">{getFieldError("page_names")}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.excludePageNamesLabel}{" "}
                    <span className="font-mono text-muted-foreground">
                      ({excludePageNames.length}/{MAX_SOURCE_ITEMS})
                    </span>
                  </Label>
                  {excludePageNames.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {excludePageNames.map((item, idx) => (
                        <span
                          key={`${item}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-md bg-white border border-destructive/30 px-2 py-0.5 text-[11px] font-medium text-destructive"
                        >
                          <span className="truncate max-w-[160px]">{item}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setExcludePageNames((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="hover:opacity-75 cursor-pointer"
                            aria-label={`Remove ${item}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <Input
                      value={excludePageNameInput}
                      onChange={(e) => setExcludePageNameInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSourceChip(excludePageNameInput, "exclude_page_names");
                        }
                      }}
                      placeholder={t.boQuet.form.chipExactHint}
                      className="h-9 rounded-lg border-input bg-background text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => addSourceChip(excludePageNameInput, "exclude_page_names")}
                      disabled={!excludePageNameInput.trim()}
                      className="h-9 w-9 rounded-lg border-border shrink-0 cursor-pointer"
                      aria-label="Add exclude page name"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {getFieldError("exclude_page_names") && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("exclude_page_names")}
                    </p>
                  )}
                </div>
              </div>

              {/* Domains & Exclude Domains */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.domainsLabel}{" "}
                    <span className="font-mono text-muted-foreground">
                      ({domains.length}/{MAX_SOURCE_ITEMS})
                    </span>
                  </Label>
                  {domains.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {domains.map((item, idx) => (
                        <span
                          key={`${item}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-md bg-white border border-border px-2 py-0.5 text-[11px] font-mono text-foreground"
                        >
                          <span className="truncate max-w-[160px]">{item}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDomains((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-muted-foreground hover:text-destructive cursor-pointer"
                            aria-label={`Remove ${item}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <Input
                      value={domainInput}
                      onChange={(e) => setDomainInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSourceChip(domainInput, "domains");
                        }
                      }}
                      placeholder={t.boQuet.form.chipDomainHint}
                      className="h-9 rounded-lg border-input bg-background text-xs font-mono"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => addSourceChip(domainInput, "domains")}
                      disabled={!domainInput.trim()}
                      className="h-9 w-9 rounded-lg border-border shrink-0 cursor-pointer"
                      aria-label="Add domain"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {getFieldError("domains") && (
                    <p className="text-[11px] text-destructive">{getFieldError("domains")}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.excludeDomainsLabel}{" "}
                    <span className="font-mono text-muted-foreground">
                      ({excludeDomains.length}/{MAX_SOURCE_ITEMS})
                    </span>
                  </Label>
                  {excludeDomains.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {excludeDomains.map((item, idx) => (
                        <span
                          key={`${item}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-md bg-white border border-destructive/30 px-2 py-0.5 text-[11px] font-mono text-destructive"
                        >
                          <span className="truncate max-w-[160px]">{item}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setExcludeDomains((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="hover:opacity-75 cursor-pointer"
                            aria-label={`Remove ${item}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <Input
                      value={excludeDomainInput}
                      onChange={(e) => setExcludeDomainInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSourceChip(excludeDomainInput, "exclude_domains");
                        }
                      }}
                      placeholder={t.boQuet.form.chipDomainHint}
                      className="h-9 rounded-lg border-input bg-background text-xs font-mono"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => addSourceChip(excludeDomainInput, "exclude_domains")}
                      disabled={!excludeDomainInput.trim()}
                      className="h-9 w-9 rounded-lg border-border shrink-0 cursor-pointer"
                      aria-label="Add exclude domain"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {getFieldError("exclude_domains") && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("exclude_domains")}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.pageAdsCountLabel}
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      value={pageAdsCountMin}
                      onChange={(e) => setPageAdsCountMin(e.target.value)}
                      placeholder={t.boQuet.form.fromPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={pageAdsCountMax}
                      onChange={(e) => setPageAdsCountMax(e.target.value)}
                      placeholder={t.boQuet.form.toPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                  </div>
                  {(getFieldError("page_ads_count") ||
                    getFieldError("page_ads_count_min") ||
                    getFieldError("page_ads_count_max")) && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("page_ads_count") ||
                        getFieldError("page_ads_count_min") ||
                        getFieldError("page_ads_count_max")}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.domainAdsCountLabel}
                  </Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      type="number"
                      min={0}
                      value={domainAdsCountMin}
                      onChange={(e) => setDomainAdsCountMin(e.target.value)}
                      placeholder={t.boQuet.form.fromPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={domainAdsCountMax}
                      onChange={(e) => setDomainAdsCountMax(e.target.value)}
                      placeholder={t.boQuet.form.toPlaceholder}
                      className="h-9 rounded-lg border-input bg-background font-mono text-xs"
                    />
                  </div>
                  {(getFieldError("domain_ads_count") ||
                    getFieldError("domain_ads_count_min") ||
                    getFieldError("domain_ads_count_max")) && (
                    <p className="text-[11px] text-destructive">
                      {getFieldError("domain_ads_count") ||
                        getFieldError("domain_ads_count_min") ||
                        getFieldError("domain_ads_count_max")}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Group 5: Sort */}
            <div className="space-y-2.5 pt-3 border-t border-border">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t.boQuet.form.groupSort}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="scan-sort-by" className="text-[11px] text-foreground">
                    {t.boQuet.form.sortByLabel}
                  </Label>
                  <select
                    id="scan-sort-by"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as ScanSortBy)}
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground"
                  >
                    {sortByOptions.map((opt) => {
                      const labelMap: Record<string, string> = {
                        duplicates: t.boQuet.form.sortDuplicates,
                        estimated_spend_usd: t.boQuet.form.sortSpend,
                        estimated_reach: t.boQuet.form.sortReach,
                        score: t.boQuet.form.sortScore,
                        trending_score: t.boQuet.form.sortTrending,
                        scaling_score: t.boQuet.form.sortScaling,
                        last_seen: t.boQuet.form.sortLastSeen,
                        start_date: t.boQuet.form.sortStartDate,
                        duration_days: t.boQuet.form.sortDurationDays,
                      };
                      return (
                        <option key={opt} value={opt}>
                          {labelMap[opt] || opt}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] text-foreground">
                    {t.boQuet.form.sortOrderLabel}
                  </Label>
                  <div className="flex gap-1.5">
                    {sortOrderOptions.map((ord) => (
                      <button
                        key={ord}
                        type="button"
                        onClick={() => setSortOrder(ord)}
                        className={`flex-1 h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          sortOrder === ord
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-background text-foreground border-border hover:bg-muted"
                        }`}
                      >
                        {ord === "asc" ? t.boQuet.form.sortAsc : t.boQuet.form.sortDesc}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* physical_only */}
      <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-3.5 bg-background">
        <div className="space-y-0.5">
          <Label htmlFor="scan-physical-only" className="text-xs font-semibold text-foreground cursor-pointer">
            {t.boQuet.form.physicalOnlyLabel}
          </Label>
        </div>
        <Switch
          id="scan-physical-only"
          checked={physicalOnly}
          onCheckedChange={setPhysicalOnly}
        />
      </div>

      {/* Auto Scan + Telegram (Paid vs Free) */}
      {limits.telegram_enabled ? (
        <div className="space-y-3 rounded-xl border border-border p-3.5 bg-background">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="scan-auto-active" className="text-xs font-bold text-foreground cursor-pointer">
                {t.boQuet.form.autoScanLabel}
              </Label>
              <p className="text-[11px] text-muted-foreground">{t.boQuet.form.autoScanDesc}</p>
            </div>
            <Switch id="scan-auto-active" checked={isActive} onCheckedChange={setIsActive} />
          </div>

          <div className="pt-3 border-t border-border flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="scan-telegram" className="text-xs font-bold text-foreground cursor-pointer">
                {t.boQuet.form.telegramLabel}
              </Label>
              <p className="text-[11px] text-muted-foreground">
                {telegramConnected
                  ? t.boQuet.form.telegramDesc
                  : t.boQuet.form.telegramNeedConnect}
              </p>
            </div>
            <Switch
              id="scan-telegram"
              checked={telegramEnabled}
              disabled={!telegramConnected && !telegramEnabled}
              onCheckedChange={setTelegramEnabled}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-amber-950 inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" />
              {t.boQuet.form.freeLockedTitle}
            </p>
            <p className="text-[11px] text-amber-900 leading-relaxed">
              {t.boQuet.form.freeLockedDesc}
            </p>
          </div>
          <Button
            asChild
            size="sm"
            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            <Link href="/pricing">{t.boQuet.quota.upgradeCta}</Link>
          </Button>
        </div>
      )}

      {/* Baseline warning when editing criteria */}
      {criteriaChanged && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{t.boQuet.form.criteriaChangedWarn}</span>
        </div>
      )}

      {/* Submit */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={saving}
          className="rounded-xl border-border cursor-pointer"
        >
          {t.boQuet.actions.cancel}
        </Button>
        <Button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
        >
          {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
          {saving ? t.boQuet.actions.saving : t.boQuet.actions.save}
        </Button>
      </div>
    </form>
  );
}

