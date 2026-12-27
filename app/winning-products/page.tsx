"use client";

import { useState, useEffect, useCallback, Suspense, useTransition, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Header } from "@/components/header";
import { useLanguage } from "@/contexts/language-context";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/winning-products/product-card";
import { ChinaProductCard } from "@/components/winning-products/china-product-card";
import { LockedProductSkeletonCard } from "@/components/winning-products/locked-product-card";
import { ProductGridSkeleton } from "@/components/winning-products/product-skeleton";
import { ProductDetailModal } from "@/components/winning-products/product-detail-modal";
import { LandingEditor } from "@/components/landing/landing-editor";
import { ChinaProductDetailModal } from "@/components/winning-products/china-product-detail-modal";
import { useAuth } from "@/contexts/auth-context";
import { useSearchQuota } from "@/hooks/use-search-quota";
import { SearchQuotaBadge } from "@/components/search-quota-badge";
import { isSubscriptionExpired, formatSubscriptionEndVi } from "@/lib/search-quota";
import { UpgradeModal } from "@/components/upgrade-modal";
import { Button } from "@/components/ui/button";
import { ExportExcelButton } from "@/components/export-excel-button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Flame,
  Trophy,
  Sparkles,
  Search,
  PackageSearch,
  RotateCcw,
  Lock,
  Zap,
  Globe,
  X,
  Play,
  ArrowRight,
  MessageCircle,
  MessageSquare,
  ArrowUpDown,
} from "lucide-react";
import { VideoTutorialModal } from "@/components/tutorials/video-tutorial-modal";
import type {
  WinningProduct,
  WinningProductSortOption,
  ChinaWinningProduct,
  ChinaProductSortOption,
} from "@/types/winning-product";

function WinningProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Subscription Quota Check
  const { user, loading: authLoading } = useAuth();
  const { isZh } = useLanguage();
  const {
    quota,
    loading: quotaLoading,
    isUpgradeModalOpen,
    openUpgradeModal,
    closeUpgradeModal,
  } = useSearchQuota("fb");

  const isUnlimited = Boolean(quota?.isUnlimited);
  const isCheckingAccess = authLoading || quotaLoading;

  // Main Category Tab: "ads" (Facebook Ads Winning) vs "china" (Hàng Win Trung Quốc)
  const [activeTab, setActiveTab] = useState<"ads" | "china">(() => {
    return searchParams.get("tab")?.toLowerCase() === "china" ? "china" : "ads";
  });

  // China Winning Products States
  const [chinaQuery, setChinaQuery] = useState("");
  const [chinaVnStatus, setChinaVnStatus] = useState<"ALL" | "NOT_IN_VN" | "IN_VN">("ALL");
  const [chinaSortBy, setChinaSortBy] = useState<ChinaProductSortOption>("sales_desc");
  const [chinaPage, setChinaPage] = useState(1);
  const [chinaProducts, setChinaProducts] = useState<ChinaWinningProduct[]>([]);
  const [chinaStats, setChinaStats] = useState({
    total: 0,
    not_in_vn_count: 0,
    in_vn_count: 0,
    in_vn_low_count: 0,
    unknown_vn_count: 0,
    high_repurchase_count: 0,
  });
  const [chinaTotal, setChinaTotal] = useState(0);
  const [chinaTotalPages, setChinaTotalPages] = useState(1);
  const [chinaLoading, setChinaLoading] = useState(false);
  const [selectedChinaProduct, setSelectedChinaProduct] = useState<ChinaWinningProduct | null>(null);
  const [chinaModalOpen, setChinaModalOpen] = useState(false);

  // Filter States
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") || "");
  const [marketFilter, setMarketFilter] = useState<"ALL" | "VN" | "TH" | "LA" | "GLOBAL">(() => {
    const raw = searchParams.get("market")?.toUpperCase();
    return raw === "VN" || raw === "TH" || raw === "LA" || raw === "GLOBAL" ? raw : "ALL";
  });
  const [platformFilter, setPlatformFilter] = useState<"ALL" | "LANDING" | "MESSENGER" | "WHATSAPP">(() => {
    const raw = searchParams.get("platform")?.toUpperCase();
    return raw === "LANDING" || raw === "MESSENGER" || raw === "WHATSAPP" ? raw : "ALL";
  });
  const [sortBy, setSortBy] = useState<WinningProductSortOption>(() => {
    const raw = searchParams.get("sort");
    return raw === "date_asc" ||
      raw === "price_desc" ||
      raw === "price_asc" ||
      raw === "ads_desc"
      ? (raw as WinningProductSortOption)
      : "date_desc";
  });
  const [page, setPage] = useState(() => parseInt(searchParams.get("page") || "1", 10) || 1);

  // Data States
  const [products, setProducts] = useState<WinningProduct[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    vn_count: 0,
    th_count: 0,
    la_count: 0,
    global_count: 0,
    landing_count: 0,
    messenger_count: 0,
    whatsapp_count: 0,
  });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasProductsRef = useRef(false);
  const hasChinaProductsRef = useRef(false);
  const [, startTransition] = useTransition();

  // Detail Modal State
  const [selectedProduct, setSelectedProduct] = useState<WinningProduct | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [landingProduct, setLandingProduct] = useState<{
    id?: string;
    title: string;
    thumbnail?: string | null;
    thumbnail_r2?: string | null;
  } | null>(null);

  // Trigger Upgrade Modal with Toast Notice
  const handleLockedAction = useCallback((customMsg?: string) => {
    toast.info(customMsg || (isZh ? "请升级至 Unlimited 套餐以解锁此功能！" : "Vui lòng nâng cấp lên gói Unlimited để mở khóa tính năng này!"), {
      action: {
        label: isZh ? "升级" : "Nâng cấp",
        onClick: () => openUpgradeModal(),
      },
    });
    openUpgradeModal();
  }, [openUpgradeModal]);

  // Fetch products from API (Cached Google Sheets data)
  const fetchProducts = useCallback(async (
    qVal: string,
    mVal: "ALL" | "VN" | "TH" | "LA" | "GLOBAL",
    pVal: "ALL" | "LANDING" | "MESSENGER" | "WHATSAPP",
    sortVal: WinningProductSortOption,
    pageVal: number
  ) => {
    if (hasProductsRef.current) setRefreshing(true);
    else setLoading(true);
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (mVal !== "ALL") params.set("market", mVal);
      if (pVal !== "ALL") params.set("platform", pVal);
      if (sortVal !== "date_desc") params.set("sort", sortVal);
      if (pageVal > 1) params.set("page", String(pageVal));
      params.set("limit", "24");

      const res = await fetch(`/api/products/search?${params.toString()}`, { cache: "no-store", credentials: "same-origin" });
      const json = await res.json();

      if (json?.success && Array.isArray(json?.data)) {
        hasProductsRef.current = json.data.length > 0 || hasProductsRef.current;
        setProducts(json.data);
        if (json.pagination) {
          setTotal(json.pagination.total);
          setTotalPages(json.pagination.pages || 1);
        }
        if (json.stats) {
          setStats(json.stats);
        }
      } else if (!hasProductsRef.current) {
        setProducts([]);
        setTotal(0);
        setTotalPages(1);
      }
    } catch (err) {
      console.error("Error loading winning products:", err);
      if (!hasProductsRef.current) setProducts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Fetch China Winning Products from internal API
  const fetchChinaProducts = useCallback(async (
    qVal: string,
    vnVal: "ALL" | "NOT_IN_VN" | "IN_VN",
    sortVal: ChinaProductSortOption,
    pageVal: number
  ) => {
    if (hasChinaProductsRef.current) setRefreshing(true);
    else setChinaLoading(true);
    try {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set("q", qVal.trim());
      if (vnVal !== "ALL") params.set("vnStatus", vnVal);
      if (sortVal !== "sales_desc") params.set("sort", sortVal);
      if (pageVal > 1) params.set("page", String(pageVal));
      params.set("limit", "24");

      const res = await fetch(`/api/products/china?${params.toString()}`, { cache: "no-store", credentials: "same-origin" });
      const json = await res.json();

      if (json?.success && Array.isArray(json?.data)) {
        hasChinaProductsRef.current = json.data.length > 0 || hasChinaProductsRef.current;
        setChinaProducts(json.data);
        if (json.pagination) {
          setChinaTotal(json.pagination.total);
          setChinaTotalPages(json.pagination.pages || 1);
        }
        if (json.stats) {
          setChinaStats(json.stats);
        }
      } else if (!hasChinaProductsRef.current) {
        setChinaProducts([]);
        setChinaTotal(0);
        setChinaTotalPages(1);
      }
    } catch (err) {
      console.error("Error loading china winning products:", err);
      if (!hasChinaProductsRef.current) setChinaProducts([]);
    } finally {
      setChinaLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Sync state to URL and fetch on change
  useEffect(() => {
    if (activeTab === "china") {
      fetchChinaProducts(chinaQuery, chinaVnStatus, chinaSortBy, chinaPage);
      const params = new URLSearchParams();
      params.set("tab", "china");
      if (chinaQuery.trim()) params.set("q", chinaQuery.trim());
      if (chinaVnStatus !== "ALL") params.set("vnStatus", chinaVnStatus);
      if (chinaSortBy !== "sales_desc") params.set("sort", chinaSortBy);
      if (chinaPage > 1) params.set("page", String(chinaPage));
      window.history.replaceState(null, "", `/winning-products?${params.toString()}`);
      return;
    }

    fetchProducts(searchQuery, marketFilter, platformFilter, sortBy, page);

    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (marketFilter !== "ALL") params.set("market", marketFilter);
    if (platformFilter !== "ALL") params.set("platform", platformFilter);
    if (sortBy !== "date_desc") params.set("sort", sortBy);
    if (page > 1) params.set("page", String(page));

    const newUrl = params.toString() ? `/winning-products?${params.toString()}` : `/winning-products`;
    window.history.replaceState(null, "", newUrl);
  }, [
    activeTab,
    searchQuery,
    marketFilter,
    platformFilter,
    sortBy,
    page,
    fetchProducts,
    chinaQuery,
    chinaVnStatus,
    chinaSortBy,
    chinaPage,
    fetchChinaProducts,
  ]);

  const handleSelectProduct = (product: WinningProduct) => {
    setSelectedProduct(product);
    setModalOpen(true);
  };

  const handleMarketChange = (m: "ALL" | "VN" | "TH" | "LA" | "GLOBAL") => {
    startTransition(() => {
      setMarketFilter(m);
      setPage(1);
    });
  };

  const handlePlatformChange = (p: "ALL" | "LANDING" | "MESSENGER" | "WHATSAPP") => {
    startTransition(() => {
      setPlatformFilter(p);
      setPage(1);
    });
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setMarketFilter("ALL");
    setPlatformFilter("ALL");
    setSortBy("date_desc");
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500 selection:text-white flex flex-col justify-between">
      <Header />

      <main className="flex-1" aria-busy={refreshing}>
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 py-12 md:py-16 text-white border-b border-slate-800">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-indigo-500/20 via-transparent to-transparent pointer-events-none" />

          <div className="container relative z-10 mx-auto px-4 max-w-6xl">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 border border-indigo-400/30 px-3.5 py-1 text-xs font-bold text-indigo-300 uppercase tracking-wider backdrop-blur-sm">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>{isZh ? "爆款产品库 (Winning Products)" : "Kho Sản Phẩm Chiến Thắng (Winning Products)"}</span>
                </div>

                <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white leading-tight">
                  {isZh ? "正在猛烈投放的" : "Sản Phẩm Đang"}{" "}
                  <span className="bg-gradient-to-r from-amber-300 via-rose-300 to-indigo-300 bg-clip-text text-transparent">
                    {isZh ? "爆款产品" : "Vít Camp Mạnh Nhất"}
                  </span>
                </h1>

                <p className="text-sm md:text-base text-slate-300 leading-relaxed">
                  {isZh ? "数据提取自 Meta 广告库，包含售价、在投广告数、投放时长以及竞争对手落地页直达链接。" : "Dữ liệu trích xuất từ Meta Ads Library, kèm giá bán, số ads chạy, thời gian chạy và liên kết trực tiếp tới trang đích đối thủ."}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <SearchQuotaBadge
                    quota={quota}
                    loading={isCheckingAccess}
                    onUpgradeClick={() =>
                      handleLockedAction((isZh ? "升级 Unlimited 套餐以解锁全部爆款产品库！" : "Nâng cấp gói Unlimited để mở khóa toàn bộ kho Winning Products!"))
                    }
                  />

                  <VideoTutorialModal
                    initialVideoId="tim-hieu-winning-product"
                    triggerButton={
                      <button
                        type="button"
                        className="group inline-flex items-center gap-2.5 min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold text-slate-950 bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 hover:from-amber-200 hover:to-orange-300 shadow-lg shadow-amber-500/25 border border-amber-200/80 transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 cursor-pointer"
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-950 text-amber-300 group-hover:scale-110 transition-transform">
                          <Play className="h-3 w-3 fill-amber-300 ml-0.5" />
                        </span>
                        <span>{isZh ? "爆款产品使用教程" : "Hướng Dẫn Tìm Hiểu Winning Product"}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-950/15 text-slate-950 border border-slate-950/15">
                          Video
                        </span>
                      </button>
                    }
                  />

                  <VideoTutorialModal
                    initialVideoId="tao-landing-page"
                    triggerButton={
                      <button
                        type="button"
                        className="group inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-bold text-white bg-indigo-600/90 hover:bg-indigo-500 shadow-lg shadow-indigo-600/25 border border-indigo-400/40 transition-all duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 cursor-pointer"
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-white group-hover:scale-110 transition-transform">
                          <Play className="h-3 w-3 fill-white ml-0.5" />
                        </span>
                        <span>{isZh ? "落地页制作教程" : "Hướng Dẫn Tạo Landing Page"}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/15 text-indigo-100 border border-white/20">
                          {isZh ? "新" : "Mới"}
                        </span>
                      </button>
                    }
                  />
                </div>
              </div>

              {/* Stats Counters */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 bg-white/5 border border-white/10 p-3 sm:p-4 rounded-3xl backdrop-blur-md">
                <button
                  type="button"
                  onClick={!isUnlimited ? () => handleLockedAction((isZh ? "使用 Unlimited 套餐解锁全部爆款产品！" : "Mở khóa toàn bộ sản phẩm chiến thắng với gói Unlimited!")) : undefined}
                  className={`px-3 py-2 rounded-2xl bg-white/5 border border-white/10 text-center transition-all ${
                    !isUnlimited ? "hover:bg-white/10 cursor-pointer group" : ""
                  }`}
                  title={!isUnlimited ? (isZh ? "升级以解锁全部产品" : "Nâng cấp để mở khóa toàn bộ sản phẩm") : undefined}
                >
                  <div className="flex items-center justify-center gap-1">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">{isZh ? "爆款总数" : "Tổng SP Win"}</p>
                    {!isUnlimited && <Lock className="h-2.5 w-2.5 text-amber-400 group-hover:scale-110 transition-transform" />}
                  </div>
                  <div className="flex items-center justify-center gap-1">
                    <p className="text-xl font-black text-amber-300">{stats.total || "—"}</p>
                    {!isUnlimited && <Lock className="h-3.5 w-3.5 text-amber-400" />}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={!isUnlimited ? () => handleLockedAction((isZh ? "使用 Unlimited 套餐解锁全部越南产品！" : "Mở khóa toàn bộ sản phẩm Việt Nam với gói Unlimited!")) : undefined}
                  className={`px-3 py-2 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-center transition-all ${
                    !isUnlimited ? "hover:bg-rose-500/20 cursor-pointer group" : ""
                  }`}
                  title={!isUnlimited ? (isZh ? "升级以解锁全部产品" : "Nâng cấp để mở khóa toàn bộ sản phẩm") : undefined}
                >
                  <div className="flex items-center justify-center gap-1">
                    <p className="text-[10px] uppercase font-bold text-rose-300 tracking-wider">{isZh ? "🇻🇳 越南" : "🇻🇳 Việt Nam"}</p>
                    {!isUnlimited && <Lock className="h-2.5 w-2.5 text-rose-300 group-hover:scale-110 transition-transform" />}
                  </div>
                  <div className="flex items-center justify-center gap-1">
                    <p className="text-xl font-black text-rose-400">{stats.vn_count || "55"}</p>
                    {!isUnlimited && <Lock className="h-3.5 w-3.5 text-rose-300" />}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={!isUnlimited ? () => handleLockedAction((isZh ? "使用 Unlimited 套餐解锁全部国际产品！" : "Mở khóa toàn bộ sản phẩm Quốc tế với gói Unlimited!")) : undefined}
                  className={`px-3 py-2 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-center transition-all ${
                    !isUnlimited ? "hover:bg-sky-500/20 cursor-pointer group" : ""
                  }`}
                  title={!isUnlimited ? (isZh ? "升级以解锁全部产品" : "Nâng cấp để mở khóa toàn bộ sản phẩm") : undefined}
                >
                  <div className="flex items-center justify-center gap-1">
                    <p className="text-[10px] uppercase font-bold text-sky-300 tracking-wider">{isZh ? "🌐 国际" : "🌐 Quốc Tế"}</p>
                    {!isUnlimited && <Lock className="h-2.5 w-2.5 text-sky-300 group-hover:scale-110 transition-transform" />}
                  </div>
                  <div className="flex items-center justify-center gap-1">
                    <p className="text-xl font-black text-sky-400">{stats.global_count || "33"}</p>
                    {!isUnlimited && <Lock className="h-3.5 w-3.5 text-sky-300" />}
                  </div>
                </button>

                {/* Counter Landing Page */}
                <button
                  type="button"
                  onClick={() => handlePlatformChange("LANDING")}
                  className={`px-3 py-2 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-center transition-all cursor-pointer hover:bg-indigo-500/25 ${
                    platformFilter === "LANDING" ? "ring-2 ring-indigo-400" : ""
                  }`}
                  title={isZh ? "筛选落地页投放产品" : "Lọc sản phẩm chạy Landing Page"}
                >
                  <div className="flex items-center justify-center gap-1">
                    <p className="text-[10px] uppercase font-bold text-indigo-300 tracking-wider">🌐 Landing</p>
                  </div>
                  <p className="text-xl font-black text-indigo-300">{stats.landing_count || 0}</p>
                </button>

                {/* Counter Mess tin nhắn */}
                <button
                  type="button"
                  onClick={() => handlePlatformChange("MESSENGER")}
                  className={`px-3 py-2 rounded-2xl bg-blue-500/15 border border-blue-500/30 text-center transition-all cursor-pointer hover:bg-blue-500/25 ${
                    platformFilter === "MESSENGER" ? "ring-2 ring-blue-400" : ""
                  }`}
                  title={isZh ? "筛选私信投放产品" : "Lọc sản phẩm chạy Mess tin nhắn"}
                >
                  <div className="flex items-center justify-center gap-1">
                    <p className="text-[10px] uppercase font-bold text-blue-300 tracking-wider">💬 Mess</p>
                  </div>
                  <p className="text-xl font-black text-blue-300">{stats.messenger_count || 0}</p>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Content Section */}
        <section className="container py-8 md:py-12 mx-auto px-4 max-w-6xl">
          {/* Access Checking Skeleton */}
          {isCheckingAccess ? (
            <div className="space-y-6">
              <div className="h-12 w-64 bg-slate-200 rounded-xl animate-pulse" />
              <ProductGridSkeleton count={6} />
            </div>
          ) : (
            <div className="space-y-6">
              {!isUnlimited && quota.subscriptionEnd && isSubscriptionExpired(quota.subscriptionEnd) && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm text-rose-900">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-rose-600 shrink-0" />
                    <span>
                      <strong>{isZh ? "您的 Unlimited 套餐已于" : "Gói Unlimited của bạn đã hết hạn ngày"} {formatSubscriptionEndVi(quota.subscriptionEnd)}{isZh ? " 到期。" : "."}</strong>{" "}
                      {isZh ? "爆款产品库目前已暂时锁定。" : "Kho Winning Products hiện đang tạm khóa."}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      handleLockedAction((isZh ? "续费 Unlimited 套餐以重新解锁全部爆款产品库！" : "Gia hạn gói Unlimited để mở khóa lại toàn bộ kho Winning Products!"))
                    }
                    className="h-8 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    {isZh ? "立即续费" : "Gia hạn ngay"}
                  </Button>
                </div>
              )}

              {/* Top-Level Category Tab Switcher */}
              <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-slate-200/70 border border-slate-200 w-full">
                <button
                  type="button"
                  onClick={() => setActiveTab("ads")}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    activeTab === "ads"
                      ? "bg-white text-slate-950 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Trophy className="h-4 w-4 text-amber-500" />
                  <span>Hàng Win Facebook Ads</span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {stats.total || "—"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("china")}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    activeTab === "china"
                      ? "bg-slate-900 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>{isZh ? "🇨🇳 中国爆款" : "🇨🇳 Hàng Win Trung Quốc"}</span>
                  <span
                    className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${
                      activeTab === "china"
                        ? "bg-white/20 text-white"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {chinaStats.total > 0 ? chinaStats.total : isZh ? "新" : "Mới"}
                  </span>
                </button>
              <ExportExcelButton endpoint="/api/export/winning" className="ml-auto" params={(() => { const p = new URLSearchParams(); if (activeTab === "china") { p.set("type", "china"); if (chinaQuery.trim()) p.set("q", chinaQuery.trim()); if (chinaVnStatus !== "ALL") p.set("vnStatus", chinaVnStatus); p.set("sort", chinaSortBy); } else { if (searchQuery.trim()) p.set("q", searchQuery.trim()); if (marketFilter !== "ALL") p.set("market", marketFilter); if (platformFilter !== "ALL") p.set("platform", platformFilter); p.set("sort", sortBy); } return p; })()} />
              </div>

              {activeTab === "china" ? (
                <div className="space-y-6">
                  {/* China Winning Products Filter Toolbar */}
                  <div className="p-4 sm:p-5 rounded-3xl border border-slate-200/90 bg-white shadow-xs space-y-4">
                    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 border border-slate-200/80 overflow-x-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setChinaVnStatus("ALL");
                            setChinaPage(1);
                          }}
                          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                            chinaVnStatus === "ALL"
                              ? "bg-white text-slate-950 shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <span>{isZh ? "全部中国爆款" : "Tất cả hàng Win TQ"}</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                            {chinaStats.total || chinaTotal}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setChinaVnStatus("NOT_IN_VN");
                            setChinaPage(1);
                          }}
                          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                            chinaVnStatus === "NOT_IN_VN"
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <span>{isZh ? "✨ 越南未售" : "✨ Chưa bán ở VN"}</span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                              chinaVnStatus === "NOT_IN_VN"
                                ? "bg-white/20 text-white"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {chinaStats.not_in_vn_count}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setChinaVnStatus("IN_VN");
                            setChinaPage(1);
                          }}
                          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                            chinaVnStatus === "IN_VN"
                              ? "bg-amber-500 text-white shadow-xs"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <span>{isZh ? "🔥 越南已售" : "🔥 Đã có ở VN"}</span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                              chinaVnStatus === "IN_VN"
                                ? "bg-white/20 text-white"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {chinaStats.in_vn_count}
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2 justify-end text-xs text-slate-500">
                        {isUnlimited ? (
                          <span className="font-semibold">
                            {isZh ? "显示" : "Hiển thị"} <strong>{chinaTotal}</strong> {isZh ? "个中国产品" : "sản phẩm TQ"}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleLockedAction(
                                (isZh ? "升级 Unlimited 套餐以解锁全部中国爆款库！" : "Nâng cấp gói Unlimited để mở khóa toàn bộ kho Hàng Win Trung Quốc!")
                              )
                            }
                            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-indigo-600 transition-colors cursor-pointer"
                          >
                            <span>
                              {isZh ? "显示" : "Hiển thị"} <strong>1</strong> {isZh ? "/ 共" : "trong số"}{" "}
                              <strong>{chinaStats.total || chinaTotal}</strong> {isZh ? "个产品" : "sản phẩm"}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              <Lock className="h-3 w-3 text-amber-600" />
                              <span>{isZh ? "已锁定" : "Đã khóa"} {Math.max(0, (chinaStats.total || chinaTotal) - 1)} {isZh ? "个" : "SP"}</span>
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Search & Sort Row */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setChinaPage(1);
                        }}
                        className="relative flex-1"
                      >
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                        <Input
                          type="text"
                          value={chinaQuery}
                          onChange={(e) => {
                            setChinaQuery(e.target.value);
                            setChinaPage(1);
                          }}
                          placeholder={isZh ? "搜索中国爆款（如：捏捏乐、按摩、圣诞）..." : "Tìm kiếm sản phẩm Win Trung Quốc (vd: squishy, massage, giáng sinh)..."}
                          className="w-full h-11 pl-11 pr-10 rounded-2xl border-slate-200 bg-slate-50/60 focus:bg-white text-sm shadow-2xs transition-all"
                        />
                        {chinaQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setChinaQuery("");
                              setChinaPage(1);
                            }}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </form>

                      <div className="shrink-0">
                        <Select
                          value={chinaSortBy}
                          onValueChange={(val) => {
                            setChinaSortBy(val as ChinaProductSortOption);
                            setChinaPage(1);
                          }}
                        >
                          <SelectTrigger className="h-11 px-3.5 rounded-2xl border-slate-200 bg-slate-50/60 hover:bg-slate-100/80 text-xs sm:text-sm font-semibold text-slate-800 shadow-2xs gap-2 w-full sm:w-[240px] cursor-pointer">
                            <ArrowUpDown className="h-4 w-4 text-indigo-600 shrink-0" />
                            <SelectValue placeholder={isZh ? "排序方式" : "Sắp xếp theo"} />
                          </SelectTrigger>
                          <SelectContent className="rounded-2xl border-slate-200 shadow-lg bg-white z-50">
                            <SelectItem value="sales_desc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                              {isZh ? "🔥 中国销量：最高" : "🔥 Lượt bán TQ: Cao nhất"}
                            </SelectItem>
                            <SelectItem value="repurchase_desc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                              {isZh ? "🔁 复购率：最高" : "🔁 Tỷ lệ mua lại: Cao nhất"}
                            </SelectItem>
                            <SelectItem value="price_desc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                              {isZh ? "💎 越南售价：从高到低" : "💎 Giá bán VN: Cao đến thấp"}
                            </SelectItem>
                            <SelectItem value="price_asc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                              {isZh ? "🏷️ 越南售价：从低到高" : "🏷️ Giá bán VN: Thấp đến cao"}
                            </SelectItem>
                            <SelectItem value="date_desc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                              {isZh ? "📅 扫描日期：最新" : "📅 Ngày quét: Mới nhất"}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* China Product Grid */}
                  {chinaLoading && chinaProducts.length === 0 ? (
                    <ProductGridSkeleton count={12} />
                  ) : chinaProducts.length === 0 ? (
                    <Card className="p-12 text-center rounded-3xl border-dashed border-slate-200 bg-white shadow-2xs">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 mx-auto mb-4">
                        <PackageSearch className="h-8 w-8" />
                      </div>
                      <h3 className="text-base font-bold text-slate-900">
                        {isZh ? "未找到匹配的产品" : "Không tìm thấy sản phẩm phù hợp"}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto">
                        {isZh ? "请尝试清除关键词或切换其他筛选条件。" : "Hãy thử xóa từ khóa hoặc chuyển sang bộ lọc khác."}
                      </p>
                      <Button
                        type="button"
                        onClick={() => {
                          setChinaQuery("");
                          setChinaVnStatus("ALL");
                          setChinaSortBy("sales_desc");
                          setChinaPage(1);
                        }}
                        className="mt-5 h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{isZh ? "重置筛选" : "Đặt lại bộ lọc"}</span>
                      </Button>
                    </Card>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                      {isUnlimited ? (
                        chinaProducts.map((item) => (
                          <ChinaProductCard
                            key={item.id}
                            product={item}
                            onViewDetails={(p) => {
                              setSelectedChinaProduct(p);
                              setChinaModalOpen(true);
                            }}
                            onCreateLanding={setLandingProduct}
                          />
                        ))
                      ) : (
                        <>
                          {chinaProducts.length > 0 && (
                            <ChinaProductCard
                              key={chinaProducts[0].id}
                              product={chinaProducts[0]}
                              onViewDetails={(p) => {
                                setSelectedChinaProduct(p);
                                setChinaModalOpen(true);
                              }}
                              onCreateLanding={setLandingProduct}
                            />
                          )}
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <LockedProductSkeletonCard
                              key={`china-locked-${idx}`}
                              index={idx + 1}
                              onUpgrade={() =>
                                handleLockedAction(
                                  (isZh ? `使用 Unlimited 套餐解锁中国爆款 #${idx + 2}！` : `Mở khóa sản phẩm Win Trung Quốc #${idx + 2} với gói Unlimited!`)
                                )
                              }
                            />
                          ))}
                        </>
                      )}
                    </div>
                  )}

                  {/* Free User Upgrade Banner for China Tab */}
                  {!isUnlimited && chinaProducts.length > 0 && (
                    <div className="mt-8 p-6 sm:p-8 rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 text-white shadow-xl relative overflow-hidden">
                      <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
                        <div className="space-y-2 max-w-xl">
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/30 text-amber-300 text-xs font-bold">
                            <Lock className="h-3.5 w-3.5" />
                            <span>{isZh ? `解锁全部 ${chinaStats.total || chinaTotal} 个中国爆款` : `Mở khóa toàn bộ ${chinaStats.total || chinaTotal} Hàng Win Trung Quốc`}</span>
                          </div>
                          <h3 className="text-xl sm:text-2xl font-black text-white">
                            {isZh ? "您正在查看试用版（1 个产品）" : "Bạn đang xem bản dùng thử (1 sản phẩm)"}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            {isZh ? "升级至 Unlimited 套餐，查看全部中国爆款列表、复购率、进货价以及越南尚未销售的产品。" : "Nâng cấp lên gói Unlimited để xem toàn bộ danh sách hàng Win Trung Quốc, tỷ lệ mua lại, giá nhập và các sản phẩm chưa bán tại Việt Nam."}
                          </p>
                        </div>

                        <Button
                          type="button"
                          onClick={() =>
                            handleLockedAction(
                              (isZh ? "升级 Unlimited 套餐以解锁全部中国爆款库！" : "Nâng cấp gói Unlimited để mở khóa toàn bộ kho Hàng Win Trung Quốc!")
                            )
                          }
                          className="h-12 px-7 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/25 cursor-pointer shrink-0"
                        >
                          <Sparkles className="h-4 w-4 mr-2 text-slate-950 fill-slate-950" />
                          <span>{isZh ? "立即升级 Unlimited" : "Nâng cấp Unlimited ngay"}</span>
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Pagination for China Tab */}
                  {isUnlimited && chinaTotalPages > 1 && (
                    <div className="flex justify-center items-center gap-3 pt-6 pb-4">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={chinaPage <= 1}
                        onClick={() => setChinaPage(Math.max(chinaPage - 1, 1))}
                        className="h-9 px-4 rounded-xl border-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-40"
                      >
                        {isZh ? "上一页" : "Trang trước"}
                      </Button>
                      <span className="text-xs text-slate-600 font-semibold px-2">
                        Trang <strong className="text-slate-900">{chinaPage}</strong> / {chinaTotalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={chinaPage >= chinaTotalPages}
                        onClick={() => setChinaPage(Math.min(chinaPage + 1, chinaTotalPages))}
                        className="h-9 px-4 rounded-xl border-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-40"
                      >
                        {isZh ? "下一页" : "Trang sau"}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <>
              {/* Filter Toolbar: Market Tabs & Search Bar */}
              <div className="p-4 sm:p-5 rounded-3xl border border-slate-200/90 bg-white shadow-xs space-y-4">
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                  {/* Market Filter Tabs */}
                  <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 border border-slate-200/80 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => handleMarketChange("ALL")}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        marketFilter === "ALL"
                          ? "bg-white text-slate-950 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Sparkles className="h-4 w-4 text-amber-500" />
                      <span>{isZh ? "全部产品" : "Tất cả sản phẩm"}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 flex items-center gap-1">
                        {isUnlimited ? (
                          stats.total || total
                        ) : (
                          <>
                            <span>1 / {stats.total || total}</span>
                            <Lock className="h-2.5 w-2.5 text-amber-600" />
                          </>
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMarketChange("VN")}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        marketFilter === "VN"
                          ? "bg-rose-500 text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span>{isZh ? "🇻🇳 越南" : "🇻🇳 Việt Nam"}</span>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full flex items-center gap-1 ${
                        marketFilter === "VN" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}>
                        {isUnlimited ? (
                          stats.vn_count || 0
                        ) : (
                          <>
                            <span>{stats.vn_count || 0}</span>
                            <Lock className="h-2.5 w-2.5" />
                          </>
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMarketChange("TH")}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        marketFilter === "TH"
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span>🇹🇭 Thái Lan</span>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full flex items-center gap-1 ${
                        marketFilter === "TH" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}>
                        {isUnlimited ? (
                          stats.th_count || 0
                        ) : (
                          <>
                            <span>{stats.th_count || 0}</span>
                            <Lock className="h-2.5 w-2.5" />
                          </>
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMarketChange("LA")}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        marketFilter === "LA"
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span>🇱🇦 Lào</span>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full flex items-center gap-1 ${
                        marketFilter === "LA" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}>
                        {isUnlimited ? (
                          stats.la_count || 0
                        ) : (
                          <>
                            <span>{stats.la_count || 0}</span>
                            <Lock className="h-2.5 w-2.5" />
                          </>
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMarketChange("GLOBAL")}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        marketFilter === "GLOBAL"
                          ? "bg-sky-600 text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <span>{isZh ? "🌐 海外" : "🌐 Nước ngoài"}</span>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full flex items-center gap-1 ${
                        marketFilter === "GLOBAL" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}>
                        {isUnlimited ? (
                          stats.global_count || 0
                        ) : (
                          <>
                            <span>{stats.global_count || 0}</span>
                            <Lock className="h-2.5 w-2.5" />
                          </>
                        )}
                      </span>
                    </button>
                  </div>

                  {/* Active Count & Reset */}
                  <div className="flex items-center gap-2 justify-end text-xs text-slate-500">
                    {isUnlimited ? (
                      <span className="font-semibold">
                        {isZh ? "显示" : "Hiển thị"} <strong>{total}</strong> {isZh ? "个产品" : "sản phẩm"}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleLockedAction((isZh ? "升级 Unlimited 套餐以解锁全部爆款产品库！" : "Nâng cấp gói Unlimited để mở khóa toàn bộ kho sản phẩm chiến thắng!"))}
                        className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-indigo-600 transition-colors cursor-pointer group"
                      >
                        <span>{isZh ? "显示" : "Hiển thị"} <strong>1</strong> {isZh ? "/ 共" : "trong số"} <strong>{stats.total || total}</strong> {isZh ? "个产品" : "sản phẩm"}</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 group-hover:bg-amber-100">
                          <Lock className="h-3 w-3 text-amber-600" />
                          <span>{isZh ? "已锁定" : "Đã khóa"} {Math.max(0, (stats.total || total) - 1)} {isZh ? "个" : "SP"}</span>
                        </span>
                      </button>
                    )}
                    {(searchQuery || marketFilter !== "ALL" || platformFilter !== "ALL" || sortBy !== "date_desc") && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleResetFilters}
                        className="h-8 px-2.5 text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-xl cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5 mr-1" />
                        <span>{isZh ? "重置" : "Đặt lại"}</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Platform Filter Pills (Dạng chạy / Nền tảng) */}
                <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 border-t border-slate-100">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1 mr-1">
                    <span>{isZh ? "投放形式：" : "Dạng chạy:"}</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => handlePlatformChange("ALL")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      platformFilter === "ALL"
                        ? "bg-slate-900 text-white shadow-2xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                    }`}
                  >
                    <span>{isZh ? "全部" : "Tất cả"}</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                      platformFilter === "ALL" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                    }`}>
                      {stats.total || total}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlatformChange("LANDING")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      platformFilter === "LANDING"
                        ? "bg-indigo-600 text-white shadow-2xs"
                        : "bg-indigo-50/80 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/60"
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Landing Page</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                      platformFilter === "LANDING" ? "bg-white/20 text-white" : "bg-indigo-100 text-indigo-800"
                    }`}>
                      {stats.landing_count || 0}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlatformChange("MESSENGER")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      platformFilter === "MESSENGER"
                        ? "bg-blue-600 text-white shadow-2xs"
                        : "bg-blue-50/80 text-blue-700 hover:bg-blue-100 border border-blue-200/60"
                    }`}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{isZh ? "私信" : "Mess tin nhắn"}</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                      platformFilter === "MESSENGER" ? "bg-white/20 text-white" : "bg-blue-100 text-blue-800"
                    }`}>
                      {stats.messenger_count || 0}
                    </span>
                  </button>

                  {stats.whatsapp_count > 0 && (
                    <button
                      type="button"
                      onClick={() => handlePlatformChange("WHATSAPP")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        platformFilter === "WHATSAPP"
                          ? "bg-emerald-600 text-white shadow-2xs"
                          : "bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/60"
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                      <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                        platformFilter === "WHATSAPP" ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-800"
                      }`}>
                        {stats.whatsapp_count}
                      </span>
                    </button>
                  )}
                </div>

                {/* Search Bar Input & Sort Dropdown */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <form onSubmit={handleSearchSubmit} className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    <Input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={isZh ? "按产品名称、主页名称搜索..." : "Tìm kiếm theo tên sản phẩm, tên Fanpage..."}
                      className="w-full h-11 pl-11 pr-10 rounded-2xl border-slate-200 bg-slate-50/60 focus:bg-white text-sm shadow-2xs transition-all"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </form>

                  {/* Sort Selector */}
                  <div className="shrink-0">
                    <Select
                      value={sortBy}
                      onValueChange={(val) => {
                        startTransition(() => {
                          setSortBy(val as WinningProductSortOption);
                          setPage(1);
                        });
                      }}
                    >
                      <SelectTrigger className="h-11 px-3.5 rounded-2xl border-slate-200 bg-slate-50/60 hover:bg-slate-100/80 text-xs sm:text-sm font-semibold text-slate-800 shadow-2xs gap-2 w-full sm:w-[220px] cursor-pointer">
                        <ArrowUpDown className="h-4 w-4 text-indigo-600 shrink-0" />
                        <SelectValue placeholder={isZh ? "排序方式" : "Sắp xếp theo"} />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl border-slate-200 shadow-lg bg-white z-50">
                        <SelectItem value="date_desc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                          {isZh ? "📅 扫描日期：最新" : "📅 Ngày quét: Mới nhất"}
                        </SelectItem>
                        <SelectItem value="date_asc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                          {isZh ? "📅 扫描日期：最早" : "📅 Ngày quét: Cũ nhất"}
                        </SelectItem>
                        <SelectItem value="price_desc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                          {isZh ? "💎 价格：从高到低" : "💎 Giá: Cao đến thấp"}
                        </SelectItem>
                        <SelectItem value="price_asc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                          {isZh ? "🏷️ 价格：从低到高" : "🏷️ Giá: Thấp đến cao"}
                        </SelectItem>
                        <SelectItem value="ads_desc" className="rounded-xl text-xs sm:text-sm font-medium cursor-pointer">
                          {isZh ? "🔥 在投广告：最多" : "🔥 Ads chạy: Nhiều nhất"}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Product Grid / Loading / Empty */}
              {loading && products.length === 0 ? (
                <ProductGridSkeleton count={12} />
              ) : products.length === 0 ? (
                <Card className="p-12 text-center rounded-3xl border-dashed border-slate-200 bg-white shadow-2xs">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 mx-auto mb-4">
                    <PackageSearch className="h-8 w-8" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {isZh ? "未找到匹配的产品" : "Không tìm thấy sản phẩm phù hợp"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
                    {isZh ? `当前筛选中没有与关键词“${searchQuery}”匹配的产品。` : <>Không có sản phẩm nào khớp với từ khóa &quot;{searchQuery}&quot; trong bộ lọc hiện tại.</>}
                    {isZh ? "请尝试清除关键词或选择其他市场标签进行搜索。" : "Hãy thử xóa từ khóa hoặc chọn tab thị trường khác để tìm kiếm."}
                  </p>
                  <Button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-5 h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{isZh ? "查看全部产品" : "Xem tất cả sản phẩm"}</span>
                  </Button>
                </Card>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                  {isUnlimited ? (
                    products.map((product) => (
                      <ProductCard
                        key={product.id || product.title}
                        product={product}
                        onSelect={handleSelectProduct}
                        isUnlimited={isUnlimited}
                        onUpgrade={() => handleLockedAction((isZh ? "请升级 Unlimited 套餐以打开详情链接！" : "Vui lòng nâng cấp gói Unlimited để mở link xem chi tiết!"))}
                        onCreateLanding={setLandingProduct}
                      />
                    ))
                  ) : (
                    <>
                      {/* User Free: Chỉ hiện 1 product thật duy nhất */}
                      {products.length > 0 && (
                        <ProductCard
                          key={products[0].id || products[0].title}
                          product={products[0]}
                          onSelect={handleSelectProduct}
                          isUnlimited={isUnlimited}
                          onUpgrade={() => handleLockedAction((isZh ? "请升级 Unlimited 套餐以打开详情链接！" : "Vui lòng nâng cấp gói Unlimited để mở link xem chi tiết!"))}
                          onCreateLanding={setLandingProduct}
                        />
                      )}
                      {/* Các ad còn lại hiển thị dạng Skeleton với biểu tượng khóa */}
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <LockedProductSkeletonCard
                          key={`locked-skeleton-${idx}`}
                          index={idx + 1}
                          onUpgrade={() => handleLockedAction((isZh ? `使用 Unlimited 套餐解锁爆款产品 #${idx + 2}！` : `Mở khóa sản phẩm chiến thắng #${idx + 2} với gói Unlimited!`))}
                        />
                      ))}
                    </>
                  )}
                </div>
              )}

              {/* Free User Upgrade Banner */}
              {!isUnlimited && products.length > 0 && (
                <div className="mt-8 p-6 sm:p-8 rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 text-white shadow-xl relative overflow-hidden">
                  <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
                  <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
                    <div className="space-y-2 max-w-xl">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/30 text-amber-300 text-xs font-bold">
                        <Lock className="h-3.5 w-3.5" />
                        <span>{isZh ? `解锁全部 ${stats.total || "—"} 个爆款产品` : `Mở khóa toàn bộ ${stats.total || "—"} Sản Phẩm Chiến Thắng`}</span>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-black text-white">
                        {isZh ? "您正在查看试用版（1 个产品）" : "Bạn đang xem bản dùng thử (1 sản phẩm)"}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {isZh ? "升级至 Unlimited 套餐，解锁全部爆款产品列表、查看所有 Facebook 广告库链接并拆解竞争对手落地页。" : "Nâng cấp lên gói Unlimited để mở khóa toàn bộ danh sách sản phẩm chiến thắng, xem toàn bộ liên kết Facebook Ad Library và bóc tách Landing Page đối thủ."}
                      </p>
                    </div>

                    <Button
                      type="button"
                      onClick={() => handleLockedAction((isZh ? "升级 Unlimited 套餐以解锁全部爆款产品库！" : "Nâng cấp gói Unlimited để mở khóa toàn bộ kho sản phẩm chiến thắng!"))}
                      className="h-12 px-7 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black text-sm shadow-lg shadow-amber-500/25 hover:scale-105 active:scale-95 transition-all cursor-pointer shrink-0"
                    >
                      <Sparkles className="h-4 w-4 mr-2 text-slate-950 fill-slate-950" />
                      <span>{isZh ? "立即升级 Unlimited" : "Nâng cấp Unlimited ngay"}</span>
                    </Button>
                  </div>
                </div>
              )}

              {/* Pagination Controls - CHỈ HIỂN THỊ KHI IS_UNLIMITED */}
              {isUnlimited && totalPages > 1 && (
                <div className="flex justify-center items-center gap-3 pt-6 pb-4">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage(Math.max(page - 1, 1))}
                    className="h-9 px-4 rounded-xl border-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    {isZh ? "上一页" : "Trang trước"}
                  </Button>

                  <span className="text-xs text-slate-600 font-semibold px-2">
                    Trang <strong className="text-slate-900">{page}</strong> / {totalPages}
                  </span>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage(Math.min(page + 1, totalPages))}
                    className="h-9 px-4 rounded-xl border-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    {isZh ? "下一页" : "Trang sau"}
                  </Button>
                </div>
              )}
                </>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Product Detail Modal */}
      <ProductDetailModal
        key={selectedProduct?.id || "modal"}
        open={modalOpen}
        onOpenChange={setModalOpen}
        product={selectedProduct}
        isUnlimited={isUnlimited}
        onUpgrade={() => handleLockedAction((isZh ? "请升级 Unlimited 套餐以打开详情链接！" : "Vui lòng nâng cấp gói Unlimited để mở link xem chi tiết!"))}
      />

      {/* China Product Detail Modal */}
      <ChinaProductDetailModal
        product={selectedChinaProduct}
        open={chinaModalOpen}
        onOpenChange={setChinaModalOpen}
      />

      {/* Landing editor: client state thuần, không lưu DB. Chỉ điền field thật
          title + thumbnail/thumbnail_r2; giá đối thủ, win_reason (phân tích nội bộ)
          và category không tự điền vào landing của user. */}
      {landingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4 lg:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={isZh ? "创建落地页" : "Tạo landing page"}
          onClick={() => setLandingProduct(null)}
        >
          <div
            className="relative flex h-dvh w-full max-w-7xl flex-col overflow-hidden bg-white shadow-2xl sm:h-[92dvh] sm:rounded-2xl sm:border sm:border-slate-800/20"
            onClick={(e) => e.stopPropagation()}
          >
            <LandingEditor
              key={landingProduct.id || landingProduct.title}
              initialProduct={{
                title: landingProduct.title,
                imageUrl: landingProduct.thumbnail || null,
              }}
              initialImageFallbackUrl={landingProduct.thumbnail_r2 || null}
              onClose={() => setLandingProduct(null)}
            />
          </div>
        </div>
      )}

      {/* Upgrade Plan Modal */}
      <UpgradeModal
        isOpen={isUpgradeModalOpen}
        onClose={closeUpgradeModal}
        quota={quota}
      />

      <SiteFooter />
    </div>
  );
}

export default function WinningProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8">
          <div className="h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <WinningProductsContent />
    </Suspense>
  );
}
