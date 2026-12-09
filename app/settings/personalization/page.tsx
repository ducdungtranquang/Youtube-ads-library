"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, Loader2, LogIn, Save, SlidersHorizontal } from "lucide-react";
import { Header } from "@/components/header";
import { DeleteAccountSection } from "@/components/account/delete-account-section";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";
import { INDUSTRIES } from "@/lib/constants/industries";
import {
  BUDGET_OPTIONS,
  BudgetRange,
  MARKET_OPTIONS,
  MarketCode,
  USE_CASE_OPTIONS,
  UseCaseType,
  UserPreferences,
} from "@/lib/personalization";

export default function PersonalizationSettingsPage() {
  const { user, loading: authLoading } = useAuth();
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [saving, setSaving] = useState(false);

  const [existingPrefs, setExistingPrefs] = useState<UserPreferences | null>(null);
  const [markets, setMarkets] = useState<MarketCode[]>([]);
  const [industries, setIndustries] = useState<string[]>([]);
  const [budgetRange, setBudgetRange] = useState<BudgetRange | null>(null);
  const [useCase, setUseCase] = useState<UseCaseType | null>(null);

  useEffect(() => {
    document.title = "Cá nhân hóa bộ lọc | Ads Spy Tool";
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      setLoadingPrefs(false);
      return;
    }

    let cancelled = false;
    const loadPreferences = async () => {
      setLoadingPrefs(true);
      try {
        const { data, error } = await supabase
          .from("user_preferences")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!cancelled && !error && data) {
          const prefs = data as UserPreferences;
          setExistingPrefs(prefs);
          setMarkets(
            Array.isArray(prefs.markets)
              ? prefs.markets.filter((m): m is MarketCode =>
                  MARKET_OPTIONS.some((opt) => opt.value === m)
                )
              : []
          );
          setIndustries(Array.isArray(prefs.industries) ? prefs.industries : []);
          setBudgetRange(prefs.budget_range ?? null);
          setUseCase(prefs.use_case ?? null);
        }
      } catch {
        // Lỗi Supabase -> giữ form trống để người dùng thiết lập lại
      } finally {
        if (!cancelled) {
          setLoadingPrefs(false);
        }
      }
    };

    loadPreferences();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user?.id]);

  const toggleMarket = (value: MarketCode) => {
    setMarkets((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const toggleIndustry = (value: string) => {
    setIndustries((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const handleSave = async () => {
    if (!user?.id) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const payload = {
        user_id: user.id,
        markets,
        industries,
        budget_range: budgetRange,
        use_case: useCase,
        onboarded_at: existingPrefs?.onboarded_at ?? nowIso,
        onboarding_skipped_at: existingPrefs?.onboarding_skipped_at ?? null,
        updated_at: nowIso,
      };

      const { data, error } = await supabase
        .from("user_preferences")
        .upsert(payload, { onConflict: "user_id" })
        .select()
        .single();

      if (error) throw error;
      if (data) {
        setExistingPrefs(data as UserPreferences);
      }
      toast.success("Đã lưu cài đặt cá nhân hóa");
    } catch {
      toast.error("Không thể lưu cài đặt, vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header />

      <main className="container max-w-3xl px-4 py-8 md:py-12">
        {authLoading || loadingPrefs ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mb-3" />
            <p className="text-sm font-medium text-slate-500">Đang tải cài đặt cá nhân hóa...</p>
          </div>
        ) : !user ? (
          <Card className="max-w-md mx-auto border border-slate-200 bg-white shadow-xl rounded-2xl">
            <CardContent className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 mb-5 border border-indigo-100">
                <LogIn className="h-7 w-7" />
              </div>
              <h1 className="mb-2 text-xl font-bold text-slate-900">Đăng nhập để tùy chỉnh cá nhân hóa</h1>
              <p className="mb-6 text-sm text-slate-500">
                Cài đặt thị trường và ngành hàng mặc định chỉ khả dụng cho tài khoản đã đăng nhập.
              </p>
              <Button asChild className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl w-full max-w-[200px]">
                <Link href="/login?redirect=/settings/personalization">
                  Đăng nhập
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <Link
                  href="/facebook-ads-search"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 mb-2"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Quay lại tìm kiếm Facebook Ads
                </Link>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
                  <SlidersHorizontal className="h-6 w-6 text-indigo-600" />
                  Cá nhân hóa tìm kiếm
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Tùy chỉnh thị trường, ngành hàng và mục tiêu để áp dụng làm bộ lọc mặc định khi mở trang tìm kiếm.
                </p>
              </div>
            </div>

            <Card className="border-slate-200 bg-white shadow-sm rounded-2xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">1. Thị trường hay chạy ads</CardTitle>
                <CardDescription>Chọn một hoặc nhiều thị trường (thị trường đầu tiên sẽ làm mặc định).</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MARKET_OPTIONS.map((opt) => {
                  const selected = markets.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleMarket(opt.value)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-all cursor-pointer ${
                        selected
                          ? "bg-indigo-50 border-indigo-500 text-indigo-900 shadow-2xs"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span>{opt.flag}</span>
                        <span>{opt.label}</span>
                      </span>
                      {selected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm rounded-2xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">2. Mặt hàng / ngành hay chạy</CardTitle>
                <CardDescription>Chọn một hoặc nhiều ngành (ngành đầu tiên sẽ làm mặc định).</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {INDUSTRIES.map((ind) => {
                  const selected = industries.includes(ind.value);
                  return (
                    <button
                      key={ind.value}
                      type="button"
                      onClick={() => toggleIndustry(ind.value)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-all cursor-pointer ${
                        selected
                          ? "bg-indigo-50 border-indigo-500 text-indigo-900 shadow-2xs"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate">{ind.label}</span>
                      {selected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm rounded-2xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">3. Ngân sách ads / tháng</CardTitle>
                <CardDescription>Chọn mức ngân sách hiện tại của bạn.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BUDGET_OPTIONS.map((opt) => {
                  const selected = budgetRange === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setBudgetRange(selected ? null : opt.value)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-all cursor-pointer ${
                        selected
                          ? "bg-indigo-50 border-indigo-500 text-indigo-900 shadow-2xs"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm rounded-2xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold">4. Mục đích sử dụng chính</CardTitle>
                <CardDescription>Chọn mục tiêu bạn dùng tool nhiều nhất.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {USE_CASE_OPTIONS.map((opt) => {
                  const selected = useCase === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setUseCase(selected ? null : opt.value)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-all cursor-pointer ${
                        selected
                          ? "bg-indigo-50 border-indigo-500 text-indigo-900 shadow-2xs"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="outline" asChild className="rounded-xl">
                <Link href="/facebook-ads-search">Hủy</Link>
              </Button>
              <Button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-6 cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Lưu cài đặt
                  </>
                )}
              </Button>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <DeleteAccountSection />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

