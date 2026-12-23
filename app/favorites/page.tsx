"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/header";
import { VideoCard } from "@/components/video-card";
import { OfferCard } from "@/components/offer-card";
import { AffiliateCard } from "@/components/affiliate-card";
import { BrandCard } from "@/components/brand-card";
import { CompanyCard } from "@/components/company-card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Heart,
  Trash2,
  Video,
  DollarSign,
  Users,
  Building2,
  Building,
  LogIn,
  ArrowRight,
  Trophy,
} from "lucide-react";
import { useFavorites, addFavoriteChangeListener, removeFavoriteChangeListener } from "@/hooks/use-favorites";
import { VideoDetailModal } from "@/components/video-detail-modal";
import { BrandDetailModal } from "@/components/brand-detail-modal";
import { CompanyDetailModal } from "@/components/company-detail-modal";
import { FacebookAdCard } from "@/components/facebook-ad-card";
import { ProductCard } from "@/components/winning-products/product-card";
import { ChinaProductCard } from "@/components/winning-products/china-product-card";
import { ProductDetailModal } from "@/components/winning-products/product-detail-modal";
import { ChinaProductDetailModal } from "@/components/winning-products/china-product-detail-modal";
import type { WinningProduct, ChinaWinningProduct } from "@/types/winning-product";
import { useAuth } from "@/contexts/auth-context";
import { useSearchQuota } from "@/hooks/use-search-quota";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/contexts/language-context";
import {
  FavoriteType,
  FavoriteItem,
  FavoriteCountsByType,
  VideoFavoriteData,
  OfferFavoriteData,
  AffiliateFavoriteData,
  BrandFavoriteData,
  CompanyFavoriteData,
} from "@/lib/favorites";
import { toast } from "sonner";

export default function FavoritesPage() {
  const { isZh } = useLanguage();
  const [activeTab, setActiveTab] = useState<FavoriteType>("video");
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [counts, setCounts] = useState<FavoriteCountsByType & { facebook_ad: number; winning_product: number; [key: string]: number }>({
    video: 0,
    offer: 0,
    affiliate: 0,
    brand: 0,
    company: 0,
    facebook_ad: 0,
    winning_product: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [winStatuses, setWinStatuses] = useState<Record<string, "active" | "expired">>({});
  const [winFilter, setWinFilter] = useState<"all" | "active" | "expired">("all");
  const [selectedWinProduct, setSelectedWinProduct] = useState<WinningProduct | null>(null);
  const [selectedChinaWinProduct, setSelectedChinaWinProduct] = useState<ChinaWinningProduct | null>(null);

  const {
    getFavorites,
    getFavoritesCounts,
    clearFavoritesByType,
    refreshFavoriteStatus,
    loading: favoritesLoading,
  } = useFavorites();

  const { user, loading: authLoading } = useAuth();
  const { quota } = useSearchQuota("fb");
  const isUnlimited = Boolean(quota?.isUnlimited);

  // Load favorites and counts
  useEffect(() => {
    const loadData = async () => {
      if (!user) return;

      setIsLoading(true);

      // Load counts
      const countsData = await getFavoritesCounts();
      if (countsData) {
        setCounts(countsData as any);
      }

      // Load favorites for active tab
      const favoritesData = await getFavorites(activeTab);
      if (favoritesData) {
        setFavorites(favoritesData.favorites);
        if (activeTab === "winning_product" && favoritesData.favorites.length > 0) {
          try {
            const { data: sessionData } = await supabase.auth.getSession();
            const checkRes = await fetch("/api/products/check-win-status", {
              method: "POST",
              credentials: "same-origin",
              headers: {
                "Content-Type": "application/json",
                ...(sessionData.session?.access_token
                  ? { Authorization: `Bearer ${sessionData.session.access_token}` }
                  : {}),
              },
              body: JSON.stringify({
                items: favoritesData.favorites.map((fav) => ({
                  id: fav.id,
                  title: fav.item_data?.title || "",
                  product_kind: fav.item_data?.product_kind || "ads",
                  library_url: fav.item_data?.library_url || "",
                })),
              }),
            });
            const checkJson = await checkRes.json();
            if (checkJson?.success && checkJson.statuses) {
              setWinStatuses(checkJson.statuses);
            }
          } catch (err) {
            console.error("Failed to check winning product status:", err);
          }
        }
      }

      setIsLoading(false);
    };

    loadData();
  }, [activeTab, getFavorites, getFavoritesCounts, user]);

  // Lắng nghe sự kiện bỏ yêu thích ngay lập tức để xóa card khỏi danh sách không cần F5
  useEffect(() => {
    if (!user) return;

    const handleFavoriteChange = (type: FavoriteType, id: string, isFavorited: boolean) => {
      if (!isFavorited) {
        // Cập nhật ngay danh sách hiện tại nếu đang hiển thị tab này
        setFavorites((prev) =>
          prev.filter((fav) => !(fav.item_type === type && (fav.item_id === id || fav.id === id)))
        );
        // Giảm counter tức thì
        setCounts((prev) => ({
          ...prev,
          [type]: Math.max(0, (prev[type] || 0) - 1),
        }));
      } else {
        // Tăng counter tức thì
        setCounts((prev) => ({
          ...prev,
          [type]: (prev[type] || 0) + 1,
        }));
      }
    };

    addFavoriteChangeListener(handleFavoriteChange);
    return () => {
      removeFavoriteChangeListener(handleFavoriteChange);
    };
  }, [user]);

  const handleClearAll = async (type: FavoriteType) => {
    const success = await clearFavoritesByType(type);
    if (success) {
      setFavorites([]);
      setCounts((prev) => ({ ...prev, [type]: 0 }));
    }
  };

  const handleTabChange = (value: string) => {
    setActiveTab(value as FavoriteType);
  };

  // Selected items for detail modals
  const [selectedVideo, setSelectedVideo] = useState<any | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<any | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null
  );

  const renderFavoriteCards = () => {
    if (isLoading) {
      return (
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="flex gap-4">
                  <Skeleton className="h-20 w-32 rounded" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      );
    }

    if (favorites.length === 0) {
      const emptyConfig = {
        video: {
          icon: Video,
          title: isZh ? "暂无收藏的视频" : "Chưa có video yêu thích",
          description: isZh ? "前往 YouTube Ads 搜索页开始收藏视频" : "Bắt đầu lưu video từ trang Tìm kiếm Youtube Ads",
          actionText: isZh ? "浏览视频" : "Duyệt Video",
          actionUrl: "/mkt",
        },
        offer: {
          icon: DollarSign,
          title: isZh ? "暂无收藏的 Offer" : "Chưa có offer yêu thích",
          description: isZh ? "前往联盟广告搜索页收藏 Offer" : "Bắt đầu lưu offer từ trang Tìm kiếm Affiliate",
          actionText: isZh ? "浏览 Offer" : "Duyệt Offer",
          actionUrl: "/aff",
        },
        affiliate: {
          icon: Users,
          title: isZh ? "暂无收藏的 Affiliate" : "Chưa có affiliate yêu thích",
          description: isZh ? "前往联盟广告搜索页追踪 Affiliate" : "Bắt đầu theo dõi affiliate từ trang Tìm kiếm Affiliate",
          actionText: isZh ? "浏览 Affiliate" : "Duyệt Affiliate",
          actionUrl: "/aff",
        },
        brand: {
          icon: Building2,
          title: isZh ? "暂无收藏的品牌" : "Chưa có thương hiệu yêu thích",
          description: isZh ? "前往 YouTube Ads 搜索页开始收藏品牌" : "Bắt đầu lưu thương hiệu từ trang Tìm kiếm Youtube Ads",
          actionText: isZh ? "浏览品牌" : "Duyệt Thương hiệu",
          actionUrl: "/mkt",
        },
        company: {
          icon: Building,
          title: isZh ? "暂无收藏的企业" : "Chưa có doanh nghiệp yêu thích",
          description: isZh ? "前往 YouTube Ads 搜索页开始收藏企业" : "Bắt đầu lưu doanh nghiệp từ trang Tìm kiếm Youtube Ads",
          actionText: isZh ? "浏览企业" : "Duyệt Doanh nghiệp",
          actionUrl: "/mkt",
        },
        facebook_ad: {
          icon: Heart,
          title: isZh ? "暂无收藏的 Facebook 广告" : "Chưa có Facebook Ad yêu thích",
          description: isZh ? "前往 Facebook Ads 搜索页开始收藏广告" : "Bắt đầu lưu quảng cáo Facebook từ trang Facebook Ads Search",
          actionText: isZh ? "浏览 Facebook Ads" : "Duyệt Facebook Ads",
          actionUrl: "/facebook-ads-search",
        },
        winning_product: {
          icon: Trophy,
          title: isZh ? "暂无收藏的爆款产品" : "Chưa có sản phẩm Win yêu thích",
          description: isZh
            ? "从爆款产品库收藏潜力商品，随时追踪其是否仍在热卖"
            : "Lưu các sản phẩm tiềm năng từ Kho Sản Phẩm Win để theo dõi trạng thái còn Win hay đã hết Win",
          actionText: isZh ? "探索 Winning Products" : "Khám phá Winning Products",
          actionUrl: "/winning-products",
        },
      };

      const config = emptyConfig[activeTab];
      const IconComponent = config.icon;

      return (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <IconComponent className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold text-foreground">
              {config.title}
            </h3>
            <p className="mb-4 text-sm text-muted-foreground">
              {config.description}
            </p>
            <Button asChild className="cursor-pointer">
              <a href={config.actionUrl}>
                {config.actionText}
                <ArrowRight className="ml-2 h-4 w-4" />
              </a>
            </Button>
          </CardContent>
        </Card>
      );
    }

    const visibleFavorites =
      activeTab === "winning_product" && winFilter !== "all"
        ? favorites.filter((fav) => (winStatuses[fav.id] || "active") === winFilter)
        : favorites;

    return (
      <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {visibleFavorites.map((favorite) => {
          switch (favorite.item_type) {
            case "video": {
              const videoData = favorite.item_data as VideoFavoriteData;
              return (
                <VideoCard
                  key={favorite.id}
                  title={videoData.title}
                  channel={videoData.channel}
                  views={videoData.views}
                  ctr={videoData.ctr}
                  date={videoData.date}
                  thumbnail={videoData.thumbnail}
                  url={videoData.url}
                  ytVideoId={videoData.ytVideoId}
                  description={videoData.description}
                  duration={videoData.duration}
                  companyName={videoData.companyName}
                  onClick={() =>
                    setSelectedVideo({
                      title: videoData.title,
                      channel: videoData.channel,
                      views: videoData.views,
                      ctr: videoData.ctr,
                      date: videoData.date,
                      thumbnail: videoData.thumbnail,
                      url: videoData.url,
                      ytVideoId: videoData.ytVideoId || videoData.title,
                      description: videoData.description,
                      duration: videoData.duration,
                      companyName: videoData.companyName,
                    })
                  }
                />
              );
            }
            case "offer": {
              const offerData = favorite.item_data as OfferFavoriteData;
              return (
                <OfferCard
                  key={favorite.id}
                  name={offerData.name}
                  network={offerData.network}
                  vertical={offerData.vertical}
                  payout={offerData.payout}
                  epc={offerData.epc}
                  countries={offerData.countries}
                  totalVideos={offerData.totalVideos}
                />
              );
            }
            case "affiliate": {
              const affiliateData = favorite.item_data as AffiliateFavoriteData;
              return (
                <AffiliateCard
                  key={favorite.id}
                  name={affiliateData.name}
                  channelUrl={affiliateData.channelUrl}
                  totalVideos={affiliateData.totalVideos}
                  totalViews={affiliateData.totalViews}
                  successRate={affiliateData.successRate}
                  topOffers={affiliateData.topOffers}
                  avatar={affiliateData.avatar}
                />
              );
            }
            case "brand": {
              const brandData = favorite.item_data as BrandFavoriteData;
              return (
                <BrandCard
                  key={favorite.id}
                  brandId={favorite.item_id}
                  name={brandData.name || "Unknown Brand"}
                  description={brandData.description || ""}
                  logo={brandData.thumbnail || "/placeholder.svg"}
                  totalAds={brandData.totalCreatives || 0}
                  totalViews={String(brandData.totalViews || 0)}
                  totalSpend={brandData.totalSpend || 0}
                  activeMonths={1} // Default value since not stored in favorites
                  onClick={() => setSelectedBrand(String(favorite.item_id))}
                />
              );
            }
            case "company": {
              const companyData = favorite.item_data as CompanyFavoriteData;
              return (
                <CompanyCard
                  key={favorite.id}
                  name={companyData.name}
                  description={companyData.description}
                  legalName={companyData.legalName}
                  companyId={companyData.companyId}
                  isAffiliate={companyData.isAffiliate}
                  totalVideos={companyData.totalVideos}
                  totalSpend={companyData.totalSpend}
                  onClick={() => {
                    setSelectedCompany(companyData);
                    setSelectedCompanyId(
                      companyData.companyId
                        ? String(companyData.companyId)
                        : String(favorite.item_id)
                    );
                  }}
                />
              );
            }
            case "facebook_ad": {
              const adData = favorite.item_data;
              return (
                <div key={favorite.id} className="w-full">
                  <FacebookAdCard ad={adData} />
                </div>
              );
            }
            case "winning_product": {
              const prodData = favorite.item_data;
              const status = winStatuses[favorite.id] || "active";
              if (prodData?.product_kind === "china") {
                return (
                  <ChinaProductCard
                    key={favorite.id}
                    product={prodData as ChinaWinningProduct}
                    winStatus={status}
                    isLocked={!isUnlimited}
                    onLockedClick={() => {
                      window.location.href = "/pricing";
                    }}
                    onViewDetails={(p) => setSelectedChinaWinProduct(p)}
                  />
                );
              }
              return (
                <ProductCard
                  key={favorite.id}
                  product={prodData as WinningProduct}
                  winStatus={status}
                  isUnlimited={isUnlimited}
                  onUpgrade={() => {
                    window.location.href = "/pricing";
                  }}
                  onSelect={(p) => setSelectedWinProduct(p)}
                />
              );
            }
            default:
              return null;
          }
        })}
      </div>
    );
  };

  // Show login prompt if not authenticated
  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container py-8">
          <Card className="max-w-md mx-auto border-2">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-rose-600 text-white mb-4">
                <LogIn className="h-8 w-8" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-foreground">
                {isZh ? "登录以查看收藏" : "Đăng nhập để xem yêu thích"}
              </h3>
              <p className="mb-4 text-sm text-muted-foreground">
                {isZh ? "您需要登录才能管理您的收藏列表" : "Bạn cần đăng nhập để quản lý danh sách yêu thích của mình"}
              </p>
              <Button asChild className="cursor-pointer">
                <a href="/login?redirect=/favorites">
                  {isZh ? "登录" : "Đăng nhập"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      <Header />

      {/* Hero Section */}
      <section className="relative w-full overflow-hidden bg-gradient-to-br from-pink-600 via-rose-600 to-red-700 py-12 md:py-16">
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-10" />
        <div className="absolute top-10 left-10 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute bottom-10 right-10 w-96 h-96 bg-rose-500/20 rounded-full blur-3xl" />

        <div className="container relative z-10 mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/20 backdrop-blur-sm px-4 py-2 text-sm font-medium text-white">
              <Heart className="h-4 w-4" />
              {isZh ? "我的收藏" : "Yêu thích của tôi"}
            </div>
            <h1 className="mb-3 text-2xl font-extrabold tracking-tight text-white md:text-3xl lg:text-4xl">
              {isZh ? "收藏列表" : "Danh sách yêu thích"}
            </h1>
            <p className="text-base text-white/80 max-w-xl mx-auto">
              {isZh ? "追踪并管理您已收藏的广告、品牌与企业" : "Theo dõi và quản lý ads, thương hiệu và doanh nghiệp đã lưu"}
            </p>
          </div>
        </div>
      </section>

      <main className="container py-8 -mt-6 relative z-20">
        {/* Stats Overview */}
        <div className="mb-8 grid gap-4 md:grid-cols-4">
          <Card className="border-2 hover:shadow-lg transition-all">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-red-600 text-white">
                <Video className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{isZh ? "视频" : "Video"}</p>
                <p className="text-2xl font-bold text-foreground">
                  {counts.video}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 hover:shadow-lg transition-all">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 text-white">
                <Building2 className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{isZh ? "品牌" : "Thương hiệu"}</p>
                <p className="text-2xl font-bold text-foreground">
                  {counts.brand}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 hover:shadow-lg transition-all">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                <Building className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{isZh ? "企业" : "Doanh nghiệp"}</p>
                <p className="text-2xl font-bold text-foreground">
                  {counts.company}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 hover:shadow-lg transition-all">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 text-white">
                <Heart className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Facebook Ads</p>
                <p className="text-2xl font-bold text-foreground">
                  {counts.facebook_ad}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 hover:shadow-lg transition-all">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{isZh ? "爆款产品" : "Sản phẩm Win"}</p>
                <p className="text-2xl font-bold text-foreground">
                  {counts.winning_product || 0}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={handleTabChange}
          className="w-full"
        >
          <TabsList className="mb-6 flex w-full overflow-x-auto whitespace-nowrap custom-scroll">
            <TabsTrigger value="video" className=" cursor-pointer">
              <Video className="mr-2 h-4 w-4" />
              {isZh ? "收藏视频" : "Video yêu thích"}
            </TabsTrigger>
            {/* <TabsTrigger value="offer">
              <DollarSign className="mr-2 h-4 w-4" />
              Offer yêu thích
            </TabsTrigger>
            <TabsTrigger value="affiliate">
              <Users className="mr-2 h-4 w-4" />
              Affiliate yêu thích
            </TabsTrigger> */}
            <TabsTrigger value="brand" className="cursor-pointer">
              <Building2 className="mr-2 h-4 w-4" />
              {isZh ? "收藏品牌" : "Thương hiệu yêu thích"}
            </TabsTrigger>
            <TabsTrigger value="company" className="cursor-pointer">
              <Building className="mr-2 h-4 w-4" />
              {isZh ? "收藏企业" : "Doanh nghiệp yêu thích"}
            </TabsTrigger>
            <TabsTrigger value="facebook_ad" className="cursor-pointer">
              <Heart className="mr-2 h-4 w-4" />
              {isZh ? "收藏 Facebook Ads" : "Facebook Ads yêu thích"}
            </TabsTrigger>
            <TabsTrigger value="winning_product" className="cursor-pointer">
              <Trophy className="mr-2 h-4 w-4 text-amber-500" />
              {isZh ? "收藏爆款产品" : "Sản phẩm Win yêu thích"}
            </TabsTrigger>
          </TabsList>

          {[
            "video",
            "offer",
            "affiliate",
            "brand",
            "company",
            "facebook_ad",
            "winning_product",
          ].map((type) => (
            <TabsContent key={type} value={type} className="space-y-4">
              {type === "winning_product" && counts.winning_product > 0 && (
                <div className="flex flex-wrap items-center gap-2 pb-1">
                  <button
                    type="button"
                    onClick={() => setWinFilter("all")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      winFilter === "all"
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {isZh ? `全部 (${favorites.length})` : `Tất cả (${favorites.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWinFilter("active")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      winFilter === "active"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                    }`}
                  >
                    {isZh
                      ? `🔥 热卖中 (${favorites.filter((f) => (winStatuses[f.id] || "active") === "active").length})`
                      : `🔥 Đang Win (${favorites.filter((f) => (winStatuses[f.id] || "active") === "active").length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWinFilter("expired")}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      winFilter === "expired"
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                    }`}
                  >
                    {isZh
                      ? `⚠️ 已过气 (${favorites.filter((f) => winStatuses[f.id] === "expired").length})`
                      : `⚠️ Hàng hết Win (${favorites.filter((f) => winStatuses[f.id] === "expired").length})`}
                  </button>
                </div>
              )}
              {counts[type] > 0 && (
                <div className="mb-4 flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    {isZh ? `已收藏 ${counts[type]} 项` : `${counts[type]} mục đã lưu`}
                  </p>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        {isZh ? "清空全部" : "Xóa tất cả"}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="lg:max-w-[50%]">
                      <AlertDialogHeader>
                        <AlertDialogTitle>{isZh ? "确认删除" : "Xác nhận xóa"}</AlertDialogTitle>
                        <AlertDialogDescription>
                          {isZh
                            ? `确定要清空所有收藏的 ${type} 吗？此操作无法撤销。`
                            : `Bạn có chắc muốn xóa tất cả ${type} yêu thích? Hành động này không thể hoàn tác.`}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{isZh ? "取消" : "Hủy"}</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => handleClearAll(type as FavoriteType)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          {isZh ? "清空全部" : "Xóa tất cả"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              )}
              {renderFavoriteCards()}
            </TabsContent>
          ))}
        </Tabs>
        <VideoDetailModal
          open={!!selectedVideo}
          onOpenChange={(open) => {
            if (!open) setSelectedVideo(null);
          }}
          video={
            selectedVideo || {
              title: "",
              channel: "",
              views: "0",
              ctr: "0%",
              date: "",
              thumbnail: "",
              url: "",
              ytVideoId: "",
              description: "",
              duration: "",
              companyName: "",
            }
          }
          onClose={async (videoId: string) => {
            // Refresh favorite status for the video when modal closes
            // await refreshFavoriteStatus('video', videoId)
          }}
        />

        <BrandDetailModal
          open={!!selectedBrand}
          onOpenChange={(open) => {
            if (!open) setSelectedBrand(null);
          }}
          brandId={selectedBrand}
          onClose={async (brandId: string) => {
            // await refreshFavoriteStatus('brand', brandId)
          }}
        />

        <CompanyDetailModal
          open={!!selectedCompanyId}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedCompany(null);
              setSelectedCompanyId(null);
            }
          }}
          companyId={selectedCompanyId}
          company={selectedCompany}
          onClose={async (companyId: string) => {
            // await refreshFavoriteStatus('company', companyId)
          }}
        />

        <ProductDetailModal
          open={!!selectedWinProduct}
          onOpenChange={(open) => {
            if (!open) setSelectedWinProduct(null);
          }}
          product={selectedWinProduct}
          isUnlimited={isUnlimited}
          onUpgrade={() => {
            window.location.href = "/pricing";
          }}
        />

        <ChinaProductDetailModal
          open={!!selectedChinaWinProduct}
          onOpenChange={(open) => {
            if (!open) setSelectedChinaWinProduct(null);
          }}
          product={selectedChinaWinProduct}
        />
      </main>

      <footer className="border-t border-border/40 py-8 mt-8">
        <div className="container text-center text-sm text-muted-foreground">
          <p>© 2025 Ads Spy Tool. Được xây dựng cho marketers và affiliate marketers.</p>
        </div>
      </footer>
    </div>
  );
}
