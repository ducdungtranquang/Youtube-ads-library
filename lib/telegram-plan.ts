import { createClient } from '@supabase/supabase-js'
import { isSubscriptionExpired } from '@/lib/search-quota'

/**
 * Đọc plan của user cho tính năng "Theo dõi" (báo Telegram).
 * Nguồn DUY NHẤT: bảng Supabase `user_profiles` — xem plan-source.md.
 * Thứ tự ưu tiên giống hệt lib/search-quota.ts getPlan():
 *   subscription_plan -> subscription_status -> user_metadata.subscription_plan -> 'free'
 * Hết hạn (subscription_end đã qua) -> 'free'.
 */

export type AlertPlan = 'free' | 'unlimited' | 'ultra'

/** Số theo dõi tối đa theo plan (-1 = không giới hạn). Quyết định v1 đã chốt. */
export const FOLLOWS_LIMIT: Record<AlertPlan, number> = {
  free: 0,
  unlimited: 5,
  ultra: -1,
}

/** Ultra báo tối đa bao nhiêu tin/user/lần chạy job (job ở server VM dùng hằng số này). */
export const ULTRA_MAX_MESSAGES_PER_RUN = 10

export function normalizeAlertPlan(raw: unknown): AlertPlan {
  const v = String(raw || '').trim().toLowerCase()
  if (v === 'ultra') return 'ultra'
  if (v === 'unlimited' || v === 'business' || v === 'company' || v === 'personal') return 'unlimited'
  return 'free'
}

export function getFollowsLimit(plan: AlertPlan): number {
  return FOLLOWS_LIMIT[plan]
}

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return null
  return createClient(supabaseUrl, serviceKey)
}

/**
 * Đọc plan của 1 user từ `user_profiles` (service_role, như route search-quota đã làm).
 * `metadataPlan` là fallback từ user.user_metadata (lấy sau khi xác thực Bearer token).
 * Không throw — lỗi đọc thì trả 'free' để không chặn cả trang.
 */
export async function getPlanForUser(
  userId: string,
  metadataPlan?: unknown
): Promise<{ plan: AlertPlan; subscriptionEnd: string | null }> {
  const admin = getAdminClient()
  if (!admin) {
    return { plan: normalizeAlertPlan(metadataPlan), subscriptionEnd: null }
  }

  try {
    const { data, error } = await admin
      .from('user_profiles')
      .select('subscription_plan, subscription_status, subscription_end')
      .eq('id', userId)
      .maybeSingle()

    if (error || !data) {
      return { plan: normalizeAlertPlan(metadataPlan), subscriptionEnd: null }
    }

    const raw = data.subscription_plan || data.subscription_status || metadataPlan || 'free'
    let plan = normalizeAlertPlan(raw)
    const subscriptionEnd = (data.subscription_end as string | null) || null
    if (plan !== 'free' && isSubscriptionExpired(subscriptionEnd)) {
      plan = 'free'
    }
    return { plan, subscriptionEnd }
  } catch {
    return { plan: normalizeAlertPlan(metadataPlan), subscriptionEnd: null }
  }
}
