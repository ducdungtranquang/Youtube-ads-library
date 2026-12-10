"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Bell,
  Check,
  Crown,
  Link2,
  Loader2,
  LogIn,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Unlink,
} from "lucide-react";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { INDUSTRIES } from "@/lib/constants/industries";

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
  /** Chỉ báo ad nổi bật (nhân bản ≥2 / score ≥12 / cờ winner-scale). Follow cũ
   *  không có field thì dùng mặc định theo kind (keyword -> true, page -> false). */
  only_notable?: boolean;
  is_active: boolean;
  created_at: string;
}

const COUNTRY_OPTIONS = [
  { value: "", label: "Tất cả quốc gia" },
  { value: "VN", label: "Việt Nam" },
  { value: "TH", label: "Thái Lan" },
  { value: "KH", label: "Campuchia" },
  { value: "LA", label: "Lào" },
  { value: "ID", label: "Indonesia" },
  { value: "OTHER", label: "Các nước khác" },
];

const SPEND_OPTIONS = [
  { value: "", label: "Mọi mức spend" },
  { value: "HIGH", label: "Spend cao" },
  { value: "MEDIUM", label: "Spend trung bình" },
  { value: "LOW", label: "Spend thấp" },
];

function planLabel(plan: AlertPlan): string {
  if (plan === "ultra") return "Ultra";
  if (plan === "unlimited") return "Không Giới Hạn";
  return "Miễn phí";
}

function filtersSummary(follow: Follow): string {
  const f = follow.filters || {};
  const parts: string[] = [];
  if (follow.kind === "page") {
    parts.push(`Page: ${f.page_name || follow.label}`);
  } else if (f.text) {
    parts.push(`Từ khóa: "${f.text}"`);
  }
  if (f.country) {
    parts.push(COUNTRY_OPTIONS.find((c) => c.value === f.country)?.label || f.country);
  }
  if (f.industry) {
    parts.push(INDUSTRIES.find((i) => i.value === f.industry)?.label || f.industry);
  }
  if (f.estimated_spend) {
    parts.push(SPEND_OPTIONS.find((s) => s.value === f.estimated_spend)?.label || f.estimated_spend);
  }
  return parts.join(" • ") || "Mọi ad mới";
}

/** Follow có bật "chỉ báo ad nổi bật" không — follow cũ chưa có field thì lấy
 *  mặc định theo kind (keyword -> true, page -> false). */
function isOnlyNotable(follow: Follow): boolean {
  return follow.only_notable ?? follow.kind === "keyword";
}

export default function TheoDoiPage() {
  const { user, loading: authLoading } = useAuth();
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [follows, setFollows] = useState<Follow[]>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [linkHint, setLinkHint] = useState(false);
  const [adding, setAdding] = useState(false);

  const [kind, setKind] = useState<"keyword" | "page">("keyword");
  const [text, setText] = useState("");
  const [pageName, setPageName] = useState("");
  const [country, setCountry] = useState("");
  const [industry, setIndustry] = useState("");
  const [spend, setSpend] = useState("");
  // Mặc định theo tab: từ khóa -> chỉ báo ad nổi bật; page -> báo mọi ad mới.
  const [onlyNotable, setOnlyNotable] = useState(true);

  const handleKindChange = (v: string) => {
    const next = v as "keyword" | "page";
    setKind(next);
    setOnlyNotable(next === "keyword");
  };

  useEffect(() => {
    document.title = "Theo dõi qua Telegram | Ads Spy Tool";
  }, []);

  const authFetch = useCallback(async (input: string, init?: RequestInit) => {
    const { data: { session } } = await supabase.auth.getSession();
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

  const handleAddFollow = async () => {
    const filters: Follow["filters"] = {};
    if (kind === "keyword") {
      if (!text.trim()) {
        toast.error("Nhập từ khóa cần theo dõi");
        return;
      }
      filters.text = text.trim();
    } else {
      if (!pageName.trim()) {
        toast.error("Nhập tên page cần theo dõi");
        return;
      }
      filters.page_name = pageName.trim();
    }
    if (country) filters.country = country;
    if (industry) filters.industry = industry;
    if (spend) filters.estimated_spend = spend;

    setAdding(true);
    try {
      const res = await authFetch("/api/telegram/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, filters, only_notable: onlyNotable }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.error === "UPGRADE_REQUIRED" || data?.error === "LIMIT_REACHED") {
          toast.error(data?.message || "Gói của bạn không tạo thêm được theo dõi");
        } else {
          toast.error(data?.error || "Thêm theo dõi thất bại");
        }
        return;
      }
      toast.success("Đã thêm theo dõi");
      setText("");
      setPageName("");
      setCountry("");
      setIndustry("");
      setSpend("");
      setOnlyNotable(kind === "keyword");
      loadAll();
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

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <Bell className="h-6 w-6 text-primary" />
            Theo dõi qua Telegram
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Mỗi đêm sau khi dữ liệu cập nhật, hệ thống quét ad mới khớp theo dõi của bạn và
            gửi vào Telegram. Gói Ultra báo ngay từng ad mới; gói Không Giới Hạn gom 1 bản
            digest mỗi ngày.
          </p>
        </div>

        {authLoading || loading ? (
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </CardContent>
          </Card>
        ) : !user ? (
          <Card>
            <CardHeader>
              <CardTitle>Đăng nhập để dùng Theo dõi</CardTitle>
              <CardDescription>
                Tính năng báo qua Telegram cần tài khoản để nối chat Telegram với đúng user.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild>
                <Link href="/login">
                  <LogIn className="mr-2 h-4 w-4" />
                  Đăng nhập
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Kết nối Telegram */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Send className="h-5 w-5 text-primary" />
                  Kết nối Telegram
                </CardTitle>
                <CardDescription>
                  Mỗi tài khoản nối với 1 chat riêng với bot @ads_spy_tool_bot — mọi báo chỉ gửi
                  vào chat của bạn.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {status?.connected ? (
                  <>
                    <div className="flex items-center gap-2 text-sm">
                      <Badge className="bg-primary text-primary-foreground">
                        <Check className="mr-1 h-3 w-3" />
                        Đã kết nối
                      </Badge>
                      <span className="text-foreground">
                        {status.telegram_username ? `@${status.telegram_username}` : "Telegram"}
                      </span>
                      <span className="text-muted-foreground">
                        • Gói {planLabel(plan)}
                      </span>
                    </div>
                    <Button variant="outline" onClick={handleDisconnect} disabled={disconnecting}>
                      {disconnecting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Unlink className="mr-2 h-4 w-4" />
                      )}
                      Ngắt kết nối
                    </Button>
                  </>
                ) : (
                  <>
                    <Button onClick={handleConnect} disabled={connecting}>
                      {connecting ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Link2 className="mr-2 h-4 w-4" />
                      )}
                      Kết nối Telegram
                    </Button>
                    {linkHint && (
                      <p className="text-sm text-muted-foreground">
                        Đã mở Telegram — bấm <strong>Start</strong> trong chat với bot để hoàn tất.
                        Link chỉ dùng được 15 phút; hết hạn thì bấm kết nối lại để lấy link mới.
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Upsell cho Free */}
            {plan === "free" ? (
              <Card className="border-primary/40">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Crown className="h-5 w-5 text-primary" />
                    Theo dõi chỉ dành cho gói Không Giới Hạn và Ultra
                  </CardTitle>
                  <CardDescription>
                    Gói Không Giới Hạn: tối đa 5 theo dõi, báo gom 1 lần/ngày. Gói Ultra: không
                    giới hạn theo dõi, báo ngay khi có ad mới.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button asChild>
                    <Link href="/pricing">Xem bảng giá & nâng cấp</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Thêm theo dõi */}
                <Card>
                  <CardHeader>
                    <CardTitle>Thêm theo dõi</CardTitle>
                    <CardDescription>
                      {plan === "unlimited"
                        ? `Bạn đang dùng ${follows.length}/5 theo dõi.`
                        : "Gói Ultra: không giới hạn số theo dõi."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Tabs value={kind} onValueChange={handleKindChange}>
                      <TabsList>
                        <TabsTrigger value="keyword">Theo từ khóa</TabsTrigger>
                        <TabsTrigger value="page">Theo page</TabsTrigger>
                      </TabsList>
                    </Tabs>

                    {kind === "keyword" ? (
                      <div className="space-y-2">
                        <Label htmlFor="follow-text">Từ khóa</Label>
                        <Input
                          id="follow-text"
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          placeholder="vd: giảm cân"
                        />
                        <p className="text-xs text-muted-foreground">
                          Chỉ báo khi cụm từ xuất hiện đúng trong ad (không khớp rời từng từ).
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Label htmlFor="follow-page">Tên page</Label>
                        <Input
                          id="follow-page"
                          value={pageName}
                          onChange={(e) => setPageName(e.target.value)}
                          placeholder="vd: Điện Máy Xanh"
                        />
                        <p className="text-xs text-muted-foreground">
                          Báo khi page này ra ad mới (khớp tên, không phân biệt dấu).
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="space-y-2">
                        <Label>Quốc gia</Label>
                        <Select value={country || "all"} onValueChange={(v) => setCountry(v === "all" ? "" : v)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Tất cả" />
                          </SelectTrigger>
                          <SelectContent>
                            {COUNTRY_OPTIONS.map((c) => (
                              <SelectItem key={c.value || "all"} value={c.value || "all"}>
                                {c.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Ngành</Label>
                        <Select value={industry || "all"} onValueChange={(v) => setIndustry(v === "all" ? "" : v)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Tất cả" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">Tất cả ngành</SelectItem>
                            {INDUSTRIES.map((i) => (
                              <SelectItem key={i.value} value={i.value}>
                                {i.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Mức spend</Label>
                        <Select value={spend || "all"} onValueChange={(v) => setSpend(v === "all" ? "" : v)}>
                          <SelectTrigger>
                            <SelectValue placeholder="Tất cả" />
                          </SelectTrigger>
                          <SelectContent>
                            {SPEND_OPTIONS.map((s) => (
                              <SelectItem key={s.value || "all"} value={s.value || "all"}>
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-3">
                      <Switch
                        id="follow-only-notable"
                        checked={onlyNotable}
                        onCheckedChange={setOnlyNotable}
                        aria-label="Chỉ báo ad nổi bật"
                      />
                      <div className="space-y-1">
                        <Label htmlFor="follow-only-notable">Chỉ báo ad nổi bật</Label>
                        <p className="text-xs text-muted-foreground">
                          Chỉ báo khi ad đang được nhân bản, điểm cao hoặc vào cờ
                          winner/scale — tắt để báo mọi ad mới.
                        </p>
                      </div>
                    </div>

                    <Button onClick={handleAddFollow} disabled={adding || limitReached}>
                      {adding ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="mr-2 h-4 w-4" />
                      )}
                      Thêm theo dõi
                    </Button>
                    {limitReached && (
                      <p className="text-sm text-muted-foreground">
                        Bạn đã dùng hết 5 theo dõi của gói Không Giới Hạn — xóa bớt hoặc nâng cấp
                        Ultra để thêm.
                      </p>
                    )}
                  </CardContent>
                </Card>

                {/* Danh sách theo dõi */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      Theo dõi của bạn
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={loadAll}
                        title="Tải lại"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                    </CardTitle>
                    <CardDescription>
                      Tắt thì tạm dừng báo cho theo dõi đó (không cần xóa).
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {follows.length === 0 ? (
                      <p className="py-4 text-sm text-muted-foreground">
                        Chưa có theo dõi nào. Thêm theo dõi ở trên để nhận báo ad mới qua Telegram.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {follows.map((follow) => (
                          <div
                            key={follow.id}
                            className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate font-medium text-foreground">
                                  {follow.label}
                                </span>
                                <Badge variant="secondary">
                                  {follow.kind === "page" ? "Page" : "Từ khóa"}
                                </Badge>
                                <Badge
                                  variant={isOnlyNotable(follow) ? "secondary" : "outline"}
                                >
                                  {isOnlyNotable(follow) ? "Chỉ ad nổi bật" : "Tất cả ad mới"}
                                </Badge>
                                {!follow.is_active && (
                                  <Badge variant="outline">Đã tắt</Badge>
                                )}
                              </div>
                              <p className="mt-1 truncate text-xs text-muted-foreground">
                                {filtersSummary(follow)}
                              </p>
                            </div>
                            <Switch
                              checked={follow.is_active}
                              onCheckedChange={() => handleToggleFollow(follow)}
                              aria-label="Bật/tắt theo dõi"
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteFollow(follow)}
                              title="Xóa theo dõi"
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
