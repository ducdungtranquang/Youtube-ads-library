"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase";

const CONFIRM_KEYWORD = "XÓA";

export function DeleteAccountSection() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isConfirmed = confirmText.trim().toUpperCase() === CONFIRM_KEYWORD;

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isDeleting]);

  if (!user) return null;

  const handleOpenModal = () => {
    setConfirmText("");
    setErrorMessage(null);
    setIsOpen(true);
  };

  const handleCloseModal = () => {
    if (isDeleting) return;
    setIsOpen(false);
    setConfirmText("");
    setErrorMessage(null);
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmed || isDeleting) return;

    setIsDeleting(true);
    setErrorMessage(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const headers: Record<string, string> = {};
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }

      const response = await fetch("/api/user/delete-account", {
        method: "DELETE",
        headers,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Không thể xóa tài khoản. Vui lòng thử lại.");
      }

      await signOut();
      setIsOpen(false);
      toast.success("Tài khoản của bạn đã được xóa vĩnh viễn.");
      router.push("/");
      router.refresh();
    } catch (error: any) {
      const msg = error?.message || "Đã xảy ra lỗi khi xóa tài khoản.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <Card
        id="delete-account"
        className="border-rose-200 bg-rose-50/40 shadow-sm rounded-2xl scroll-mt-24"
      >
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2.5 text-rose-700">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-600 shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-rose-950">
                Vùng nguy hiểm — Xóa tài khoản
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm text-rose-700/90 mt-0.5">
                Hành động này sẽ xóa vĩnh viễn tài khoản và không thể hoàn tác.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-0">
          <p className="text-sm text-slate-700 leading-relaxed">
            Toàn bộ dữ liệu cá nhân, bộ lọc đã lưu, mục yêu thích và thông tin gói dịch vụ gắn với{" "}
            <strong className="font-semibold text-slate-900">{user.email}</strong> sẽ bị xóa vĩnh viễn.
          </p>
          <Button
            type="button"
            variant="destructive"
            onClick={handleOpenModal}
            className="min-h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0 cursor-pointer transition-colors"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Xóa tài khoản
          </Button>
        </CardContent>
      </Card>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={handleCloseModal}
              disabled={isDeleting}
              aria-label="Đóng hộp thoại xác nhận xóa tài khoản"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-start gap-3.5 pr-8">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="delete-account-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Xác nhận xóa tài khoản
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Bạn sắp xóa vĩnh viễn tài khoản{" "}
                  <strong className="text-slate-900">{user.email}</strong>.
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900 space-y-1.5">
              <p className="font-semibold">Sau khi xóa, bạn sẽ mất vĩnh viễn:</p>
              <ul className="list-disc pl-4 space-y-1 text-rose-800">
                <li>Thông tin đăng nhập và hồ sơ tài khoản</li>
                <li>Cài đặt cá nhân hóa &amp; danh sách quảng cáo yêu thích</li>
                <li>Quyền truy cập gói dịch vụ hiện tại (nếu còn hạn)</li>
              </ul>
            </div>

            <form onSubmit={handleDeleteAccount} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="delete-account-confirm-input"
                  className="block text-sm font-medium text-slate-800"
                >
                  Nhập <span className="font-bold text-rose-600">{CONFIRM_KEYWORD}</span> để xác nhận
                </label>
                <Input
                  id="delete-account-confirm-input"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={`Nhập ${CONFIRM_KEYWORD}`}
                  autoComplete="off"
                  autoFocus
                  disabled={isDeleting}
                  className="min-h-[44px] rounded-xl border-slate-300 focus-visible:ring-rose-500"
                />
              </div>

              {errorMessage && (
                <p className="text-xs font-medium text-rose-600" role="alert">
                  {errorMessage}
                </p>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseModal}
                  disabled={isDeleting}
                  className="min-h-[44px] rounded-xl cursor-pointer"
                >
                  Hủy bỏ
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={!isConfirmed || isDeleting}
                  className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Đang xóa tài khoản...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4 mr-2" />
                      Xóa vĩnh viễn
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

