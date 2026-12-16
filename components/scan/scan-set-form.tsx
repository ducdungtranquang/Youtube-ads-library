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
  getScanCountryMeta,
  getScanIndustryLabel,
  hasAlphaNumericToken,
} from "@/lib/scan/labels";
import type {
  Criteria,
  KeywordMode,
  Limits,
  Meta,
  ScanCountry,
  ScanDestination,
  ScanSet,
  ScanStatus,
} from "@/lib/scan/types";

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
    min_duplicate: 3,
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

function normalizeCriteriaForCompare(c: Criteria): string {
  return JSON.stringify({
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
  });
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
  const [minSpendUsd, setMinSpendUsd] = useState(
    baseCriteria.min_spend_usd !== null ? String(baseCriteria.min_spend_usd) : ""
  );
  const [minReach, setMinReach] = useState(
    baseCriteria.min_reach !== null ? String(baseCriteria.min_reach) : ""
  );
  const [minScaling, setMinScaling] = useState(
    baseCriteria.min_scaling !== null ? String(baseCriteria.min_scaling) : ""
  );
  const [physicalOnly, setPhysicalOnly] = useState(baseCriteria.physical_only);
  const [isActive, setIsActive] = useState(initialSet?.is_active ?? true);
  const [telegramEnabled, setTelegramEnabled] = useState(
    initialSet?.telegram_enabled ?? false
  );
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      baseCriteria.min_spend_usd !== null ||
        baseCriteria.min_reach !== null ||
        baseCriteria.min_scaling !== null
    )
  );
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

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
    return {
      keywords,
      exclude_keywords: excludeKeywords,
      keyword_mode: keywordMode,
      countries,
      industries,
      min_duplicate: Number.isFinite(parsedDup) ? parsedDup : 3,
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
    minReach,
    minScaling,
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
      const rVal = parseOptionalNumber(minReach);
      const scVal = parseOptionalNumber(minScaling);
      if (sVal !== null && (!Number.isFinite(sVal) || sVal < 0)) {
        errs.min_spend_usd = isZh ? "须 ≥ 0。" : "Phải ≥ 0.";
      }
      if (rVal !== null && (!Number.isFinite(rVal) || rVal < 0)) {
        errs.min_reach = isZh ? "须 ≥ 0。" : "Phải ≥ 0.";
      }
      if (scVal !== null && (!Number.isFinite(scVal) || scVal < 0)) {
        errs.min_scaling = isZh ? "须 ≥ 0。" : "Phải ≥ 0.";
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
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-foreground">{t.boQuet.form.destLabel}</Label>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { value: "messenger", label: t.boQuet.form.destMessenger },
                { value: "landing", label: t.boQuet.form.destLanding },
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

      {/* Collapsible Advanced Thresholds */}
      <div className="rounded-xl border border-border bg-muted/30">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-bold text-foreground cursor-pointer"
        >
          <span>{t.boQuet.form.advancedToggle}</span>
          {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showAdvanced && (
          <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">
                {t.boQuet.form.minSpendLabel}
              </Label>
              <Input
                type="number"
                min={0}
                value={minSpendUsd}
                onChange={(e) => setMinSpendUsd(e.target.value)}
                placeholder="—"
                className="h-9 rounded-lg border-input bg-background font-mono text-xs"
              />
              {getFieldError("min_spend_usd") && (
                <p className="text-[11px] text-destructive">{getFieldError("min_spend_usd")}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">
                {t.boQuet.form.minReachLabel}
              </Label>
              <Input
                type="number"
                min={0}
                value={minReach}
                onChange={(e) => setMinReach(e.target.value)}
                placeholder="—"
                className="h-9 rounded-lg border-input bg-background font-mono text-xs"
              />
              {getFieldError("min_reach") && (
                <p className="text-[11px] text-destructive">{getFieldError("min_reach")}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">
                {t.boQuet.form.minScalingLabel}
              </Label>
              <Input
                type="number"
                min={0}
                value={minScaling}
                onChange={(e) => setMinScaling(e.target.value)}
                placeholder="—"
                className="h-9 rounded-lg border-input bg-background font-mono text-xs"
              />
              {getFieldError("min_scaling") && (
                <p className="text-[11px] text-destructive">{getFieldError("min_scaling")}</p>
              )}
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

