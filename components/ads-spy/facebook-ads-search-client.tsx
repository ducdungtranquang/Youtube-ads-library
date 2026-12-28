"use client";

import { useState, useCallback, useRef, useMemo, memo, useEffect, Suspense } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import { Header } from "@/components/header";
import { useFacebookAdsSearch } from "@/hooks/use-facebook-search";
import { useAuth } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { FacebookAdCard, FacebookAdCardSkeleton } from "@/components/facebook-ad-card";
import { FacebookAdDetailModal } from "@/components/facebook-ad-detail-modal";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  Loader2,
  Sparkles,
  ArrowRight,
  LogIn,
  ArrowUpDown,
  SlidersHorizontal,
  Store,
  ChevronLeft,
  ChevronRight,
  Play,
  BookmarkCheck,
  History,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { AdsSpyFilterPanel } from "@/components/ads-spy/ads-spy-filter-panel";
import { AdsSpyResultsToolbar } from "@/components/ads-spy/ads-spy-results-toolbar";
import { ExportExcelButton } from "@/components/export-excel-button";
import { AdsReferenceNote } from "@/components/ads-spy/ads-reference-note";
import { FacebookAdsFilters } from "@/components/ads-spy/facebook-ads-filters";
import { PresetTabs } from "@/components/ads-spy/preset-tabs";
import { useSearchQuota } from "@/hooks/use-search-quota";
import { SearchQuotaBadge } from "@/components/search-quota-badge";
import { UpgradeModal } from "@/components/upgrade-modal";
import { VideoTutorialModal } from "@/components/tutorials/video-tutorial-modal";
import { AdsSpyHero } from "@/components/ads-spy/ads-spy-hero";
import { getIndustryLabel } from "@/lib/constants/industries";
import { COUNTRIES } from "@/components/ads-spy/country-select";
import { supabase } from "@/lib/supabase";
import {
  UserPreferences,
  FrequentKeyword,
  MarketCode,
  aggregateFrequentKeywords,
} from "@/lib/personalization";
import { OnboardingPersonalizationModal } from "@/components/ads-spy/onboarding-personalization-modal";
import {
  MAX_SEARCH_PAGES,
  clampSearchPage,
  normalizeSortBy,
  resolveClientSort,
  parsePresetDataMeta,
  formatPresetAnchorLabel,
  type PresetDataMeta,
} from "@/lib/ads-search-sort";

export interface FacebookAdsSearchClientProps {
  initialUserId: string | null;
  initialPreferences: UserPreferences | null;
  initialFrequentKeywords: FrequentKeyword[];
}

const SORT_OPTIONS_VI = [
  { value: "relevance", label: "🎯 Liên quan nhất" },
  { value: "start_date", label: "📅 Mới xuất bản nhất" },
  { value: "trending_score", label: "🏆 Bứt phá nhất" },
  { value: "scaling_score", label: "🚀 Scaling cao nhất" },
  { value: "estimated_spend_usd", label: "💰 Chi tiêu ước tính cao nhất" },
  { value: "estimated_reach", label: "👁️ Lượt tiếp cận ước tính" },
];

const SORT_OPTIONS_ZH = [
  { value: "relevance", label: "🎯 最相关" },
  { value: "start_date", label: "📅 最新发布" },
  { value: "trending_score", label: "🏆 爆发评分最高" },
  { value: "scaling_score", label: "🚀 Scaling 评分最高" },
  { value: "estimated_spend_usd", label: "💰 预估花费最高" },
  { value: "estimated_reach", label: "👁️ 预估触达量最高" },
];

// MAX_SEARCH_PAGES/clampSearchPage dùng chung từ @/lib/ads-search-sort:
// trần 333 trang x 30 = 9.990, vẫn trong max_result_window 10.000 của
// Elasticsearch. Trang vượt trần kẹp về 333 thay vì quay về trang 1;
// trang không hợp lệ/< 1 về trang 1.

// Tính danh sách các trang cần hiển thị trên Pagination (rút gọn có dấu ...)
function getPageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, "...", total];
  }
  if (current >= total - 3) {
    return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, "...", current - 1, current, current + 1, "...", total];
}

// Định dạng thời gian tương đối tiếng Việt cho chip độ tươi dữ liệu
// (last_updated_at = thời điểm FULL analyzer gần nhất xong, ms epoch).
function formatFreshnessRelativeTime(lastUpdatedAtMs: number): string {
  const diffMs = Date.now() - lastUpdatedAtMs;
  if (diffMs < 0) return "Vừa xong";
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 5) return "Vừa xong";
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} ngày trước`;
}

export function FacebookAdsSearchClient(props: FacebookAdsSearchClientProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      }
    >
      <FacebookAdsSearchContent {...props} />
    </Suspense>
  );
}

function FacebookAdsSearchContent({
  initialUserId,
  initialPreferences,
  initialFrequentKeywords,
}: FacebookAdsSearchClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { t, isZh } = useLanguage();

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const { user, loading: authLoading } = useAuth();
  const isPreview = !authLoading && !user;
  const loginRedirect = pathname + (searchParams.toString() ? "?" + searchParams.toString() : "");
  const loginHref = "/login?redirect=" + encodeURIComponent(loginRedirect);
  const {
    quota,
    loading: quotaLoading,
    checkCanSearch,
    consumeSearch,
    isUpgradeModalOpen,
    openUpgradeModal,
    closeUpgradeModal,
  } = useSearchQuota("fb");

  const searchQueryRef = useRef<HTMLInputElement>(null);
  const searchBarRef = useRef<HTMLDivElement>(null);
  const lastExecutedQueryRef = useRef<string>("");
  const searchSequenceRef = useRef<number>(0);
  const executeSearchRef = useRef<(isInitialLoad?: boolean, override?: {
    pageName?: string;
    page?: number;
    domain?: string;
    preset?: string;
    country?: string;
    industry?: string;
    isActive?: string;
    scalingLevel?: string;
    spends?: string[];
    dateFrom?: string;
    dateTo?: string;
    sortBy?: string;
    sortOrder?: number;
    isSortExplicit?: boolean;
    text?: string;
  }) => Promise<void> | void>(null);

  const hasUrlCountry = Boolean(searchParams.get("country"));
  const hasUrlIndustry = Boolean(searchParams.get("industry"));
  const initialDefaultCountry = initialPreferences?.markets?.[0]?.toUpperCase() || "";
  const initialDefaultIndustry = initialPreferences?.industries?.[0] || "";

  const [preferences, setPreferences] = useState<UserPreferences | null>(initialPreferences);
  const [frequentKeywords, setFrequentKeywords] = useState<FrequentKeyword[]>(initialFrequentKeywords);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const onboardingCheckedRef = useRef(false);
  const defaultsAppliedRef = useRef(Boolean(initialPreferences));

  // Track initial query text from URL (giới hạn tối đa 100 ký tự, hỗ trợ cả text và q)
  const initialText = (searchParams.get("text") || searchParams.get("q") || "").slice(0, 100);
  const [searchText, setSearchText] = useState<string>(initialText);

  // Initialize filter state from URL SearchParams (hỗ trợ cả các alias phổ biến như filter/preset, is_active/status)
  const [selectedPreset, setSelectedPreset] = useState<string>(() => searchParams.get("filter") || searchParams.get("preset") || "");
  const [selectedCountry, setSelectedCountry] = useState<string>(() => searchParams.get("country") || initialDefaultCountry);
  const [selectedIndustry, setSelectedIndustry] = useState<string>(() => searchParams.get("industry") || initialDefaultIndustry);
  const [publicDateFrom, setPublicDateFrom] = useState<string>(() => searchParams.get("date_from") || "");
  const [publicDateTo, setPublicDateTo] = useState<string>(() => searchParams.get("date_to") || "");
  const [selectedSpends, setSelectedSpends] = useState<string[]>(() => {
    const s = searchParams.get("estimated_spend");
    return s ? s.split(",").filter(Boolean) : [];
  });
  const [scalingLevel, setScalingLevel] = useState<string>(() => searchParams.get("scaling_level") || "");
  const [isActive, setIsActive] = useState<string>(() => searchParams.get("is_active") || searchParams.get("status") || "");
  const [pageName, setPageName] = useState<string>(() => searchParams.get("page_name") || "");
  const [domain, setDomain] = useState<string>(() => searchParams.get("domain") || "");
  // sortBy giữ lựa chọn explicit của user; khi chưa chọn (untouched) sort
  // hiệu lực được suy ra từ từ khóa/preset bằng resolveClientSort. URL có
  // sort_by hợp lệ = explicit (score legacy chuẩn hóa thành relevance);
  // thiếu sort_by hoặc seen_count legacy = untouched.
  const [sortBy, setSortBy] = useState<string>(
    () => normalizeSortBy(searchParams.get("sort_by")) ?? "start_date"
  );
  const [sortOrder, setSortOrder] = useState<number>(() => {
    const o = searchParams.get("sort_order");
    return o ? parseInt(o, 10) : -1;
  });
  const [isSortExplicit, setIsSortExplicit] = useState<boolean>(
    () => normalizeSortBy(searchParams.get("sort_by")) !== null
  );
  const [currentPage, setCurrentPage] = useState<number>(() => {
    const p = searchParams.get("page");
    const parsed = p ? parseInt(p, 10) : 1;
    return clampSearchPage(parsed);
  });

  useEffect(() => {
    document.title = "Thư Viện Quảng Cáo Facebook - Facebook Ads Library | Ads Spy Tool";
    if (searchQueryRef.current && initialText) {
      searchQueryRef.current.value = initialText;
    }
  }, [initialText]);

  const [activeAdId, setActiveAdId] = useState<string | null>(() => searchParams.get("ad"));
  const autoOpenedAdRef = useRef<string | null>(null);

  // Keep URL updated with state without full reloads
  const updateUrlParams = useCallback((override?: {
    page?: number;
    preset?: string;
    country?: string;
    industry?: string;
    isActive?: string;
    pageName?: string;
    domain?: string;
    scalingLevel?: string;
    spends?: string[];
    dateFrom?: string;
    dateTo?: string;
    adId?: string | null;
    sortBy?: string;
    sortOrder?: number;
    isSortExplicit?: boolean;
    text?: string;
  }) => {
    const effPage = override?.page ?? currentPage;
    const effPreset = override?.preset !== undefined ? override.preset : selectedPreset;
    const effCountry = override?.country !== undefined ? override.country : selectedCountry;
    const effIndustry = override?.industry !== undefined ? override.industry : selectedIndustry;
    const effIsActive = override?.isActive !== undefined ? override.isActive : isActive;
    const effPageName = override?.pageName !== undefined ? override.pageName : pageName;
    const effDomain = override?.domain !== undefined ? override.domain : domain;
    const effDateFrom = override?.dateFrom !== undefined ? override.dateFrom : publicDateFrom;
    const effDateTo = override?.dateTo !== undefined ? override.dateTo : publicDateTo;
    const effSpends = override?.spends !== undefined ? override.spends : selectedSpends;
    const effScaling = override?.scalingLevel !== undefined ? override.scalingLevel : scalingLevel;
    const effAdId = override?.adId !== undefined ? override.adId : activeAdId;
    const effSortBy = override?.sortBy !== undefined ? override.sortBy : sortBy;
    const effSortOrder = override?.sortOrder !== undefined ? override.sortOrder : sortOrder;
    const effIsSortExplicit =
      override?.isSortExplicit !== undefined ? override.isSortExplicit : isSortExplicit;

    const params = new URLSearchParams();
    const safeUrlPage = clampSearchPage(effPage);
    if (safeUrlPage > 1) params.set("page", String(safeUrlPage));
    const queryText = (
      override?.text !== undefined
        ? override.text
        : searchQueryRef.current?.value !== undefined
          ? searchQueryRef.current.value
          : searchText
    )?.trim();
    if (queryText) params.set("text", queryText.slice(0, 100));
    if (effPreset) params.set("filter", effPreset);
    if (effCountry) params.set("country", effCountry);
    if (effIndustry) params.set("industry", effIndustry);
    if (effIsActive) params.set("is_active", effIsActive);
    if (effPageName) params.set("page_name", effPageName);
    if (effDomain) params.set("domain", effDomain);
    if (effDateFrom?.trim()) params.set("date_from", effDateFrom.trim());
    if (effDateTo?.trim()) params.set("date_to", effDateTo.trim());
    if (effSpends.length > 0) params.set("estimated_spend", effSpends.join(","));
    if (effScaling && effScaling !== "ALL") params.set("scaling_level", effScaling);
    // Chỉ ghi sort_by lên URL khi user đã chọn explicit. Untouched thì sort
    // hiệu lực (relevance khi có từ khóa, start_date/preset khi không) được
    // suy ra lại từ text/filter lúc reload/back, không bị "đóng băng" thành
    // lựa chọn explicit.
    if (effIsSortExplicit) {
      params.set("sort_by", normalizeSortBy(effSortBy) ?? "start_date");
    }
    if (effIsSortExplicit || effSortOrder !== -1) params.set("sort_order", String(effSortOrder));
    if (effAdId) params.set("ad", effAdId);

    const newQuery = params.toString();
    const newUrl = `${pathname}${newQuery ? `?${newQuery}` : ""}`;
    window.history.replaceState(null, "", newUrl);
  }, [
    currentPage,
    selectedPreset,
    selectedCountry,
    selectedIndustry,
    isActive,
    pageName,
    domain,
    publicDateFrom,
    publicDateTo,
    selectedSpends,
    scalingLevel,
    sortBy,
    sortOrder,
    isSortExplicit,
    searchText,
    activeAdId,
    pathname,
  ]);

  // Tự động chuẩn hóa query parameters từ URL (an toàn, chống PERMISSION_DENIED và fallback về page=1)
  useEffect(() => {
    const rawPage = searchParams.get("page");
    if (rawPage) {
      const parsedPage = parseInt(rawPage, 10);
      const clampedPage = clampSearchPage(parsedPage);
      if (clampedPage !== parsedPage) {
        setCurrentPage(clampedPage);
        updateUrlParams({ page: clampedPage });
      }
    }
  }, [searchParams, updateUrlParams]);

  // Filter Stats
  const [filterStats, setFilterStats] = useState<{
    total?: number;
    presets?: Record<string, number>;
    // Metadata stale (backend mới; thiếu -> undefined, không hiện nhãn).
    data_as_of?: string | null;
    data_as_of_ms?: number | null;
    data_stale_days?: number;
    preset_anchor_applied?: boolean;
  }>({});

  // Nhãn preset neo cohort dữ liệu cũ, lấy từ metadata search response.
  // Gắn kèm preset đã search để đổi preset không hiện nhãn của preset cũ;
  // backend cũ thiếu metadata / dữ liệu tươi -> null -> không hiện gì.
  const [presetAnchor, setPresetAnchor] = useState<{
    preset: string;
    meta: PresetDataMeta;
  } | null>(null);

  const [results, setResults] = useState<any[]>([]);
  const [selectedAd, setSelectedAd] = useState<any | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  const [totalPages, setTotalPages] = useState(1);
  // Tổng trang thật vẫn giữ ở totalPages để ghi chú; điều khiển phân trang chỉ
  // duyệt tới trần route cho phép, tránh bấm trang sâu rồi nhận lại trang 1.
  const visibleTotalPages = Math.min(totalPages, MAX_SEARCH_PAGES);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const itemsPerPage = 30;

  const { searchFacebookAds, loading, error, data } = useFacebookAdsSearch();

  // Độ tươi dữ liệu: fetch 1 lần khi mount trang search qua route proxy /api/freshness.
  // Backend chưa deploy endpoint (hoặc lỗi) -> giữ null -> chip tự ẩn, không hiện lỗi.
  const [freshness, setFreshness] = useState<{
    last_updated_at: number | null;
    new_ads_today: number | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Freshness is decorative: keep it off the critical path and let the
    // browser/CDN cache (server sends SWR headers) absorb repeat visits.
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/freshness");
        if (!res.ok) return;
        const payload = await res.json().catch(() => null);
        if (cancelled || !payload) return;
        if (typeof payload.last_updated_at === "number" && payload.last_updated_at > 0) {
          setFreshness({
            last_updated_at: payload.last_updated_at,
            new_ads_today: typeof payload.new_ads_today === "number" ? payload.new_ads_today : null,
          });
        }
      } catch {
        // Không lấy được độ tươi -> ẩn chip, không làm phiền user
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const hasFreshness =
    typeof freshness?.last_updated_at === "number" && (freshness?.last_updated_at ?? 0) > 0;
  const isFreshnessStale =
    hasFreshness && Date.now() - (freshness?.last_updated_at ?? 0) >= 24 * 60 * 60 * 1000;

  // Scroll mượt lên đầu khung tìm kiếm khi người dùng chuyển trang
  const scrollToSearch = useCallback(() => {
    if (typeof window === "undefined") return;
    if (searchBarRef.current) {
      // 64px header sticky + 20px padding
      const headerOffset = 84;
      const elementPosition = searchBarRef.current.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

      window.scrollTo({
        top: Math.max(0, offsetPosition),
        behavior: "smooth",
      });
    } else {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  }, []);

  const handlePageChange = useCallback(
    (newPage: number) => {
      if (newPage === currentPage || newPage < 1 || newPage > visibleTotalPages) return;
      setCurrentPage(newPage);
      scrollToSearch();
    },
    [currentPage, visibleTotalPages, scrollToSearch]
  );

  // Preset stats không còn hiển thị số lượng trên bộ lọc nên không cần fetch để giảm tải database

  const handleClearAllFilters = useCallback(() => {
    if (searchQueryRef.current) {
      searchQueryRef.current.value = "";
    }
    setSearchText("");
    setSelectedPreset("");
    setSelectedCountry("");
    setSelectedIndustry("");
    setPublicDateFrom("");
    setPublicDateTo("");
    setSelectedSpends([]);
    setScalingLevel("");
    setIsActive("");
    setPageName("");
    setDomain("");
    setSortBy("start_date");
    setSortOrder(-1);
    setIsSortExplicit(false);
    setCurrentPage(1);
    setResults([]);
    setTotalCount(null);
    lastExecutedQueryRef.current = "";

    // Xóa sạch toàn bộ query params trên thanh URL ngay lập tức
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", pathname);
    }

    scrollToSearch();

    // Kích hoạt tìm kiếm mới với toàn bộ bộ lọc đã được reset sạch sẽ
    executeSearchRef.current?.(false, {
      page: 1,
      preset: "",
      country: "",
      industry: "",
      isActive: "",
      pageName: "",
      domain: "",
      scalingLevel: "",
      spends: [],
      dateFrom: "",
      dateTo: "",
      sortBy: "start_date",
      sortOrder: -1,
      isSortExplicit: false,
      text: "",
    });
  }, [pathname, scrollToSearch]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedPreset) count++;
    if (selectedCountry) count++;
    if (selectedIndustry) count++;
    if (publicDateFrom || publicDateTo) count++;
    if (selectedSpends.length > 0) count++;
    if (scalingLevel) count++;
    if (isActive) count++;
    if (pageName) count++;
    if (domain) count++;
    return count;
  }, [
    selectedPreset,
    selectedCountry,
    selectedIndustry,
    publicDateFrom,
    publicDateTo,
    selectedSpends,
    scalingLevel,
    isActive,
    pageName,
    domain,
  ]);

  const activeChips = useMemo(() => {
    const chips = [];
    if (selectedPreset) {
      const presetLabels: Record<string, string> = isZh
        ? {
            new_ads: "⚡ 新上线广告 (<= 5 天)",
            ready_to_scale: "🚀 准备放量",
            weekly_winner: "🏆 本周爆发广告",
          }
        : {
            new_ads: "⚡ Ads mới lên (<= 5 ngày)",
            ready_to_scale: "🚀 Sẵn sàng Scale",
            weekly_winner: "🏆 Quảng cáo bứt phá tuần",
          };
      chips.push({
        id: "preset",
        label: presetLabels[selectedPreset] || selectedPreset,
        onRemove: () => {
          setSelectedPreset("");
          setCurrentPage(1);
          updateUrlParams({ preset: "", page: 1 });
        },
      });
    }
    if (selectedCountry) {
      const matchedCountry = COUNTRIES.find((c) => c.code === selectedCountry.toUpperCase());
      const countryLabel = matchedCountry
        ? `${matchedCountry.flag} ${isZh ? matchedCountry.zhName : matchedCountry.name}${matchedCountry.code !== "OTHER" ? ` (${matchedCountry.code})` : ""}`
        : selectedCountry;
      chips.push({
        id: "country",
        label: `${isZh ? "国家/地区" : "Quốc gia"}: ${countryLabel}`,
        onRemove: () => {
          setSelectedCountry("");
          setCurrentPage(1);
          updateUrlParams({ country: "", page: 1 });
        },
      });
    }
    if (selectedIndustry) {
      chips.push({
        id: "industry",
        label: `${isZh ? "行业" : "Ngành"}: ${getIndustryLabel(selectedIndustry, isZh) || selectedIndustry}`,
        onRemove: () => {
          setSelectedIndustry("");
          setCurrentPage(1);
          updateUrlParams({ industry: "", page: 1 });
        },
      });
    }
    if (isActive) {
      chips.push({
        id: "is_active",
        label:
          isActive === "true"
            ? isZh
              ? "🟢 投放中"
              : "🟢 Đang chạy"
            : isZh
              ? "⚪ 已停投"
              : "⚪ Đã tắt",
        onRemove: () => {
          setIsActive("");
          setCurrentPage(1);
          updateUrlParams({ isActive: "", page: 1 });
        },
      });
    }
    if (pageName) {
      chips.push({
        id: "page_name",
        label: `Page: ${pageName}`,
        onRemove: () => {
          setPageName("");
          setCurrentPage(1);
          updateUrlParams({ pageName: "", page: 1 });
        },
      });
    }
    if (domain) {
      chips.push({
        id: "domain",
        label: `Domain: ${domain}`,
        onRemove: () => {
          setDomain("");
          setCurrentPage(1);
          updateUrlParams({ domain: "", page: 1 });
        },
      });
    }
    if (scalingLevel) {
      chips.push({
        id: "scaling",
        label: `Scale: ${scalingLevel}`,
        onRemove: () => {
          setScalingLevel("");
          setCurrentPage(1);
          updateUrlParams({ scalingLevel: "", page: 1 });
        },
      });
    }
    if (selectedSpends.length > 0) {
      chips.push({
        id: "spend",
        label: `Spend: ${selectedSpends.join(", ")}`,
        onRemove: () => {
          setSelectedSpends([]);
          setCurrentPage(1);
          updateUrlParams({ spends: [], page: 1 });
        },
      });
    }
    if (publicDateFrom || publicDateTo) {
      chips.push({
        id: "date",
        label: `${isZh ? "日期" : "Ngày"}: ${publicDateFrom || "..."} → ${publicDateTo || "..."}`,
        onRemove: () => {
          setPublicDateFrom("");
          setPublicDateTo("");
          setCurrentPage(1);
          updateUrlParams({ dateFrom: "", dateTo: "", page: 1 });
        },
      });
    }
    return chips;
  }, [
    isZh,
    selectedPreset,
    selectedCountry,
    selectedIndustry,
    isActive,
    pageName,
    domain,
    scalingLevel,
    selectedSpends,
    publicDateFrom,
    publicDateTo,
    updateUrlParams,
  ]);

  const normalizeAdForModal = (ad: any) => {
    const images = Array.isArray(ad?.images) ? ad.images : [];
    const videos = Array.isArray(ad?.videos) ? ad.videos : [];
    const snapshot = ad?.snapshot || {};

    const imageItem = images.length > 0 ? images[0] : (snapshot?.images?.[0] || undefined);
    const videoItem = videos.length > 0 ? videos[0] : (snapshot?.videos?.[0] || undefined);

    // Ưu tiên thumbnail_r2 đã lưu trên Cloudflare R2 để tránh ảnh CDN Facebook bị hết hạn token
    const mediaUrl =
      ad?.thumbnail_r2 ||
      ad?.thumbnail_local ||
      imageItem?.resized_image_url ||
      imageItem?.original_image_url ||
      imageItem?.watermarked_resized_image_url ||
      videoItem?.video_hd_url ||
      videoItem?.video_sd_url ||
      snapshot?.page_profile_picture_url;

    const mediaType = videoItem?.video_hd_url || videoItem?.video_sd_url ? "video" : "image";
    const attachment = mediaUrl
      ? [
        {
          media_url: mediaUrl,
          media_poster_url:
            ad?.thumbnail_r2 ||
            ad?.thumbnail_local ||
            imageItem?.resized_image_url ||
            imageItem?.original_image_url ||
            undefined,
          media_url_type: mediaType,
          title: ad?.headline || ad?.text?.split(/\n/)[0]?.trim() || ad?.page_name || "Facebook Ad",
          description: ad?.text || ad?.description || snapshot?.body?.text || "",
        },
      ]
      : [];

    return {
      ...ad,
      page_name: ad?.page_name || snapshot?.page_name || "Facebook Ad",
      page_profile_image_url: ad?.page_profile_image_url || snapshot?.page_profile_picture_url,
      text: ad?.text || ad?.description || snapshot?.body?.text || "",
      link: ad?.link || ad?.link_url || snapshot?.link_url || null,
      attachments: attachment,
      snapshot: {
        ...snapshot,
        page_name: ad?.page_name || snapshot?.page_name || "Facebook Ad",
        page_profile_picture_url: ad?.page_profile_image_url || snapshot?.page_profile_picture_url,
        title: ad?.headline || ad?.text?.split(/\n/)[0]?.trim() || ad?.page_name || "Facebook Ad",
        body: { text: ad?.text || ad?.description || snapshot?.body?.text || "" },
        link_url: ad?.link || ad?.link_url || snapshot?.link_url || null,
        videos: videos.length > 0 ? videos : snapshot?.videos || [],
        cards: attachment,
      },
    };
  };

  const handleAdClick = useCallback(async (ad: any, options?: { skipPushState?: boolean }) => {
    const itemId = ad?.ad_archive_id || ad?._id || ad?.id;
    const normalizedAd = normalizeAdForModal(ad);

    setSelectedAd(normalizedAd);
    setModalOpen(true);
    setDetailLoading(Boolean(itemId));
    if (itemId) {
      setActiveAdId(String(itemId));
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("ad", String(itemId));
        const nextUrl = `${url.pathname}${url.search}`;
        if (options?.skipPushState) {
          window.history.replaceState({ modalOpen: true, adId: itemId }, "", nextUrl);
        } else {
          window.history.pushState({ modalOpen: true, adId: itemId }, "", nextUrl);
        }
      }
    }

    if (!itemId) {
      setDetailLoading(false);
      return;
    }

    try {
      const res = await fetch(`/api/ads/detail/${encodeURIComponent(itemId)}`);
      const result = await res.json();
      const detailAd = result?.success ? result.data : ad;
      setSelectedAd(normalizeAdForModal(detailAd || ad));
    } catch (err) {
      console.error("Lỗi gọi API chi tiết Facebook Ad:", err);
      setSelectedAd(normalizedAd);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Tự động mở popup chi tiết Ad ngay khi mount nếu URL có ?ad=<id> (không chờ authLoading nếu đã có initialUserId)
  useEffect(() => {
    const canAutoOpen = Boolean(user || initialUserId);
    if (!canAutoOpen) return;
    const urlAdId = searchParams.get("ad")?.trim();
    if (!urlAdId || autoOpenedAdRef.current === urlAdId) return;

    autoOpenedAdRef.current = urlAdId;
    const matchedFromResults = results.find(
      (item) => String(item?.ad_archive_id || item?._id || item?.id || "") === urlAdId
    );
    handleAdClick(
      matchedFromResults || { ad_archive_id: urlAdId, id: urlAdId },
      { skipPushState: true }
    );
  }, [user, initialUserId, searchParams, results, handleAdClick]);

  // Lắng nghe nút Back của browser để đóng modal hoặc khôi phục bộ lọc khi quay về
  useEffect(() => {
    const handlePopState = () => {
      // 1. Nếu modal đang mở và người dùng bấm Back trên browser -> Đóng modal
      if (modalOpen) {
        setModalOpen(false);
        setSelectedAd(null);
        setDetailLoading(false);
        setActiveAdId(null);
        updateUrlParams({ adId: "" });
        return;
      }

      // 2. Nếu không mở modal mà bấm Back -> Khôi phục lại trạng thái từ URL trước đó
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        const p = url.searchParams;

        const newPageName = p.get("page_name") || "";
        const newDomain = p.get("domain") || "";
        const newFilter = p.get("filter") || "";
        const newCountry = p.get("country") || "";
        const newIndustry = p.get("industry") || "";
        const newIsActive = p.get("is_active") || "";
        const newScaling = p.get("scaling_level") || "";
        const newDateFrom = p.get("date_from") || "";
        const newDateTo = p.get("date_to") || "";
        const newSpend = p.get("estimated_spend") ? [p.get("estimated_spend")!] : [];
        const normalizedSortBy = normalizeSortBy(p.get("sort_by"));
        const newSortBy = normalizedSortBy ?? "start_date";
        // URL không có sort_by hợp lệ = untouched: sort hiệu lực suy ra từ
        // từ khóa khôi phục (relevance khi có text), không giữ explicit cũ.
        const newIsSortExplicit = normalizedSortBy !== null;
        const newSortOrder = p.get("sort_order") ? Number(p.get("sort_order")) : -1;
        const rawPage = p.get("page") ? Number(p.get("page")) : 1;
        const newPage = clampSearchPage(rawPage);
        const newText = (p.get("text") || p.get("q") || "").slice(0, 100);

        if (searchQueryRef.current) {
          searchQueryRef.current.value = newText;
        }

        setPageName(newPageName);
        setDomain(newDomain);
        setSelectedPreset(newFilter);
        setSelectedCountry(newCountry);
        setSelectedIndustry(newIndustry);
        setIsActive(newIsActive);
        setScalingLevel(newScaling);
        setPublicDateFrom(newDateFrom);
        setPublicDateTo(newDateTo);
        setSearchText(newText);
        setSelectedSpends(newSpend);
        setSortBy(newSortBy);
        setSortOrder(newSortOrder);
        setIsSortExplicit(newIsSortExplicit);
        setCurrentPage(newPage);

        // Kích hoạt tìm kiếm lại ngay lập tức với các tham số khôi phục.
        // Truyền đủ override vì state vừa set chưa kịp áp vào closure này;
        // nếu không, back/forward có thể search bằng sort/filter cũ.
        executeSearchRef.current?.(true, {
          pageName: newPageName,
          domain: newDomain,
          page: newPage,
          preset: newFilter,
          country: newCountry,
          industry: newIndustry,
          isActive: newIsActive,
          scalingLevel: newScaling,
          spends: newSpend,
          dateFrom: newDateFrom,
          dateTo: newDateTo,
          sortBy: newSortBy,
          sortOrder: newSortOrder,
          isSortExplicit: newIsSortExplicit,
          text: newText,
        });
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [modalOpen]);

  const handleFilterByPage = useCallback((targetPageName: string) => {
    if (!targetPageName || targetPageName === "Facebook Ad") return;
    setPageName(targetPageName);
    setCurrentPage(1);

    // Xử lý browser history:
    // Nếu modal đang mở (đã từng pushState), thay thế state của modal thành page_name
    // Nếu bấm trực tiếp từ list card, pushState entry mới để user có thể bấm Back quay về
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("page_name", targetPageName);
      url.searchParams.delete("page");

      if (window.history.state?.modalOpen) {
        window.history.replaceState({ pageName: targetPageName }, "", url.toString());
        setModalOpen(false);
        setSelectedAd(null);
        setDetailLoading(false);
      } else {
        window.history.pushState({ pageName: targetPageName }, "", url.toString());
      }
      window.scrollTo({ top: 520, behavior: "smooth" });
    }

    toast.success(`Đang lọc quảng cáo của Fanpage: "${targetPageName}" (tối đa 30 ads/trang)`);
    // Tự động tìm kiếm ngay lập tức với Fanpage vừa chọn
    executeSearchRef.current?.(false, { pageName: targetPageName, page: 1 });
  }, []);

  const userId = user?.id;
  const selectedSpendsKey = selectedSpends.join(",");

  useEffect(() => {
    if (!mounted || authLoading || !userId) return;

    if (initialUserId === userId) {
      if (!onboardingCheckedRef.current) {
        onboardingCheckedRef.current = true;
        if (!preferences || (!preferences.onboarded_at && !preferences.onboarding_skipped_at)) {
          setIsOnboardingOpen(true);
        }
      }
      return;
    }

    let cancelled = false;
    const loadPersonalizationFallback = async () => {
      try {
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
        const [prefsRes, searchesRes] = await Promise.all([
          supabase.from("user_preferences").select("*").eq("user_id", userId).maybeSingle(),
          supabase
            .from("user_searches")
            .select("keyword, keyword_norm, created_at")
            .eq("user_id", userId)
            .gte("created_at", thirtyDaysAgo)
            .order("created_at", { ascending: false })
            .limit(200),
        ]);

        if (cancelled) return;

        const loadedPrefs = !prefsRes.error && prefsRes.data ? (prefsRes.data as UserPreferences) : null;
        if (loadedPrefs) {
          setPreferences(loadedPrefs);
          if (!defaultsAppliedRef.current) {
            defaultsAppliedRef.current = true;
            if (!hasUrlCountry && !selectedCountry && loadedPrefs.markets?.[0]) {
              setSelectedCountry(loadedPrefs.markets[0].toUpperCase());
            }
            if (!hasUrlIndustry && !selectedIndustry && loadedPrefs.industries?.[0]) {
              setSelectedIndustry(loadedPrefs.industries[0]);
            }
          }
        }

        if (!searchesRes.error && Array.isArray(searchesRes.data)) {
          setFrequentKeywords(aggregateFrequentKeywords(searchesRes.data, 8));
        }

        if (!onboardingCheckedRef.current && !prefsRes.error) {
          onboardingCheckedRef.current = true;
          if (!loadedPrefs || (!loadedPrefs.onboarded_at && !loadedPrefs.onboarding_skipped_at)) {
            setIsOnboardingOpen(true);
          }
        }
      } catch {
        // Lỗi Supabase -> ẩn phần cá nhân hóa lặng lẽ
      }
    };

    loadPersonalizationFallback();
    return () => {
      cancelled = true;
    };
  }, [mounted, authLoading, userId, initialUserId]);

  const applyPreferencesDefaults = useCallback((updatedPrefs: UserPreferences) => {
    setPreferences(updatedPrefs);
    defaultsAppliedRef.current = true;
    const nextCountry = updatedPrefs.markets?.[0]?.toUpperCase() || "";
    const nextIndustry = updatedPrefs.industries?.[0] || "";
    setSelectedCountry(nextCountry);
    setSelectedIndustry(nextIndustry);
    setCurrentPage(1);
  }, []);

  const handleSaveDefaultFilters = useCallback(async () => {
    if (!userId) return;
    setSavingDefaults(true);
    try {
      const markets: MarketCode[] = selectedCountry
        ? [selectedCountry.toLowerCase() as MarketCode]
        : [];
      const industries: string[] = selectedIndustry ? [selectedIndustry] : [];
      const payload = {
        user_id: userId,
        markets,
        industries,
        budget_range: preferences?.budget_range ?? null,
        use_case: preferences?.use_case ?? null,
        onboarded_at: preferences?.onboarded_at ?? null,
        onboarding_skipped_at: preferences?.onboarding_skipped_at ?? null,
        updated_at: new Date().toISOString(),
      };

      const { data: savedData, error: upsertError } = await supabase
        .from("user_preferences")
        .upsert(payload, { onConflict: "user_id" })
        .select()
        .single();

      if (upsertError) throw upsertError;
      if (savedData) {
        setPreferences(savedData as UserPreferences);
      }
      toast.success("Đã lưu quốc gia & ngành làm bộ lọc mặc định");
    } catch {
      toast.error("Không thể lưu bộ lọc mặc định, vui lòng thử lại.");
    } finally {
      setSavingDefaults(false);
    }
  }, [userId, selectedCountry, selectedIndustry, preferences]);

  const handleFrequentKeywordClick = useCallback(
    (keyword: string) => {
      if (searchQueryRef.current) {
        searchQueryRef.current.value = keyword;
      }
      setSearchText(keyword);
      if (currentPage === 1) {
        executeSearchRef.current?.(false);
      } else {
        setCurrentPage(1);
      }
    },
    [currentPage]
  );

  useEffect(() => {
    if (userId || isPreview) {
      executeSearch(true);
    }
  }, [
    userId,
    isPreview,
    currentPage,
    selectedPreset,
    selectedCountry,
    selectedIndustry,
    isActive,
    scalingLevel,
    selectedSpendsKey,
    publicDateFrom,
    publicDateTo,
    sortBy,
    sortOrder,
    pageName,
    domain,
  ]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPreview) {
      router.push(loginHref);
      return;
    }
    const rawVal = searchQueryRef.current?.value || "";
    if (rawVal.length > 100) {
      if (searchQueryRef.current) {
        searchQueryRef.current.value = rawVal.slice(0, 100);
      }
      toast.warning("Từ khóa tìm kiếm được giới hạn tối đa 100 ký tự");
    }
    if (currentPage === 1) {
      executeSearch(false);
    } else {
      setCurrentPage(1);
    }
  };

  const executeSearch = async (
    isInitialLoad: boolean = false,
    override?: {
      pageName?: string;
      page?: number;
      domain?: string;
      preset?: string;
      country?: string;
      industry?: string;
      isActive?: string;
      scalingLevel?: string;
      spends?: string[];
      dateFrom?: string;
      dateTo?: string;
      sortBy?: string;
      sortOrder?: number;
      isSortExplicit?: boolean;
      text?: string;
    }
  ) => {
    if (!isPreview && !checkCanSearch()) {
      return;
    }

    const effectivePage = override?.page ?? currentPage;
    const safePage = clampSearchPage(effectivePage);
    const effectivePageName = override?.pageName !== undefined ? override.pageName : pageName;
    const effectiveDomain = override?.domain !== undefined ? override.domain : domain;
    const effectivePreset = override?.preset !== undefined ? override.preset : selectedPreset;
    const effectiveCountry = override?.country !== undefined ? override.country : selectedCountry;
    const effectiveIndustry = override?.industry !== undefined ? override.industry : selectedIndustry;
    const effectiveIsActive = override?.isActive !== undefined ? override.isActive : isActive;
    const effectiveScaling = override?.scalingLevel !== undefined ? override.scalingLevel : scalingLevel;
    const effectiveSpends = override?.spends !== undefined ? override.spends : selectedSpends;
    const effectiveDateFrom = override?.dateFrom !== undefined ? override.dateFrom : publicDateFrom;
    const effectiveDateTo = override?.dateTo !== undefined ? override.dateTo : publicDateTo;
    const effectiveSortBy = override?.sortBy !== undefined ? override.sortBy : sortBy;
    const effectiveSortOrder = override?.sortOrder !== undefined ? override.sortOrder : sortOrder;
    const effectiveIsSortExplicit =
      override?.isSortExplicit !== undefined ? override.isSortExplicit : isSortExplicit;

    const params = new URLSearchParams();
    params.append("page", safePage.toString());
    params.append("limit", itemsPerPage.toString());

    const rawText = (
      override?.text !== undefined
        ? override.text
        : searchQueryRef.current?.value !== undefined
          ? searchQueryRef.current.value
          : searchText
    )?.trim() || "";
    const safeText = rawText.slice(0, 100);
    if (safeText) params.append("text", safeText);

    if (effectivePreset) {
      params.append("filter", effectivePreset);
      if (effectivePreset === "new_ads") {
        params.append("new_max_days", "5");
      }
    }
    if (effectiveCountry) params.append("country", effectiveCountry);
    if (effectiveIndustry) params.append("industry", effectiveIndustry);
    if (effectiveIsActive) params.append("is_active", effectiveIsActive);
    if (effectivePageName?.trim()) params.append("page_name", effectivePageName.trim());
    if (effectiveDomain?.trim()) params.append("domain", effectiveDomain.trim());
    if (effectiveDateFrom?.trim()) params.append("date_from", effectiveDateFrom.trim());
    if (effectiveDateTo?.trim()) params.append("date_to", effectiveDateTo.trim());
    if (effectiveSpends.length > 0) params.append("estimated_spend", effectiveSpends.join(","));
    if (effectiveScaling && effectiveScaling !== "ALL") params.append("scaling_level", effectiveScaling);
    // Sort hiệu lực: explicit thì tôn trọng lựa chọn của user; untouched +
    // có từ khóa -> relevance (thắng sort preset); untouched + không từ
    // khóa + weekly_winner -> trending_score, ready_to_scale ->
    // scaling_score (gửi tường minh, không để route ép start_date); còn
    // lại start_date (new_ads bỏ trống, route chuẩn hóa). Xem
    // resolveClientSort trong @/lib/ads-search-sort.
    const sortDecision = resolveClientSort({
      text: safeText,
      sortBy: effectiveSortBy,
      sortOrder: effectiveSortOrder,
      isSortExplicit: effectiveIsSortExplicit,
      preset: effectivePreset,
    });
    if (sortDecision.sortBy) {
      params.append("sort_by", sortDecision.sortBy);
      params.append("sort_order", sortDecision.sortOrder.toString());
    }

    const currentQueryString = params.toString();

    // Giữ nguyên state và không xoay/re-fetch nếu query parameters không thay đổi khi chuyển qua lại giữa các tab
    if (isInitialLoad && lastExecutedQueryRef.current === currentQueryString && results.length > 0) {
      return;
    }

    const currentSeq = ++searchSequenceRef.current;
    try {
      lastExecutedQueryRef.current = currentQueryString;

      // Đồng bộ URL ngay lập tức với các filter hiện tại trước khi fetch API
      updateUrlParams(override);

      const result = await searchFacebookAds({ queryString: currentQueryString });

      // Nếu đã có một lượt search mới hơn chạy sau lượt này (ví dụ đổi bộ lọc A -> B), bỏ qua kết quả cũ
      if (currentSeq !== searchSequenceRef.current) {
        return;
      }
      if (result?.error === "Aborted" || result?.error === "Stale request cancelled") {
        return;
      }

      if (result?.success) {
        const anchorMeta = parsePresetDataMeta(result);
        setPresetAnchor(
          anchorMeta && effectivePreset
            ? { preset: effectivePreset, meta: anchorMeta }
            : null
        );
        const adsData = Array.isArray(result.data) ? result.data : [];
        setResults(adsData);
        if (adsData.length > 0 && !isPreview) {
          consumeSearch();
        }
        if (typeof result.data_as_of_ms === "number" && result.data_as_of_ms > 0) {
          setFreshness((prev) => prev ?? { last_updated_at: result.data_as_of_ms!, new_ads_today: null });
        }
        if (result.pagination) {
          const total = typeof result.pagination.total === "number" ? result.pagination.total : (adsData.length === 0 ? 0 : null);
          setTotalCount(total);
          setTotalPages(total === 0 ? 1 : (result.pagination.pages || 1));
        } else {
          setTotalCount(adsData.length === 0 ? 0 : null);
          setTotalPages(1);
        }
      } else {
        setPresetAnchor(null);
        setResults([]);
        setTotalPages(1);
        setTotalCount(0);
      }
    } catch (err: any) {
      if (currentSeq !== searchSequenceRef.current || err?.name === "AbortError") {
        return;
      }
      console.error("Lỗi gọi kết nối search API:", err);
      setResults([]);
      setTotalPages(1);
      setTotalCount(0);
    }
  };

  executeSearchRef.current = executeSearch;

  // Sort hiển thị trên UI = sort hiệu lực sẽ gửi đi. Untouched + đang gõ từ
  // khóa -> "Liên quan nhất"; xóa hết từ khóa -> quay về sort preset
  // ("Bứt phá nhất"/"Scaling cao nhất") hoặc start_date; explicit thì luôn
  // là lựa chọn của user và vẫn đổi được trong Select.
  const displaySortBy =
    resolveClientSort({
      text: searchText,
      sortBy,
      sortOrder,
      isSortExplicit,
      preset: selectedPreset,
    }).sortBy ?? "start_date";

  const presetAnchorLabel =
    presetAnchor && presetAnchor.preset === selectedPreset
      ? formatPresetAnchorLabel(presetAnchor.meta, isZh)
      : null;

  // Tránh lỗi Hydration Mismatch: Render shell ổn định trên SSR trước khi mount Client
  if (!mounted) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500 selection:text-white">
        <Header />
        <AdsSpyHero platform="facebook" quota={quota} onUpgradeClick={openUpgradeModal} />
        <main className="container px-4 md:px-6 lg:px-8 py-8 relative z-20">
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mb-3" />
            <p className="text-sm font-medium text-slate-500">
              {isZh ? "正在准备广告库..." : "Đang chuẩn bị thư viện quảng cáo..."}
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500 selection:text-white">
      <Header />

      {/* Hero Banner */}
      <AdsSpyHero platform="facebook" quota={quota} onUpgradeClick={openUpgradeModal} />

      <main className="container px-4 md:px-6 lg:px-8 py-8 relative z-20">
        {isPreview && (
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3">
            <p className="text-sm text-indigo-950">
              <span className="font-bold">{isZh ? "免费预览：" : "Xem trước miễn phí: "}</span>
              {isZh ? "正在展示 18 条最新越南广告，链接与详情已隐藏。登录后可搜索、筛选并查看详情。" : "Đang hiện 18 ads Việt Nam mới nhất, link và chi tiết đã ẩn. Đăng nhập để tìm kiếm, lọc và xem chi tiết."}
            </p>
            <Button asChild className="shrink-0 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white">
              <Link href={loginHref}><LogIn className="mr-2 h-4 w-4" />{t.adsSpy.loginBtn}</Link>
            </Button>
          </div>
        )}
        <div className="grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)] items-start">
          {/* Vùng chứa bộ lọc Sidebar -  Standard */}
          <div aria-disabled={isPreview} className={`${isPreview ? "pointer-events-none opacity-60 " : ""}lg:sticky lg:top-24 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-200 hover:[&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent`}>
            <AdsSpyFilterPanel
              title={isZh ? "Facebook 广告筛选" : "Bộ lọc Facebook Ads"}
              activeCount={activeFilterCount}
              onClear={handleClearAllFilters}
            >
              {userId && (
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <span className="text-[11px] font-medium text-slate-500">
                    {isZh ? "个人默认筛选" : "Mặc định cá nhân"}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSaveDefaultFilters}
                    disabled={savingDefaults}
                    className="h-7 px-2.5 text-xs font-semibold text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100 border-indigo-200 rounded-lg cursor-pointer"
                  >
                    {savingDefaults ? (
                      <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    ) : (
                      <BookmarkCheck className="h-3 w-3 mr-1" />
                    )}
                    {isZh ? "设为默认" : "Lưu làm mặc định"}
                  </Button>
                </div>
              )}
              <FacebookAdsFilters
                selectedPreset={selectedPreset}
                setSelectedPreset={(val) => {
                  setSelectedPreset(val);
                  setCurrentPage(1);
                }}
                selectedCountry={selectedCountry}
                setSelectedCountry={(c) => {
                  setSelectedCountry(c);
                  setCurrentPage(1);
                }}
                selectedIndustry={selectedIndustry}
                setSelectedIndustry={(ind) => {
                  setSelectedIndustry(ind);
                  setCurrentPage(1);
                }}
                publicDateFrom={publicDateFrom}
                setPublicDateFrom={(d) => {
                  setPublicDateFrom(d);
                  setCurrentPage(1);
                }}
                publicDateTo={publicDateTo}
                setPublicDateTo={(d) => {
                  setPublicDateTo(d);
                  setCurrentPage(1);
                }}
                selectedSpends={selectedSpends}
                setSelectedSpends={(s) => {
                  setSelectedSpends(s);
                  setCurrentPage(1);
                }}
                scalingLevel={scalingLevel}
                setScalingLevel={(sl) => {
                  setScalingLevel(sl);
                  setCurrentPage(1);
                }}
                isActive={isActive}
                setIsActive={(a) => {
                  setIsActive(a);
                  setCurrentPage(1);
                }}
                pageName={pageName}
                setPageName={(pn) => {
                  setPageName(pn);
                  setCurrentPage(1);
                }}
                domain={domain}
                setDomain={(dm) => {
                  setDomain(dm);
                  setCurrentPage(1);
                }}
                filterStats={filterStats}
              />
            </AdsSpyFilterPanel>
          </div>

          <div className="min-w-0 space-y-6">
            {/* Search Quota Badge & Video Guide Button */}
            <div className="flex items-center justify-between flex-wrap gap-2">
              <SearchQuotaBadge quota={quota} loading={quotaLoading} onUpgradeClick={openUpgradeModal} />
              <VideoTutorialModal
                triggerButton={
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-all shadow-2xs hover:scale-105 cursor-pointer"
                  >
                    <Play className="h-3 w-3 fill-indigo-600 text-indigo-600" />
                    <span>{isZh ? "爆品选品视频教程" : "Video Hướng Dẫn Tìm Hàng WIN"}</span>
                  </button>
                }
              />
            </div>

            {/* Banner trạng thái cập nhật dữ liệu Ads */}
            {hasFreshness && (
              <div
                role="status"
                aria-live="polite"
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border px-4 py-3 shadow-2xs transition-colors ${
                  isFreshnessStale
                    ? "bg-amber-50/95 border-amber-200 text-amber-950"
                    : "bg-emerald-50/85 border-emerald-200/90 text-emerald-950"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                    {!isFreshnessStale && (
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    )}
                    <span
                      className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                        isFreshnessStale ? "bg-amber-500" : "bg-emerald-500"
                      }`}
                    />
                  </span>

                  <RefreshCw
                    className={`h-4 w-4 shrink-0 ${
                      isFreshnessStale ? "text-amber-600" : "text-emerald-600"
                    }`}
                  />

                  <div className="text-xs sm:text-sm leading-snug min-w-0">
                    <span className="font-bold">{t.adsSpy.freshnessLabel} </span>
                    <span
                      className={`font-extrabold ${
                        isFreshnessStale ? "text-amber-800" : "text-emerald-700"
                      }`}
                    >
                      {t.adsSpy.freshnessUpdated} {formatFreshnessRelativeTime(freshness?.last_updated_at ?? 0)}
                    </span>
                    <span className="hidden md:inline text-xs text-slate-600 ml-1.5">
                      ({new Date(freshness?.last_updated_at ?? 0).toLocaleString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                        day: "2-digit",
                        month: "2-digit",
                      })})
                    </span>
                  </div>
                </div>

                {typeof freshness?.new_ads_today === "number" && (
                  <div
                    className={`inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 rounded-full px-3 py-1 text-xs font-extrabold border ${
                      isFreshnessStale
                        ? "bg-amber-100/80 border-amber-300 text-amber-900"
                        : "bg-white border-emerald-200 text-emerald-700 shadow-2xs"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      +{freshness.new_ads_today.toLocaleString("vi-VN")} {t.adsSpy.freshnessNewToday}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* 🚀  Preset Quick Bar */}
            <PresetTabs
              currentPreset={selectedPreset}
              onSelectPreset={(preset) => {
                setSelectedPreset(preset);
                setCurrentPage(1);
              }}
              stats={filterStats}
            />
            {presetAnchorLabel && (
              <p
                role="status"
                className="text-[11px] leading-snug text-amber-700 -mt-3"
              >
                {presetAnchorLabel}
              </p>
            )}

            {/* Search Bar - Modern White Card */}
            <div ref={searchBarRef} className="scroll-mt-24">
              {userId && frequentKeywords.length > 0 && (
                <div className="mb-2.5 flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
                    <History className="h-3.5 w-3.5 text-indigo-500" />
                    Hay tìm:
                  </span>
                  {frequentKeywords.map((item) => (
                    <button
                      key={item.keyword_norm}
                      type="button"
                      onClick={() => handleFrequentKeywordClick(item.keyword)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 hover:border-indigo-300 transition-colors cursor-pointer shadow-2xs"
                    >
                      <span>{item.keyword}</span>
                    </button>
                  ))}
                </div>
              )}
              <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1 group">
                  <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
                  <Input
                    ref={searchQueryRef}
                    defaultValue={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    maxLength={100}
                    onPaste={(e) => {
                      const pastedText = e.clipboardData.getData("text") || "";
                      if (pastedText.length > 100) {
                        toast.warning(isZh ? "搜索关键词最多支持 100 个字符" : "Từ khóa tìm kiếm được giới hạn tối đa 100 ký tự");
                      }
                    }}
                    placeholder={
                      isZh
                        ? "输入广告关键词、主页名称或正文内容进行搜索..."
                        : "Tìm kiếm bằng từ khóa Ads, tên Page, hoặc nội dung bài viết..."
                    }
                    className="pl-12 h-12 bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus-visible:ring-indigo-500 focus-visible:border-indigo-500 rounded-xl shadow-xs transition-all text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto shrink-0 h-12 px-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-200 cursor-pointer transition-all font-bold"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      {isZh ? "正在搜索..." : "Đang tìm kiếm..."}
                    </>
                  ) : (
                    <>
                      <Search className="h-5 w-5 mr-2" />
                      {isZh ? "搜索" : "Tìm kiếm"}
                    </>
                  )}
                </Button>
              </form>
            </div>

            {/* Results Toolbar with  Sorting */}
            <section className="space-y-4">
              {pageName && (
                <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-indigo-50/90 border border-indigo-200 text-indigo-950 text-xs shadow-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Store className="size-4 text-indigo-600 shrink-0" />
                    <span className="font-semibold text-slate-600 shrink-0">
                      {isZh ? "当前筛选主页:" : "Đang lọc theo Fanpage:"}
                    </span>
                    <span className="font-black text-indigo-900 bg-white px-2.5 py-1 rounded-xl border border-indigo-200 truncate">
                      {pageName}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setPageName("");
                      setCurrentPage(1);
                      if (typeof window !== "undefined") {
                        const url = new URL(window.location.href);
                        url.searchParams.delete("page_name");
                        url.searchParams.delete("page");
                        window.history.pushState({}, "", url.toString());
                      }
                      executeSearchRef.current?.(false, { pageName: "", page: 1 });
                    }}
                    className="h-8 text-xs font-bold rounded-xl bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 border-indigo-300 shrink-0 cursor-pointer shadow-2xs transition-colors"
                  >
                    {isZh ? "← 返回全部广告" : "← Quay về tất cả Ads"}
                  </Button>
                </div>
              )}

              <AdsSpyResultsToolbar
                title={isZh ? "Facebook 广告资料库" : "Thư viện Facebook Ads"}
                subtitle={
                  isZh
                    ? "研究并发现正在爆发销量的 Facebook 与 Instagram 广告活动"
                    : "Nghiên cứu & Khám phá các chiến dịch quảng cáo Facebook, Instagram bùng nổ doanh số"
                }
                count={results.length}
                total={totalCount}
                currentPage={currentPage}
                totalPages={visibleTotalPages}
                isLoading={loading}
                hideTotalCount={!selectedPreset && activeFilterCount === 0 && !initialText}
                activeChips={activeChips}
                onClearAll={handleClearAllFilters}
              >
                {/* Sort Controller */}
                <div className="flex items-center gap-2">
                  <Select
                    value={displaySortBy}
                    onValueChange={(val) => {
                      setSortBy(val);
                      setIsSortExplicit(true);
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs bg-white border-slate-200 text-slate-800 rounded-xl shadow-2xs font-medium w-[210px] sm:w-[230px] cursor-pointer hover:bg-slate-50 hover:border-slate-300 transition-colors">
                      <SelectValue placeholder={isZh ? "排序方式" : "Sắp xếp theo"} />
                    </SelectTrigger>
                    <SelectContent className="bg-white border-slate-200 text-slate-800 text-xs shadow-xl">
                      {(isZh ? SORT_OPTIONS_ZH : SORT_OPTIONS_VI).map((opt) => (
                        <SelectItem
                          key={opt.value}
                          value={opt.value}
                          className="text-xs cursor-pointer"
                          onPointerUp={() => {
                            // Chọn lại đúng giá trị đang hiển thị (vd bấm
                            // "Mới xuất bản nhất" khi untouched) không kích
                            // hoạt onValueChange; vẫn phải ghi nhận explicit
                            // để gõ từ khóa sau đó không tự đổi sang relevance.
                            // Dùng pointerUp/keyDown vì Radix đóng dropdown
                            // ngay khi chọn, onClick có thể không còn fire.
                            setSortBy(opt.value);
                            setIsSortExplicit(true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              setSortBy(opt.value);
                              setIsSortExplicit(true);
                            }
                          }}
                        >
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      // Đảo thứ tự của sort đang hiển thị (có thể là
                      // relevance suy ra khi untouched + có từ khóa), không
                      // nhảy về sortBy state cũ.
                      setSortBy(displaySortBy);
                      setSortOrder((prev) => (prev === -1 ? 1 : -1));
                      setIsSortExplicit(true);
                    }}
                    title={
                      sortOrder === -1
                        ? isZh
                          ? "排序：降序"
                          : "Thứ tự: Giảm dần"
                        : isZh
                          ? "排序：升序"
                          : "Thứ tự: Tăng dần"
                    }
                    className="h-9 px-3 rounded-xl border-slate-200 bg-white hover:bg-slate-100 hover:border-slate-300 hover:text-slate-900 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5 mr-1 text-slate-500" />
                    {sortOrder === -1 ? (isZh ? "降序" : "Giảm dần") : (isZh ? "升序" : "Tăng dần")}
                  </Button>
                  {!isPreview && <ExportExcelButton endpoint="/api/export/ads" params={(() => { const p = new URLSearchParams(); const text = (searchQueryRef.current?.value || searchText || "").trim().slice(0,100); if (text) p.set("text", text); if (selectedPreset) p.set("filter", selectedPreset); if (selectedCountry) p.set("country", selectedCountry); if (selectedIndustry) p.set("industry", selectedIndustry); if (isActive) p.set("is_active", isActive); if (pageName.trim()) p.set("page_name", pageName.trim()); if (domain.trim()) p.set("domain", domain.trim()); if (publicDateFrom.trim()) p.set("date_from", publicDateFrom.trim()); if (publicDateTo.trim()) p.set("date_to", publicDateTo.trim()); if (selectedSpends.length) p.set("estimated_spend", selectedSpends.join(",")); if (scalingLevel && scalingLevel !== "ALL") p.set("scaling_level", scalingLevel); const sd = resolveClientSort({ text, sortBy, sortOrder, isSortExplicit, preset: selectedPreset }); if (sd.sortBy) { p.set("sort_by", sd.sortBy); p.set("sort_order", String(sd.sortOrder)); } return p; })()} />}
                </div>
              </AdsSpyResultsToolbar>

              <AdsReferenceNote />

              {loading && results.length === 0 ? (
                <div className="mt-4">
                  <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 6 }).map((_, idx) => (
                      <FacebookAdCardSkeleton key={idx} />
                    ))}
                  </div>
                </div>
              ) : (
                <div className={`mt-4 relative ${loading ? "opacity-70" : ""}`} aria-busy={loading}>
                  {loading && results.length > 0 && (
                    <div className="absolute right-3 top-3 z-20 inline-flex items-center gap-2 rounded-full bg-slate-950/85 px-3 py-1.5 text-xs font-bold text-white">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {isZh ? "正在更新…" : "Đang cập nhật…"}
                    </div>
                  )}
                  {results.length === 0 ? (
                    <Card className="border border-slate-200 bg-white shadow-sm rounded-2xl mt-4">
                      <div className="p-10 sm:p-14 text-center max-w-md mx-auto">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 mx-auto mb-4">
                          <Search className="h-8 w-8" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">
                          {isZh ? "暂无搜索结果" : "Chưa có kết quả tìm kiếm"}
                        </h3>
                        <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                          {isZh
                            ? "请尝试选择投放策略（新上线广告、准备放量）或调整关键词及国家/地区筛选器以查看更多广告。"
                            : "Thử chọn chiến lược (Ads mới lên, Sẵn sàng Scale) hoặc thay đổi từ khóa/bộ lọc quốc gia để tìm thêm quảng cáo."}
                        </p>
                      </div>
                    </Card>
                  ) : (
                    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                      {results.map((ad, idx) => (
                        <FacebookAdCard
                          key={ad.ad_archive_id || ad._id || ad.id || idx}
                          ad={ad}
                          priority={idx < 6}
                          onClick={() => (isPreview ? router.push(loginHref) : handleAdClick(ad))}
                          onFilterByPage={isPreview ? undefined : handleFilterByPage}
                        />
                      ))}
                    </div>
                  )}

                  {/* Server-Side Pagination Controller */}
                  {!isPreview && visibleTotalPages > 1 && (
                    <div className="flex flex-col justify-center items-center gap-3 mt-10 pt-6 border-t border-slate-200/80">
                      <div className="flex items-center gap-1.5 flex-wrap justify-center">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={currentPage === 1 || loading}
                          onClick={() => handlePageChange(currentPage - 1)}
                          className="h-10 px-3 sm:px-4 cursor-pointer bg-white border-slate-200 text-slate-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-600 rounded-xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
                          title={isZh ? "返回上一页" : "Về trang trước đó"}
                        >
                          <ChevronLeft className="h-4 w-4 mr-1" />
                          <span className="hidden sm:inline">{isZh ? "上一页" : "Trang trước"}</span>
                          <span className="sm:hidden">{isZh ? "上页" : "Trước"}</span>
                        </Button>

                        {/* Page Numbers for Tablet & Desktop */}
                        <div className="hidden md:flex items-center gap-1">
                          {getPageNumbers(Math.min(currentPage, visibleTotalPages), visibleTotalPages).map((p, idx) => {
                            if (p === "...") {
                              return (
                                <span
                                  key={`ellipsis-${idx}`}
                                  className="px-2 text-slate-400 select-none text-xs font-bold"
                                >
                                  •••
                                </span>
                              );
                            }
                            const pageNum = p as number;
                            const isActive = pageNum === currentPage;
                            return (
                              <button
                                key={`page-${pageNum}`}
                                type="button"
                                disabled={loading}
                                onClick={() => handlePageChange(pageNum)}
                                className={`h-10 min-w-10 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${isActive
                                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200 scale-105"
                                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                                  } disabled:opacity-60 disabled:cursor-not-allowed`}
                                aria-current={isActive ? "page" : undefined}
                              >
                                {pageNum}
                              </button>
                            );
                          })}
                        </div>

                        {/* Summary badge on Mobile */}
                        <span className="md:hidden text-xs font-bold text-slate-700 bg-white border border-slate-200 px-3.5 py-2.5 rounded-xl shadow-2xs">
                          {isZh ? `第 ${currentPage} / ${visibleTotalPages} 页` : `Trang ${currentPage} / ${visibleTotalPages}`}
                        </span>

                        <Button
                          variant="outline"
                          size="sm"
                          disabled={currentPage >= visibleTotalPages || loading}
                          onClick={() => handlePageChange(currentPage + 1)}
                          className="h-10 px-3 sm:px-4 cursor-pointer bg-white border-slate-200 text-slate-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-600 rounded-xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
                          title={isZh ? "前往下一页" : "Sang trang kế tiếp"}
                        >
                          <span className="hidden sm:inline">{isZh ? "下一页" : "Trang sau"}</span>
                          <span className="sm:hidden">{isZh ? "下页" : "Sau"}</span>
                          <ChevronRight className="h-4 w-4 ml-1" />
                        </Button>
                      </div>
                      {totalPages > MAX_SEARCH_PAGES && (
                        <p className="text-xs text-slate-500 text-center">
                          {isZh
                            ? `最多显示前 ${MAX_SEARCH_PAGES} 页（共 ${totalPages.toLocaleString("vi-VN")} 页）— 缩小筛选范围可查看更深的结果。`
                            : `Hiển thị tối đa ${MAX_SEARCH_PAGES} trang đầu (tổng ${totalPages.toLocaleString("vi-VN")} trang) — thu hẹp bộ lọc để xem kết quả sâu hơn.`}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Detail Info Modal View with exam_res.txt data */}
                  {selectedAd && (
                    <FacebookAdDetailModal
                      open={modalOpen}
                      onOpenChange={(open) => {
                        if (!open) {
                          if (typeof window !== "undefined" && window.history.state?.modalOpen) {
                            window.history.back();
                          }
                          setModalOpen(false);
                          setSelectedAd(null);
                          setDetailLoading(false);
                          setActiveAdId(null);
                          updateUrlParams({ adId: "" });
                        } else {
                          setModalOpen(true);
                        }
                      }}
                      ad={selectedAd}
                      loading={detailLoading}
                      onFilterByPage={handleFilterByPage}
                      onSelectAd={handleAdClick}
                    />
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Upgrade Modal on Quota Exceeded */}
      <UpgradeModal
        isOpen={isUpgradeModalOpen}
        onClose={closeUpgradeModal}
        quota={quota}
      />

      {/* Onboarding Personalization Modal */}
      {userId && (
        <OnboardingPersonalizationModal
          open={isOnboardingOpen}
          onOpenChange={setIsOnboardingOpen}
          userId={userId}
          initialPreferences={preferences}
          onCompleted={applyPreferencesDefaults}
          onSkipped={(updatedPrefs) => setPreferences(updatedPrefs)}
        />
      )}

      <footer className="border-t border-slate-200 py-8 mt-12 bg-white">
        <div className="container text-center text-sm text-slate-500">
          <p>© 2026 Ads Spy Tool. Dữ liệu phân tích quảng cáo chuyên sâu theo chuẩn .</p>
        </div>
      </footer>
    </div>
  );
}