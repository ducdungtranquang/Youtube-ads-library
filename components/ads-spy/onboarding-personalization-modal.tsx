"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { INDUSTRIES } from "@/lib/constants/industries";
import {
  BUDGET_OPTIONS,
  BudgetRange,
  MARKET_OPTIONS,
  USE_CASE_OPTIONS,
  UseCaseType,
  UserPreferences,
} from "@/lib/personalization";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  DollarSign,
  Globe,
  Loader2,
  ShoppingBag,
  Sparkles,
  Target,
} from "lucide-react";
import { toast } from "sonner";

interface OnboardingPersonalizationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  initialPreferences?: UserPreferences | null;
  onCompleted: (prefs: UserPreferences) => void;
  onSkipped: (prefs: UserPreferences) => void;
}

const TOTAL_STEPS = 4;

export function OnboardingPersonalizationModal({
  open,
  onOpenChange,
  userId,
  initialPreferences,
  onCompleted,
  onSkipped,
}: OnboardingPersonalizationModalProps) {
  const [step, setStep] = useState(1);
  const [markets, setMarkets] = useState<string[]>(initialPreferences?.markets || []);
  const [industries, setIndustries] = useState<string[]>(initialPreferences?.industries || []);
  const [budgetRange, setBudgetRange] = useState<BudgetRange | null>(
    initialPreferences?.budget_range || null
  );
  const [useCase, setUseCase] = useState<UseCaseType | null>(
    initialPreferences?.use_case || null
  );
  const [saving, setSaving] = useState(false);

  const toggleMultiValue = (
    val: string,
    current: string[],
    setter: (next: string[]) => void
  ) => {
    if (current.includes(val)) {
      setter(current.filter((item) => item !== val));
    } else {
      setter([...current, val]);
    }
  };

  const handleSave = async (isSkipAll: boolean) => {
    if (!userId || saving) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const payload: UserPreferences = isSkipAll
        ? {
            user_id: userId,
            markets: initialPreferences?.markets || [],
            industries: initialPreferences?.industries || [],
            budget_range: initialPreferences?.budget_range || null,
            use_case: initialPreferences?.use_case || null,
            onboarded_at: initialPreferences?.onboarded_at || null,
            onboarding_skipped_at: nowIso,
            updated_at: nowIso,
          }
        : {
            user_id: userId,
            markets,
            industries,
            budget_range: budgetRange,
            use_case: useCase,
            onboarded_at: nowIso,
            onboarding_skipped_at: initialPreferences?.onboarding_skipped_at || null,
            updated_at: nowIso,
          };

      const { data, error } = await supabase
        .from("user_preferences")
        .upsert(payload, { onConflict: "user_id" })
        .select()
        .single();

      if (error) {
        console.warn("[Personalization] Upsert failed:", error.message);
        onOpenChange(false);
        return;
      }

      const saved: UserPreferences = data ? (data as UserPreferences) : payload;
      if (isSkipAll) {
        onSkipped(saved);
      } else {
        toast.success("Đã lưu thiết lập cá nhân hóa và áp dụng bộ lọc mặc định!");
        onCompleted(saved);
      }
      onOpenChange(false);
    } catch (err) {
      console.warn("[Personalization] Unexpected error:", err);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSkipStep = () => {
    if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
    } else {
      handleSave(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !saving) {
          handleSave(true);
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-w-xl max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl p-0 border-slate-200 bg-white"
      >
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-6 py-5 text-white">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>Cá nhân hóa bộ lọc • Bước {step}/{TOTAL_STEPS}</span>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
              className="text-xs font-medium text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer disabled:opacity-50"
            >
              Bỏ qua tất cả
            </button>
          </div>

          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl font-bold text-white text-left">
              {step === 1 && "Thị trường bạn hay chạy ads?"}
              {step === 2 && "Mặt hàng / ngành hàng bạn quan tâm?"}
              {step === 3 && "Ngân sách chạy ads hàng tháng?"}
              {step === 4 && "Bạn dùng công cụ chủ yếu để làm gì?"}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-300 text-left">
              {step === 1 && "Chọn một hoặc nhiều thị trường để đặt làm bộ lọc quốc gia mặc định."}
              {step === 2 && "Chọn các ngành hàng bạn thường xuyên tìm kiếm để ưu tiên hiển thị."}
              {step === 3 && "Chọn mức ngân sách ước tính giúp hệ thống tối ưu gợi ý phù hợp."}
              {step === 4 && "Chọn mục đích chính của bạn khi sử dụng Ads Spy Tool."}
            </DialogDescription>
          </DialogHeader>

          {/* Progress Bar */}
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-indigo-400 transition-all duration-300 rounded-full"
              style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
            />
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {step === 1 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-2">
                <Globe className="h-4 w-4 text-indigo-600" />
                <span>Có thể chọn nhiều thị trường</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MARKET_OPTIONS.map((opt) => {
                  const selected = markets.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleMultiValue(opt.value, markets, setMarkets)}
                      className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold"
                          : "border-slate-200 bg-white hover:border-slate-300 text-slate-700 font-medium"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-sm">
                        <span className="text-lg leading-none">{opt.flag}</span>
                        <span>{opt.label}</span>
                      </span>
                      {selected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-2">
                <ShoppingBag className="h-4 w-4 text-indigo-600" />
                <span>Có thể chọn nhiều ngành hàng</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {INDUSTRIES.map((ind) => {
                  const selected = industries.includes(ind.value);
                  return (
                    <button
                      key={ind.value}
                      type="button"
                      onClick={() => toggleMultiValue(ind.value, industries, setIndustries)}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm transition-all cursor-pointer ${
                        selected
                          ? "border-indigo-600 bg-indigo-50 text-indigo-900 font-bold"
                          : "border-slate-200 bg-white hover:border-slate-300 text-slate-700 font-medium"
                      }`}
                    >
                      <span className="truncate">{ind.label}</span>
                      {selected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-2">
                <DollarSign className="h-4 w-4 text-indigo-600" />
                <span>Chọn 1 mức ngân sách</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BUDGET_OPTIONS.map((opt) => {
                  const selected = budgetRange === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setBudgetRange(opt.value)}
                      className={`flex items-center justify-between gap-2 p-3.5 rounded-2xl border-2 text-left text-sm transition-all cursor-pointer ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold"
                          : "border-slate-200 bg-white hover:border-slate-300 text-slate-700 font-medium"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 mb-2">
                <Target className="h-4 w-4 text-indigo-600" />
                <span>Chọn 1 mục đích chính</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                {USE_CASE_OPTIONS.map((opt) => {
                  const selected = useCase === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setUseCase(opt.value)}
                      className={`flex items-center justify-between gap-2 p-3.5 rounded-2xl border-2 text-left text-sm transition-all cursor-pointer ${
                        selected
                          ? "border-indigo-600 bg-indigo-50/70 text-indigo-950 font-bold"
                          : "border-slate-200 bg-white hover:border-slate-300 text-slate-700 font-medium"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <div>
            {step > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => setStep((s) => s - 1)}
                className="h-9 px-3 rounded-xl border-slate-300 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                Quay lại
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={handleSkipStep}
              className="h-9 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Bỏ qua
            </Button>

            {step < TOTAL_STEPS ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setStep((s) => s + 1)}
                className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                Tiếp theo
                <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="h-9 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    Hoàn tất &amp; Áp dụng
                    <Check className="h-3.5 w-3.5 ml-1.5" />
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

