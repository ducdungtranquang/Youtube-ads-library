"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowRight,
  Bell,
  Check,
  Crown,
  ExternalLink,
  Filter,
  Flame,
  Globe,
  Layers,
  Link2,
  Loader2,
  LogIn,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Tag,
  Trash2,
  Unlink,
  X,
  Zap,
} from "lucide-react";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/auth-context";
import { useLanguage } from "@/contexts/language-context";
import { supabase } from "@/lib/supabase";
import { INDUSTRIES } from "@/lib/constants/industries";
import { ScanSetsPanel } from "@/components/scan/scan-sets-panel";
import { VideoTutorialModal } from "@/components/tutorials/video-tutorial-modal";

type AlertPlan = "free" | "unlimited" | "ultra";

interface TelegramStatus {
  connected: boolean;
  telegram_username: string | null;
  connected_at: string | null;
  plan: AlertPlan;
  follows_count: number;
  follows_limit: number;
}

interface Follow {
  id: string;
  kind: "keyword" | "page";
  label: string;
  filters: {
    text?: string;
    country?: string;
    industry?: string;
    estimated_spend?: string;
    page_name?: string;
  };
  only_notable?: boolean;
  is_active: boolean;
  created_at: string;
}

const COUNTRY_OPTIONS = [
  { value: "", label: "Tất cả", labelZh: "全部" },
  { value: "VN", label: "Việt Nam", labelZh: "越南" },
  { value: "TH", label: "Thái Lan", labelZh: "泰国" },
  { value: "KH", label: "Campuchia", labelZh: "柬埔寨" },
  { value: "LA", label: "Lào", labelZh: "老挝" },
  { value: "ID", label: "Indonesia", labelZh: "印度尼西亚" },
  { value: "OTHER", label: "Khác", labelZh: "其他" },
];

const SPEND_OPTIONS = [
  { value: "", label: "Mọi mức", labelZh: "全部预算" },
  { value: "HIGH", label: "Spend cao", labelZh: "高消耗" },
  { value: "MEDIUM", label: "Trung bình", labelZh: "中等" },
  { value: "LOW", label: "Thấp", labelZh: "低" },
];

const SUGGESTED_KEYWORDS_BY_INDUSTRY: Record<string, string[]> = {
  default: [
    "giảm cân",
    "serum",
    "chống nắng",
    "collagen",
    "máy massage",
    "gia dụng",
    "khóa học AI",
    "phụ kiện ô tô",
  ],
  beauty_health: ["giảm cân", "serum", "chống nắng", "collagen", "kem nám", "trị mụn", "sữa rửa mặt"],
  electronics: ["tai nghe", "camera wifi", "sạc dự phòng", "đồng hồ thông minh", "máy chiếu mini"],
  fashion: ["áo khoác", "giày thể thao", "túi xách", "váy thiết kế", "kính mát"],
  home_living: ["máy hút bụi", "nồi chiên", "đèn năng lượng", "kệ đa năng", "máy lọc không khí"],
  food_beverage: ["trà giảm cân", "yến sào", "cà phê", "ngũ cốc", "hạt dinh dưỡng"],
  real_estate: ["căn hộ", "đất nền", "chung cư", "nhà phố", "bất động sản"],
  finance: ["chứng khoán", "đầu tư", "tài chính", "vay vốn", "bảo hiểm"],
  education: ["khóa học AI", "tiếng Anh", "IELTS", "luyện thi", "kỹ năng mềm"],
  automotive: ["phụ kiện ô tô", "camera hành trình", "bọc ghế", "phủ ceramic", "xe điện"],
  pets: ["thức ăn cho mèo", "cát vệ sinh", "sữa tắm chó", "phụ kiện thú cưng"],
};

function planLabel(plan: AlertPlan, isZh: boolean): string {
  if (plan === "ultra") return "Ultra 1-1";
  if (plan === "unlimited") return isZh ? "不限次套餐" : "Không Giới Hạn";
  return isZh ? "免费版" : "Miễn phí";
}

function isOnlyNotable(follow: Follow): boolean {
  return follow.only_notable ?? follow.kind === "keyword";
}

function buildSearchUrlForFollow(follow: Follow): string {
  const params = new URLSearchParams();
  const f = follow.filters || {};
  if (follow.kind === "page") {
    params.set("page_name", f.page_name || follow.label);
  } else if (f.text) {
    params.set("text", f.text);
  }
  if (f.country) params.set("country", f.country);
  if (f.industry) params.set("industry", f.industry);
  if (f.estimated_spend) params.set("estimated_spend", f.estimated_spend);
  const query = params.toString();
  return `/facebook-ads-search${query ? `?${query}` : ""}`;
}

function TheoDoiPageContent() {
  const { user, loading: authLoading } = useAuth();
  const { t, isZh } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const hasScanParams = Boolean(searchParams.get("set") || searchParams.get("run"));
  const activeMainTab: "follows" | "bo-quet" =
    !hasScanParams && tabParam === "follows" ? "follows" : "bo-quet";

  const handleMainTabChange = (next: "follows" | "bo-quet") => {
    router.replace(next === "follows" ? "/theo-doi?tab=follows" : "/theo-doi", { scroll: false });
  };
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [follows, setFollows] = useState<Follow[]>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [linkHint, setLinkHint] = useState(false);
  const [adding, setAdding] = useState(false);

  // Form states
  const [kind, setKind] = useState<"keyword" | "page">("keyword");
  const [text, setText] = useState("");
  const [queuedKeywords, setQueuedKeywords] = useState<string[]>([]);
  const [pageName, setPageName] = useState("");
  const [country, setCountry] = useState("");
  const [industry, setIndustry] = useState("");
  const [industrySearch, setIndustrySearch] = useState("");
  const [spend, setSpend] = useState("");
  const [onlyNotable, setOnlyNotable] = useState(true);

  // List filter states
  const [listSearch, setListSearch] = useState("");
  const [listFilter, setListFilter] = useState<"all" | "keyword" | "page" | "active">("all");

  const handleKindChange = (v: string) => {
    const next = v as "keyword" | "page";
    setKind(next);
    setOnlyNotable(next === "keyword");
  };

  useEffect(() => {
    document.title = "Theo dõi Ads qua Telegram | Ads Spy Tool";
  }, []);

  const authFetch = useCallback(async (input: string, init?: RequestInit) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const token = session?.access_token;
    return fetch(input, {
      ...init,
      headers: {
        ...(init?.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  }, []);

  const loadAll = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [statusRes, followsRes] = await Promise.all([
        authFetch("/api/telegram/status"),
        authFetch("/api/telegram/follows"),
      ]);
      if (statusRes.ok) {
        setStatus(await statusRes.json());
      }
      if (followsRes.ok) {
        const data = await followsRes.json();
        setFollows(Array.isArray(data.follows) ? data.follows : []);
      }
    } catch {
      toast.error("Không tải được dữ liệu theo dõi");
    } finally {
      setLoading(false);
    }
  }, [authFetch, user?.id]);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      setLoading(false);
      return;
    }
    loadAll();
  }, [authLoading, user?.id, loadAll]);

  const handleConnect = async () => {
    if (plan === "free") {
      toast.error("Tính năng kết nối Telegram chỉ dành cho gói Không Giới Hạn và Ultra.");
      return;
    }
    setConnecting(true);
    setLinkHint(false);
    try {
      const res = await authFetch("/api/telegram/link", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.deep_link) {
        if (data?.error === "ALREADY_LINKED") {
          toast.error(
            "Tài khoản đã liên kết với một Telegram khác rồi. Ngắt kết nối cũ trước khi liên kết mới."
          );
        } else {
          toast.error(data?.error || "Không tạo được link kết nối");
        }
        return;
      }
      window.open(data.deep_link, "_blank");
      setLinkHint(true);
      toast.success("Đã mở Telegram — bấm Start trong chat với bot để hoàn tất kết nối");
    } catch {
      toast.error("Không tạo được link kết nối");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      const res = await authFetch("/api/telegram/status", { method: "DELETE" });
      if (!res.ok) {
        toast.error("Ngắt kết nối thất bại");
        return;
      }
      toast.success("Đã ngắt kết nối Telegram");
      setLinkHint(false);
      loadAll();
    } catch {
      toast.error("Ngắt kết nối thất bại");
    } finally {
      setDisconnecting(false);
    }
  };

  const addKeywordToQueue = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setQueuedKeywords((prev) => {
      const existingLower = new Set(prev.map((k) => k.toLowerCase()));
      const next = [...prev];
      for (const p of parts) {
        if (!existingLower.has(p.toLowerCase())) {
          next.push(p);
          existingLower.add(p.toLowerCase());
        }
      }
      return next;
    });
  };

  const removeQueuedKeyword = (kw: string) => {
    setQueuedKeywords((prev) => prev.filter((item) => item !== kw));
  };

  const handleKeywordKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (text.trim()) {
        addKeywordToQueue(text);
        setText("");
      }
    }
  };

  const handleAddFollow = async () => {
    const baseFilters: Omit<Follow["filters"], "text" | "page_name"> = {};
    if (country) baseFilters.country = country;
    if (industry) baseFilters.industry = industry;
    if (spend) baseFilters.estimated_spend = spend;

    if (kind === "page") {
      if (!pageName.trim()) {
        toast.error("Nhập tên page cần theo dõi");
        return;
      }
      setAdding(true);
      try {
        const res = await authFetch("/api/telegram/follows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "page",
            filters: { ...baseFilters, page_name: pageName.trim() },
            only_notable: onlyNotable,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          toast.error(data?.message || data?.error || "Thêm theo dõi thất bại");
          return;
        }
        toast.success("Đã thêm theo dõi Page");
        setPageName("");
        setCountry("");
        setIndustry("");
        setSpend("");
        setOnlyNotable(false);
        loadAll();
      } catch {
        toast.error("Thêm theo dõi thất bại");
      } finally {
        setAdding(false);
      }
      return;
    }

    // Kind === "keyword": hỗ trợ cả danh sách chip lẫn text đang gõ
    const pendingKeywords = [...queuedKeywords];
    if (text.trim()) {
      for (const part of text.split(",").map((s) => s.trim()).filter(Boolean)) {
        if (!pendingKeywords.some((k) => k.toLowerCase() === part.toLowerCase())) {
          pendingKeywords.push(part);
        }
      }
    }

    if (pendingKeywords.length === 0) {
      toast.error("Nhập ít nhất 1 từ khóa cần theo dõi");
      return;
    }

    if (
      status &&
      status.follows_limit > 0 &&
      follows.length + pendingKeywords.length > status.follows_limit
    ) {
      const remainingSlots = Math.max(0, status.follows_limit - follows.length);
      toast.error(
        `Gói Không Giới Hạn chỉ còn ${remainingSlots} lượt theo dõi (bạn đang chọn ${pendingKeywords.length} từ khóa).`
      );
      return;
    }

    setAdding(true);
    let successCount = 0;
    let lastError: string | null = null;
    try {
      for (const kw of pendingKeywords) {
        const res = await authFetch("/api/telegram/follows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "keyword",
            filters: { ...baseFilters, text: kw },
            only_notable: onlyNotable,
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok) {
          successCount += 1;
        } else {
          lastError = data?.message || data?.error || "Thêm theo dõi thất bại";
          if (data?.error === "UPGRADE_REQUIRED" || data?.error === "LIMIT_REACHED") {
            break;
          }
        }
      }

      if (successCount > 0) {
        toast.success(
          successCount > 1
            ? `Đã thêm ${successCount} từ khóa theo dõi`
            : "Đã thêm theo dõi từ khóa"
        );
        setText("");
        setQueuedKeywords([]);
        setCountry("");
        setIndustry("");
        setSpend("");
        setOnlyNotable(true);
        loadAll();
      } else if (lastError) {
        toast.error(lastError);
      }
    } catch {
      toast.error("Thêm theo dõi thất bại");
    } finally {
      setAdding(false);
    }
  };

  const handleToggleFollow = async (follow: Follow) => {
    try {
      const res = await authFetch("/api/telegram/follows", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: follow.id, is_active: !follow.is_active }),
      });
      if (!res.ok) {
        toast.error("Cập nhật thất bại");
        return;
      }
      setFollows((prev) =>
        prev.map((f) => (f.id === follow.id ? { ...f, is_active: !f.is_active } : f))
      );
    } catch {
      toast.error("Cập nhật thất bại");
    }
  };

  const handleDeleteFollow = async (follow: Follow) => {
    try {
      const res = await authFetch(`/api/telegram/follows?id=${encodeURIComponent(follow.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Xóa thất bại");
        return;
      }
      setFollows((prev) => prev.filter((f) => f.id !== follow.id));
      toast.success("Đã xóa theo dõi");
      loadAll();
    } catch {
      toast.error("Xóa thất bại");
    }
  };

  const plan = status?.plan ?? "free";
  const limitReached =
    status !== null && status.follows_limit > 0 && follows.length >= status.follows_limit;

  const suggestedKeywords = useMemo(() => {
    return SUGGESTED_KEYWORDS_BY_INDUSTRY[industry] || SUGGESTED_KEYWORDS_BY_INDUSTRY.default;
  }, [industry]);

  const filteredIndustries = useMemo(() => {
    const q = industrySearch.trim().toLowerCase();
    if (!q) return INDUSTRIES;
    return INDUSTRIES.filter((ind) => ind.label.toLowerCase().includes(q));
  }, [industrySearch]);

  const filteredFollows = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return follows.filter((f) => {
      if (listFilter === "keyword" && f.kind !== "keyword") return false;
      if (listFilter === "page" && f.kind !== "page") return false;
      if (listFilter === "active" && !f.is_active) return false;
      if (!q) return true;
      const indLabel = f.filters?.industry
        ? INDUSTRIES.find((i) => i.value === f.filters.industry)?.label || ""
        : "";
      return (
        f.label.toLowerCase().includes(q) ||
        (f.filters?.text || "").toLowerCase().includes(q) ||
        (f.filters?.page_name || "").toLowerCase().includes(q) ||
        indLabel.toLowerCase().includes(q)
      );
    });
  }, [follows, listFilter, listSearch]);

  const pendingKeywordCount = useMemo(() => {
    if (kind !== "keyword") return 1;
    const set = new Set(queuedKeywords.map((k) => k.toLowerCase()));
    if (text.trim()) {
      for (const p of text.split(",").map((s) => s.trim()).filter(Boolean)) {
        set.add(p.toLowerCase());
      }
    }
    return set.size;
  }, [kind, queuedKeywords, text]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500 selection:text-white">
      <Header />

      {/* Hero Banner - Đồng bộ Ads Spy Tool */}
      <section className="relative w-full overflow-hidden bg-slate-950 py-8 md:py-11 text-white border-b border-slate-800">
        <div className="container relative z-10 mx-auto px-4 md:px-6 lg:px-8 max-w-7xl">
          <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left: Intro */}
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-slate-900 border border-slate-700/80 px-3.5 py-1 text-xs font-semibold text-indigo-300">
                <Radar className="h-3.5 w-3.5 text-amber-400" />
                <span>{t.theoDoi.heroBadge}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
                {t.theoDoi.heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                {t.theoDoi.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  asChild
                  size="default"
                  className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Link href="/facebook-ads-search">
                    <Search className="h-4 w-4 mr-2" />
                    <span>{t.theoDoi.searchFbBtn}</span>
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Link>
                </Button>

                {plan === "free" && (
                  <Button
                    asChild
                    variant="outline"
                    size="default"
                    className="h-10 px-4 rounded-xl border-slate-700 bg-slate-900/80 text-slate-200 hover:bg-slate-800 hover:text-white cursor-pointer"
                  >
                    <Link href="/pricing">
                      <Crown className="h-4 w-4 mr-2 text-amber-400" />
                      <span>{t.theoDoi.upgradeUltraBtn}</span>
                    </Link>
                  </Button>
                )}

                <VideoTutorialModal
                  initialVideoId="tu-dong-hoa-telegram"
                  triggerButton={
                    <button
                      type="button"
                      className="group inline-flex items-center gap-2.5 h-10 px-4 rounded-xl text-xs sm:text-sm font-extrabold text-slate-950 bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 hover:from-amber-200 hover:to-orange-300 shadow-lg shadow-amber-500/20 border border-amber-200/80 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-950 text-amber-300 group-hover:scale-110 transition-transform">
                        <Play className="h-2.5 w-2.5 fill-amber-300 ml-0.5" />
                      </span>
                      <span>{isZh ? "自动化使用教程" : "Video Hướng Dẫn Tự Động Hóa"}</span>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-950/15 text-slate-950 border border-slate-950/15">
                        Video
                      </span>
                    </button>
                  }
                />

                <VideoTutorialModal
                  initialVideoId="quet-ads-1-nut"
                  triggerButton={
                    <button
                      type="button"
                      className="group inline-flex items-center gap-2 h-10 px-4 rounded-xl text-xs sm:text-sm font-bold text-white bg-violet-600/90 hover:bg-violet-500 shadow-lg shadow-violet-600/20 border border-violet-400/40 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 cursor-pointer"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-white group-hover:scale-110 transition-transform">
                        <Play className="h-2.5 w-2.5 fill-white ml-0.5" />
                      </span>
                      <span>{isZh ? "一键扫描器教程" : "Hướng Dẫn Bộ Quét 1 Nút"}</span>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/15 text-violet-100 border border-white/20">
                        Video
                      </span>
                    </button>
                  }
                />
              </div>
            </div>

            {/* Right: Telegram Connection Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/25">
                      <Send className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-white">{t.theoDoi.botTitle}</h2>
                      <p className="text-xs text-slate-400">{t.theoDoi.botSubtitle}</p>
                    </div>
                  </div>
                  {user && !loading && (
                    <Badge
                      className={`shrink-0 border ${
                        plan === "ultra"
                          ? "bg-amber-500/20 text-amber-300 border-amber-400/30"
                          : plan === "unlimited"
                            ? "bg-indigo-500/20 text-indigo-300 border-indigo-400/30"
                            : "bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      {isZh ? `${planLabel(plan, true)}` : `Gói ${planLabel(plan, false)}`}
                    </Badge>
                  )}
                </div>

                {authLoading || loading ? (
                  <div className="flex items-center gap-2 text-xs text-slate-400 py-2">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                    <span>{isZh ? "正在检查绑定状态..." : "Đang kiểm tra trạng thái kết nối..."}</span>
                  </div>
                ) : !user ? (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isZh
                      ? "登录 Ads Spy Tool 账户即可绑定 Telegram 并设置广告监控关键词列表。"
                      : "Đăng nhập tài khoản Ads Spy Tool để liên kết Telegram và thiết lập danh sách từ khóa theo dõi."}
                  </p>
                ) : status?.connected ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                        </span>
                        <span>
                          Đã nối:{" "}
                          <strong className="text-white">
                            {status.telegram_username ? `@${status.telegram_username}` : "Telegram"}
                          </strong>
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleDisconnect}
                        disabled={disconnecting}
                        className="h-7 px-2.5 text-xs text-rose-300 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer"
                      >
                        {disconnecting ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Unlink className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Ngắt kết nối
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <Button
                      onClick={handleConnect}
                      disabled={connecting || plan === "free"}
                      className="w-full h-10 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {connecting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Link2 className="mr-2 h-4 w-4" />
                      )}
                      {plan === "free" ? t.theoDoi.connectDisabledBtn : t.theoDoi.connectBtn}
                    </Button>
                    {plan === "free" && (
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {t.theoDoi.freeNotice}
                      </p>
                    )}
                    {linkHint && (
                      <p className="text-[11px] text-amber-300 leading-relaxed">
                        Đã mở Telegram — hãy bấm <strong>Start</strong> trong chat với bot để hoàn tất (link có hiệu lực 15 phút).
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="container mx-auto max-w-7xl px-4 md:px-6 lg:px-8 py-8 relative z-20 space-y-6">
        {/* Main Tab Switcher: One-Click Scan Sets (highlighted) vs Follows */}
        <div
          role="tablist"
          aria-label={isZh ? "自动化功能" : "Chức năng tự động hóa"}
          className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMainTab === "bo-quet"}
            onClick={() => handleMainTabChange("bo-quet")}
            className={`group relative inline-flex items-center gap-2 h-11 px-5 rounded-xl text-sm font-bold border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 ${
              activeMainTab === "bo-quet"
                ? "bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white border-transparent shadow-lg shadow-indigo-500/30"
                : "bg-white text-indigo-700 border-indigo-300 ring-1 ring-indigo-100 hover:border-indigo-500 hover:shadow-md hover:shadow-indigo-100"
            }`}
          >
            <Radar className="h-4 w-4 shrink-0" />
            <span>{isZh ? "一键广告扫描器" : "Bộ quét Ads (1 nút bấm)"}</span>
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide ${
                activeMainTab === "bo-quet" ? "bg-amber-300 text-slate-900" : "bg-amber-100 text-amber-700"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {isZh ? "推荐" : "Nổi bật"}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeMainTab === "follows"}
            onClick={() => handleMainTabChange("follows")}
            className={`inline-flex items-center gap-2 h-11 px-4 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 ${
              activeMainTab === "follows"
                ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Bell className="h-4 w-4 shrink-0" />
            <span>{isZh ? "关键词与主页监控" : "Theo dõi từ khóa & Page"}</span>
            {follows.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                  activeMainTab === "follows"
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {follows.length}
              </span>
            )}
          </button>
        </div>

        {/* Mini guide: 3 bước theo tab đang chọn để user mới biết bắt đầu từ đâu */}
        <ol
          aria-label={isZh ? "快速指南" : "Hướng dẫn nhanh"}
          className="grid gap-3 sm:grid-cols-3 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/80 via-white to-amber-50/60 p-4"
        >
          {(activeMainTab === "bo-quet"
            ? [
                { icon: Plus, title: isZh ? "创建扫描器" : "Tạo bộ quét", desc: isZh ? "输入关键词与筛选条件" : "Nhập cụm từ khóa & tiêu chí lọc" },
                { icon: Zap, title: isZh ? "一键扫描" : "Bấm quét 1 nút", desc: isZh ? "直接在数据库中筛选广告" : "Lọc ngay trên kho dữ liệu, không cần cài app" },
                { icon: Send, title: isZh ? "查看与接收结果" : "Xem & nhận kết quả", desc: isZh ? "查看历史或推送到 Telegram" : "Xem lịch sử chạy hoặc báo về Telegram" },
              ]
            : [
                { icon: Link2, title: isZh ? "绑定 Telegram" : "Kết nối Telegram", desc: isZh ? "在上方卡片中绑定机器人" : "Bấm nút kết nối bot ở khung phía trên" },
                { icon: Tag, title: isZh ? "添加关键词/主页" : "Thêm từ khóa / Page", desc: isZh ? "选择需要监控的目标" : "Chọn mục tiêu cần theo dõi" },
                { icon: Bell, title: isZh ? "自动接收提醒" : "Nhận báo tự động", desc: isZh ? "每晚扫描新广告并推送" : "Hệ thống quét mỗi đêm & gửi về Telegram" },
              ]
          ).map((step, index) => (
            <li key={step.title} className="flex items-start gap-3">
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-indigo-200 text-indigo-600 shadow-xs">
                <step.icon className="h-4 w-4" aria-hidden="true" />
                <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                  {index + 1}
                </span>
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">{step.title}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>

        {activeMainTab === "bo-quet" ? (
          <Suspense
            fallback={
              <div className="space-y-4">
                <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
                <div className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
              </div>
            }
          >
            <ScanSetsPanel embedded />
          </Suspense>
        ) : authLoading || loading ? (
          <Card className="border-slate-200 bg-white shadow-sm rounded-2xl">
            <CardContent className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
              <p className="text-sm text-slate-500 font-medium">
                {isZh ? "正在加载监控列表..." : "Đang tải danh sách theo dõi..."}
              </p>
            </CardContent>
          </Card>
        ) : !user ? (
          <Card className="max-w-md mx-auto border border-slate-200 bg-white shadow-xl rounded-2xl">
            <CardContent className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 mb-5 border border-indigo-100">
                <LogIn className="h-8 w-8" />
              </div>
              <h2 className="mb-2 text-xl font-bold text-slate-900">
                {t.theoDoi.loginTitle}
              </h2>
              <p className="mb-6 text-sm text-slate-500">
                {t.theoDoi.loginDesc}
              </p>
              <Button
                asChild
                className="cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md shadow-indigo-200 w-full max-w-[220px]"
              >
                <Link href="/login?redirect=/theo-doi">
                  {t.adsSpy.loginBtn}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : plan === "free" ? (
          <Card className="max-w-2xl mx-auto border-2 border-indigo-200 bg-white shadow-lg rounded-2xl overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-indigo-50 via-purple-50/50 to-amber-50/40 border-b border-indigo-100 pb-5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold uppercase tracking-wider w-fit mb-2">
                <Crown className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                Tính năng Premium
              </div>
              <CardTitle className="text-xl font-black text-slate-900">
                Theo dõi tự động chỉ dành cho gói Không Giới Hạn (Unlimited)
              </CardTitle>
              <CardDescription className="text-sm text-slate-600">
                Không cần vào web canh đối thủ mỗi ngày — hệ thống tự quét và báo về Telegram của bạn.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-5">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-1 text-xs sm:text-sm">
                <p className="font-bold text-indigo-950">Gói Không Giới Hạn (Unlimited)</p>
                <p className="text-slate-600">Theo dõi tối đa 5 từ khóa / Page, gửi bản tổng hợp hằng ngày về Telegram cùng toàn bộ tính năng Bộ quét.</p>
              </div>
              <Button
                asChild
                className="w-full sm:w-auto h-11 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
              >
                <Link href="/pricing">
                  Xem bảng giá &amp; nâng cấp ngay
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12 items-start">
            {/* LEFT COLUMN (5 cols): Form thêm theo dõi nhanh */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <Card className="border-slate-200 bg-white shadow-sm rounded-2xl overflow-hidden">
                <CardHeader className="pb-4 border-b border-slate-100 bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Plus className="h-4 w-4 text-indigo-600" />
                      {t.theoDoi.addCardTitle}
                    </CardTitle>
                    <Badge
                      variant="secondary"
                      className={
                        limitReached
                          ? "bg-rose-100 text-rose-700 border border-rose-200"
                          : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                      }
                    >
                      {plan === "unlimited" ? `${follows.length}/5 đã dùng` : "Không giới hạn"}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs text-slate-500">
                    {t.theoDoi.addCardDesc}
                  </CardDescription>
                </CardHeader>

                <CardContent className="p-5 space-y-5">
                  <Tabs value={kind} onValueChange={handleKindChange}>
                    <TabsList className="grid w-full grid-cols-2 rounded-xl bg-slate-100 p-1">
                      <TabsTrigger value="keyword" className="rounded-lg text-xs font-bold cursor-pointer">
                        <Tag className="h-3.5 w-3.5 mr-1.5" />
                        {t.theoDoi.tabKeyword}
                      </TabsTrigger>
                      <TabsTrigger value="page" className="rounded-lg text-xs font-bold cursor-pointer">
                        <Layers className="h-3.5 w-3.5 mr-1.5" />
                        {t.theoDoi.tabPage}
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>

                  {kind === "keyword" ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="follow-text" className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                          {t.theoDoi.keywordLabel}
                        </Label>
                        <span className="text-[11px] text-slate-400">{t.theoDoi.keywordHint}</span>
                      </div>

                      {/* Queued keyword chips */}
                      {queuedKeywords.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80">
                          {queuedKeywords.map((kw) => (
                            <span
                              key={kw}
                              className="inline-flex items-center gap-1 rounded-lg bg-white border border-indigo-200 px-2.5 py-1 text-xs font-semibold text-indigo-800 shadow-2xs"
                            >
                              <span>{kw}</span>
                              <button
                                type="button"
                                onClick={() => removeQueuedKeyword(kw)}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                aria-label={`Bỏ từ khóa ${kw}`}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <Input
                          id="follow-text"
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          onKeyDown={handleKeywordKeyDown}
                          placeholder={t.theoDoi.keywordPlaceholder}
                          className="h-10 rounded-xl border-slate-200 bg-white text-sm"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            if (text.trim()) {
                              addKeywordToQueue(text);
                              setText("");
                            }
                          }}
                          disabled={!text.trim()}
                          className="h-10 px-3 rounded-xl border-slate-200 shrink-0 cursor-pointer"
                          title="Thêm vào danh sách từ khóa"
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>

                      {/* Suggested keywords 1-click */}
                      <div className="space-y-1.5 pt-0.5">
                        <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                          <Sparkles className="h-3 w-3 text-amber-500" />
                          {t.theoDoi.suggestedLabel}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {suggestedKeywords.map((kw) => {
                            const isQueued = queuedKeywords.some(
                              (q) => q.toLowerCase() === kw.toLowerCase()
                            );
                            return (
                              <button
                                key={kw}
                                type="button"
                                onClick={() =>
                                  isQueued ? removeQueuedKeyword(kw) : addKeywordToQueue(kw)
                                }
                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                                  isQueued
                                    ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                                    : "bg-slate-100/80 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700"
                                }`}
                              >
                                {isQueued ? "✓ " : "+ "}
                                {kw}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Label htmlFor="follow-page" className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        Tên Fanpage đối thủ
                      </Label>
                      <Input
                        id="follow-page"
                        value={pageName}
                        onChange={(e) => setPageName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddFollow();
                          }
                        }}
                        placeholder="vd: Điện Máy Xanh"
                        className="h-10 rounded-xl border-slate-200 bg-white text-sm"
                      />
                      <p className="text-[11px] text-slate-500">
                        Báo khi Fanpage này ra quảng cáo mới (khớp tên, không phân biệt dấu).
                      </p>
                    </div>
                  )}

                  {/* 1-Click Ngành nghề Picker */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                        <Filter className="h-3.5 w-3.5 text-indigo-600" />
                        {t.theoDoi.industryLabel}
                      </Label>
                      {industry && (
                        <button
                          type="button"
                          onClick={() => setIndustry("")}
                          className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                        >
                          {t.theoDoi.industryClear}
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <Input
                        value={industrySearch}
                        onChange={(e) => setIndustrySearch(e.target.value)}
                        placeholder={t.theoDoi.industrySearchPlaceholder}
                        className="h-8 pl-8 rounded-lg border-slate-200 bg-slate-50/70 text-xs"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                      <button
                        type="button"
                        onClick={() => setIndustry("")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          industry === ""
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {t.theoDoi.industryAll}
                      </button>
                      {filteredIndustries.map((ind) => {
                        const active = industry === ind.value;
                        return (
                          <button
                            key={ind.value}
                            type="button"
                            onClick={() => setIndustry(active ? "" : ind.value)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                              active
                                ? "bg-indigo-50 text-indigo-800 border-indigo-500 font-bold shadow-2xs"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
                            }`}
                          >
                            {isZh ? ind.labelZh : ind.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 1-Click Quốc gia & Spend */}
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5 text-indigo-600" />
                        {t.theoDoi.countryLabel}
                      </Label>
                      <div className="flex flex-wrap gap-1.5">
                        {COUNTRY_OPTIONS.map((c) => {
                          const active = country === c.value;
                          return (
                            <button
                              key={c.value || "all"}
                              type="button"
                              onClick={() => setCountry(c.value)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                                active
                                  ? "bg-indigo-50 text-indigo-800 border-indigo-500 font-bold"
                                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              {isZh ? c.labelZh : c.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                        <Zap className="h-3.5 w-3.5 text-amber-500" />
                        {t.theoDoi.spendLabel}
                      </Label>
                      <div className="flex flex-wrap gap-1.5">
                        {SPEND_OPTIONS.map((s) => {
                          const active = spend === s.value;
                          return (
                            <button
                              key={s.value || "all"}
                              type="button"
                              onClick={() => setSpend(s.value)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                                active
                                  ? "bg-amber-50 text-amber-900 border-amber-400 font-bold"
                                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              {isZh ? s.labelZh : s.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Chỉ báo ad nổi bật */}
                  <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <Switch
                      id="follow-only-notable"
                      checked={onlyNotable}
                      onCheckedChange={setOnlyNotable}
                      aria-label="Chỉ báo ad nổi bật"
                    />
                    <div className="space-y-0.5">
                      <Label htmlFor="follow-only-notable" className="text-xs font-bold text-slate-900 cursor-pointer flex items-center gap-1.5">
                        <Flame className="h-3.5 w-3.5 text-amber-500" />
                        {t.theoDoi.notableTitle}
                      </Label>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        {t.theoDoi.notableDesc}
                      </p>
                    </div>
                  </div>

                  <Button
                    onClick={handleAddFollow}
                    disabled={adding || limitReached}
                    className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-600/20 cursor-pointer"
                  >
                    {adding ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="mr-2 h-4 w-4" />
                    )}
                    {kind === "keyword" && pendingKeywordCount > 1
                      ? (isZh ? `添加 ${pendingKeywordCount} 个关键词监控` : `Thêm ${pendingKeywordCount} từ khóa theo dõi`)
                      : t.theoDoi.submitBtn}
                  </Button>

                  {limitReached && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 leading-relaxed">
                      Bạn đã dùng hết 5 theo dõi của gói Không Giới Hạn — xóa bớt hoặc{" "}
                      <Link href="/pricing" className="font-bold text-indigo-700 underline">
                        nâng cấp Ultra
                      </Link>{" "}
                      để theo dõi không giới hạn.
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* RIGHT COLUMN (7 cols): Danh sách đang theo dõi */}
            <div className="lg:col-span-7 space-y-4">
              <Card className="border-slate-200 bg-white shadow-sm rounded-2xl">
                <CardHeader className="pb-4 border-b border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
                        <Bell className="h-5 w-5 text-indigo-600" />
                        <span>{t.theoDoi.listTitle}</span>
                        <Badge variant="secondary" className="bg-slate-100 text-slate-700 font-bold">
                          {follows.length}
                        </Badge>
                      </CardTitle>
                      <CardDescription className="text-xs text-slate-500 mt-0.5">
                        {t.theoDoi.listDesc}
                      </CardDescription>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={loadAll}
                      className="h-9 rounded-xl border-slate-200 text-xs font-semibold cursor-pointer self-start sm:self-auto"
                    >
                      <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                      {t.theoDoi.refresh}
                    </Button>
                  </div>

                  {/* Quick filter & search inside list */}
                  {follows.length > 0 && (
                    <div className="pt-3 flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
                      <div className="relative flex-1 max-w-xs">
                        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <Input
                          value={listSearch}
                          onChange={(e) => setListSearch(e.target.value)}
                          placeholder={isZh ? "在监控列表中搜索..." : "Tìm trong danh sách theo dõi..."}
                          className="h-8 pl-8 rounded-lg border-slate-200 bg-slate-50 text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: "all", label: isZh ? "全部" : "Tất cả" },
                            { id: "keyword", label: isZh ? "关键词" : "Từ khóa" },
                            { id: "page", label: "Page" },
                            { id: "active", label: isZh ? "已开启" : "Đang bật" },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setListFilter(tab.id)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              listFilter === tab.id
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </CardHeader>

                <CardContent className="p-5">
                  {follows.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/60 px-4">
                      <Bell className="h-8 w-8 text-slate-300 mx-auto mb-2.5" />
                      <p className="text-sm font-semibold text-slate-700">
                        {t.theoDoi.emptyTitle}
                      </p>
                      <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                        {t.theoDoi.emptyDesc}
                      </p>
                    </div>
                  ) : filteredFollows.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-500">
                      {isZh
                        ? "未找到符合当前筛选条件的监控项。"
                        : "Không tìm thấy theo dõi nào khớp với bộ lọc hiện tại."}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredFollows.map((follow) => {
                        const f = follow.filters || {};
                        const matchedCountry = f.country
                          ? COUNTRY_OPTIONS.find((c) => c.value === f.country)
                          : null;
                        const countryLabel = matchedCountry
                          ? isZh
                            ? matchedCountry.labelZh
                            : matchedCountry.label
                          : f.country || null;
                        const matchedIndustry = f.industry
                          ? INDUSTRIES.find((i) => i.value === f.industry)
                          : null;
                        const industryLabel = matchedIndustry
                          ? isZh
                            ? matchedIndustry.labelZh
                            : matchedIndustry.label
                          : f.industry || null;
                        const matchedSpend = f.estimated_spend
                          ? SPEND_OPTIONS.find((s) => s.value === f.estimated_spend)
                          : null;
                        const spendLabel = matchedSpend
                          ? isZh
                            ? matchedSpend.labelZh
                            : matchedSpend.label
                          : f.estimated_spend || null;

                        return (
                          <div
                            key={follow.id}
                            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 transition-all ${
                              follow.is_active
                                ? "border-slate-200 bg-white hover:border-indigo-200 shadow-2xs"
                                : "border-slate-200/80 bg-slate-50/70 opacity-75"
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`h-2 w-2 rounded-full shrink-0 ${
                                    follow.is_active ? "bg-emerald-500" : "bg-slate-300"
                                  }`}
                                />
                                <span className="truncate font-bold text-slate-900 text-sm sm:text-base">
                                  {follow.label}
                                </span>
                                <Badge
                                  variant="secondary"
                                  className={
                                    follow.kind === "page"
                                      ? "bg-purple-50 text-purple-700 border border-purple-200"
                                      : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                  }
                                >
                                  {follow.kind === "page" ? "Page" : (isZh ? "关键词" : "Từ khóa")}
                                </Badge>
                                <Badge
                                  variant="outline"
                                  className={
                                    isOnlyNotable(follow)
                                      ? "border-amber-200 bg-amber-50 text-amber-800"
                                      : "border-slate-200 text-slate-600"
                                  }
                                >
                                  {isOnlyNotable(follow)
                                    ? isZh
                                      ? "仅高热度广告"
                                      : "Chỉ ad nổi bật"
                                    : isZh
                                      ? "全部新广告"
                                      : "Tất cả ad mới"}
                                </Badge>
                                {!follow.is_active && (
                                  <Badge variant="outline" className="text-slate-500">
                                    {isZh ? "已暂停" : "Tạm dừng"}
                                  </Badge>
                                )}
                              </div>

                              {/* Filter pills */}
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                {countryLabel && (
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                                    🌍 {countryLabel}
                                  </span>
                                )}
                                {industryLabel && (
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                                    🏷️ {industryLabel}
                                  </span>
                                )}
                                {spendLabel && (
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                                    💰 {spendLabel}
                                  </span>
                                )}
                                {!countryLabel && !industryLabel && !spendLabel && (
                                  <span className="text-slate-400">
                                    {isZh ? "适用于所有国家与全行业" : "Áp dụng cho mọi quốc gia & mọi ngành"}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                              <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="h-8 px-2.5 rounded-lg border-slate-200 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 hover:border-indigo-200 cursor-pointer"
                                title={isZh ? "在 Facebook Ads Spy 中打开搜索" : "Mở tìm kiếm trên Facebook Ads Spy"}
                              >
                                <Link href={buildSearchUrlForFollow(follow)}>
                                  <span>{t.theoDoi.viewAds}</span>
                                  <ExternalLink className="ml-1 h-3 w-3" />
                                </Link>
                              </Button>

                              <Switch
                                checked={follow.is_active}
                                onCheckedChange={() => handleToggleFollow(follow)}
                                aria-label={isZh ? "开启/暂停监控" : "Bật/tắt theo dõi"}
                              />

                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteFollow(follow)}
                                title={isZh ? "删除监控" : "Xóa theo dõi"}
                                className="h-8 w-8 rounded-lg hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4 text-rose-600" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function TheoDoiPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <Header />
          <div className="container mx-auto max-w-7xl px-4 md:px-6 lg:px-8 py-12">
            <div className="h-48 rounded-2xl bg-slate-200/70 animate-pulse" />
          </div>
        </div>
      }
    >
      <TheoDoiPageContent />
    </Suspense>
  );
}
