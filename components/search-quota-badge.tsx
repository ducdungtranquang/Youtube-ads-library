'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Sparkles, Zap, ShieldAlert, ArrowUpRight, Loader2, Clock } from 'lucide-react'
import { QuotaStatus, formatSubscriptionEndVi } from '@/lib/search-quota'
import { useLanguage } from '@/contexts/language-context'

interface SearchQuotaBadgeProps {
  quota: QuotaStatus
  loading?: boolean
  onUpgradeClick?: () => void
  className?: string
}

export function SearchQuotaBadge({
  quota,
  loading = false,
  onUpgradeClick,
  className = '',
}: SearchQuotaBadgeProps) {
  const [mounted, setMounted] = useState(false)
  const { t, isZh } = useLanguage()

  useEffect(() => {
    setMounted(true)
  }, [])

  // Tránh mâu thuẫn Hydration (SSR vs Client) hoặc khi đang nạp profile
  if (!mounted || loading) {
    return (
      <div
        className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-slate-50 border border-slate-200 text-slate-500 shadow-2xs ${className}`}
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
        <span>{t.adsSpy.quotaChecking}</span>
      </div>
    )
  }

  const { limit, remaining, isUnlimited, feature, subscriptionEnd, daysRemaining } = quota
  const featureLabel = feature === 'yt' ? 'YouTube' : 'Facebook'
  const formattedEnd = formatSubscriptionEndVi(subscriptionEnd)
  const isExpiringSoon = isUnlimited && daysRemaining != null && daysRemaining <= 5

  if (isUnlimited) {
    return (
      <div
        className={`inline-flex flex-wrap items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${
          isExpiringSoon
            ? 'bg-amber-50 border-amber-200 text-amber-900'
            : 'bg-indigo-50 border-indigo-200 text-indigo-700'
        } ${className}`}
      >
        <Zap className={`h-3.5 w-3.5 ${isExpiringSoon ? 'text-amber-600' : 'text-indigo-600'}`} />
        <span>{t.adsSpy.quotaUnlimited}</span>
        {formattedEnd && (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              isExpiringSoon
                ? 'bg-amber-200/70 text-amber-950'
                : 'bg-indigo-100/80 text-indigo-800'
            }`}
          >
            <Clock className="h-3 w-3" />
            <span>
              {isZh ? "到期:" : "HSD:"} {formattedEnd}
              {isExpiringSoon ? (isZh ? ` (剩 ${daysRemaining} 天)` : ` (còn ${daysRemaining} ngày)`) : ''}
            </span>
          </span>
        )}
        {isExpiringSoon && (
          <Link
            href="/pricing"
            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-indigo-700 hover:text-indigo-900 underline ml-0.5"
          >
            {isZh ? "续费" : "Gia hạn"}
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        )}
      </div>
    )
  }

  // Free plan
  const hasRemaining = remaining > 0

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border shadow-2xs transition-colors ${
        hasRemaining
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-rose-50 border-rose-200 text-rose-900 animate-pulse'
      } ${className}`}
    >
      <span className="flex items-center gap-1.5">
        {hasRemaining ? (
          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
        ) : (
          <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
        )}
        <span>
          {isZh ? `免费版 (${featureLabel})：` : `Gói Miễn phí (${featureLabel}): `}
          {hasRemaining ? (
            <span>
              {isZh ? "今日剩余 " : "Còn "}
              <strong className="text-emerald-700 font-bold">
                {remaining}/{limit} {isZh ? "次" : "lượt"}
              </strong>
              {isZh ? "" : " hôm nay"}
            </span>
          ) : (
            <strong className="text-rose-700 font-bold">
              {isZh ? `今日次数已用完 (0/${limit})` : `Hết lượt hôm nay (0/${limit})`}
            </strong>
          )}
        </span>
      </span>

      {onUpgradeClick ? (
        <button
          type="button"
          onClick={onUpgradeClick}
          className="inline-flex items-center gap-0.5 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer ml-1"
        >
          {isZh ? "升级无限版" : "Nâng cấp Unlimited"}
          <ArrowUpRight className="h-3 w-3" />
        </button>
      ) : (
        <Link
          href="/pricing"
          className="inline-flex items-center gap-0.5 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 underline ml-1"
        >
          {isZh ? "升级无限版" : "Nâng cấp Unlimited"}
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  )
}
