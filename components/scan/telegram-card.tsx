"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  Unlink,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { useLanguage } from "@/contexts/language-context";
import {
  createTelegramLink,
  disconnectTelegram,
  TelegramLegacyError,
} from "@/lib/scan/client";
import { formatScanDateTime } from "@/lib/scan/labels";
import type { TelegramStatusResponse } from "@/lib/scan/types";

interface TelegramCardProps {
  status: TelegramStatusResponse | null;
  loading: boolean;
  error: string | null;
  telegramAllowed: boolean | null;
  dailyMessageLimit: number;
  dailyMessageUsed?: number;
  onRefresh: () => void | Promise<void>;
}

export function TelegramCard({
  status,
  loading,
  error,
  telegramAllowed,
  dailyMessageLimit,
  dailyMessageUsed,
  onRefresh,
}: TelegramCardProps) {
  const { t, isZh } = useLanguage();
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [pendingLink, setPendingLink] = useState<{
    url: string;
    expiresMinutes: number;
  } | null>(null);

  const handleConnect = async () => {
    if (!telegramAllowed) return;
    setConnecting(true);
    try {
      const result = await createTelegramLink();
      setPendingLink({
        url: result.deep_link,
        expiresMinutes: result.expires_in_minutes,
      });
      if (typeof window !== "undefined") {
        window.open(result.deep_link, "_blank", "noopener,noreferrer");
      }
      toast.success(`${t.boQuet.telegram.linkCreated} ${result.expires_in_minutes}m`);
    } catch (err: unknown) {
      if (err instanceof TelegramLegacyError) {
        if (err.code === "ALREADY_LINKED") {
          await onRefresh();
          toast.info(t.boQuet.telegram.connectedBadge);
        } else {
          toast.error(err.message);
        }
      } else {
        toast.error(t.boQuet.errors.loadFailed);
      }
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      await disconnectTelegram();
      setPendingLink(null);
      await onRefresh();
      toast.success(t.boQuet.telegram.disconnectedBadge);
    } catch (err: unknown) {
      if (err instanceof TelegramLegacyError) {
        toast.error(err.message);
      } else {
        toast.error(t.boQuet.errors.loadFailed);
      }
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-card text-card-foreground shadow-sm p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center shrink-0">
            <Send className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-foreground">
                {t.boQuet.telegram.title}
              </h3>
              {!loading && status?.connected && (
                <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  {t.boQuet.telegram.connectedBadge}
                </Badge>
              )}
              {!loading && telegramAllowed && status && !status.connected && (
                <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 text-[11px] font-semibold">
                  {t.boQuet.telegram.disconnectedBadge}
                </Badge>
              )}
              {telegramAllowed === false && (
                <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 text-[11px] font-semibold">
                  <Lock className="h-3 w-3 mr-1" />
                  {t.boQuet.quota.planFree}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.boQuet.telegram.desc}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {telegramAllowed === false ? (
            <Button
              asChild
              size="sm"
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Link href="/pricing">{t.boQuet.quota.upgradeCta}</Link>
            </Button>
          ) : loading ? (
            <div className="h-9 w-36 rounded-xl bg-slate-200 animate-pulse" />
          ) : error ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              className="rounded-xl border-border text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              {t.boQuet.actions.retry}
            </Button>
          ) : status?.connected ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disconnecting}
                  className="rounded-xl border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-semibold cursor-pointer"
                >
                  {disconnecting ? (
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Unlink className="h-3.5 w-3.5 mr-1.5" />
                  )}
                  {t.boQuet.telegram.disconnectBtn}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t.boQuet.telegram.disconnectTitle}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t.boQuet.telegram.disconnectDesc}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t.boQuet.actions.cancel}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDisconnect}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {t.boQuet.telegram.disconnectBtn}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : telegramAllowed === true ? (
            <>
              <Button
                type="button"
                size="sm"
                onClick={handleConnect}
                disabled={connecting}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                {connecting ? (
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Link2 className="h-3.5 w-3.5 mr-1.5" />
                )}
                {t.boQuet.telegram.connectBtn}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRefresh}
                className="rounded-xl border-border text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                {t.boQuet.telegram.checkAgainBtn}
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {telegramAllowed === false ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
          {t.boQuet.telegram.freeLock}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1 border-t border-border">
          <span className="inline-flex items-center gap-1.5">
            <Bell className="h-3.5 w-3.5 text-sky-600" />
            <span>{t.boQuet.telegram.digestNote}</span>
          </span>
          {dailyMessageLimit > 0 && (
            <span className="font-mono text-foreground">
              {typeof dailyMessageUsed === "number"
                ? `${dailyMessageUsed}/${dailyMessageLimit}`
                : `≤ ${dailyMessageLimit}`}{" "}
              {isZh ? "条/天" : "tin/ngày"}
            </span>
          )}
          {status?.connected && (
            <span className="text-foreground">
              {status.telegram_username ? `@${status.telegram_username}` : "—"} ·{" "}
              {t.boQuet.telegram.connectedAt}:{" "}
              <span className="font-mono">
                {formatScanDateTime(status.connected_at, isZh)}
              </span>
            </span>
          )}
        </div>
      )}

      {pendingLink && !status?.connected && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs text-sky-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            {t.boQuet.telegram.linkCreated}{" "}
            <strong className="font-mono">{pendingLink.expiresMinutes}</strong>{" "}
            {isZh ? "分钟。" : "phút."}
          </span>
          <a
            href={pendingLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:underline"
          >
            <span>Telegram Bot</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
    </div>
  );
}

