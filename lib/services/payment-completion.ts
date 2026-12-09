import { SupabaseClient } from '@supabase/supabase-js'
import { notifyPaymentSuccess } from './payment-notifier'

export interface CompletePaymentParams {
  supabaseAdmin: SupabaseClient
  orderCode: string | number
  amount: number
  userId: string
  userEmail?: string | null
  referralCode?: string | null
  planId?: string | null
  paymentRecord?: {
    id?: string | number
    status?: string | null
    referral_code?: string | null
    plan_id?: string | null
  } | null
}

/**
 * Safely updates a payment row to 'completed', falling back if optional timestamp
 * columns (updated_at / paid_at) do not exist in the table schema.
 * Returns true if this call transitioned a non-completed row to 'completed'.
 */
async function markPaymentRowCompleted(
  supabaseAdmin: SupabaseClient,
  paymentId: string | number
): Promise<boolean> {
  const nowIso = new Date().toISOString()
  const payloads: Array<Record<string, string>> = [
    { status: 'completed', paid_at: nowIso, updated_at: nowIso },
    { status: 'completed', paid_at: nowIso },
    { status: 'completed' },
  ]

  for (const payload of payloads) {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .update(payload)
      .eq('id', paymentId)
      .neq('status', 'completed')
      .select('id')

    if (!error) {
      return Array.isArray(data) && data.length > 0
    }

    // Retry without optional columns only when column-missing error occurs (42703 / PGRST204)
    const errMsg = `${error.code || ''} ${error.message || ''}`.toLowerCase()
    const isMissingColumn =
      error.code === '42703' ||
      error.code === 'PGRST204' ||
      errMsg.includes('column') ||
      errMsg.includes('schema cache')

    if (!isMissingColumn) {
      console.error('[PaymentCompletion] Failed to update payments status:', error)
      return false
    }
  }

  return false
}

export async function completePaymentOrder(params: CompletePaymentParams): Promise<{
  newlyCompleted: boolean
  durationMonths: number
}> {
  const {
    supabaseAdmin,
    orderCode,
    amount,
    userId,
    userEmail,
    referralCode,
    planId,
    paymentRecord,
  } = params

  const resolvedPlan = ((planId || paymentRecord?.plan_id || 'unlimited').toLowerCase() === 'ultra')
    ? 'ultra'
    : 'unlimited'

  const subscriptionStart = new Date()
  const subscriptionEnd = new Date()
  let durationMonths = 1
  if (resolvedPlan === 'ultra') {
    if (amount >= 3000000) {
      durationMonths = 12
    } else if (amount >= 900000) {
      durationMonths = 3
    }
  } else {
    if (amount >= 900000) {
      durationMonths = 12
    } else if (amount >= 250000) {
      durationMonths = 3
    }
  }
  subscriptionEnd.setMonth(subscriptionEnd.getMonth() + durationMonths)

  const isUnlimitedYearlyUpgrade = resolvedPlan === 'unlimited' && durationMonths === 12
  const effectivePlan = (resolvedPlan === 'ultra' || isUnlimitedYearlyUpgrade) ? 'ultra' : 'unlimited'

  // 1. Upgrade user profile to unlimited or ultra (Unlimited 12M automatically upgrades to Ultra)
  const profilePayload: Record<string, any> = {
    id: userId,
    subscription_status: effectivePlan,
    subscription_plan: effectivePlan,
    subscription_start: subscriptionStart.toISOString(),
    subscription_end: subscriptionEnd.toISOString(),
    updated_at: new Date().toISOString(),
  }
  if (userEmail) {
    profilePayload.email = userEmail
  }

  const { error: profileError } = await supabaseAdmin
    .from('user_profiles')
    .upsert(profilePayload, { onConflict: 'id' })

  if (profileError) {
    console.error('[PaymentCompletion] Profile update error:', profileError)
    throw new Error('Failed to update user profile')
  }

  // 2. Atomically transition payment record to 'completed'
  let newlyCompleted = false
  if (paymentRecord?.id) {
    newlyCompleted = await markPaymentRowCompleted(supabaseAdmin, paymentRecord.id)
  } else {
    const { error: insertError } = await supabaseAdmin
      .from('payments')
      .insert({
        order_code: orderCode,
        user_id: userId,
        user_email: userEmail || null,
        plan_id: resolvedPlan,
        amount,
        status: 'completed',
        paid_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      })

    if (insertError) {
      console.error('[PaymentCompletion] Failed to insert completed payment:', insertError)
    } else {
      newlyCompleted = true
    }
  }

  // 3. Credit 20% affiliate commission only once on first completion
  const activeRefCode = (referralCode || paymentRecord?.referral_code || '').trim().toUpperCase()
  if (newlyCompleted && activeRefCode) {
    try {
      const { data: partner } = await supabaseAdmin
        .from('affiliate_partners')
        .select('*')
        .eq('referral_code', activeRefCode)
        .maybeSingle()

      if (partner && partner.id !== userId) {
        const commission = Math.round(amount * 0.20)
        await supabaseAdmin
          .from('affiliate_commissions')
          .insert({
            affiliate_id: partner.id,
            referred_user_id: userId,
            referred_email: userEmail || null,
            order_code: orderCode,
            plan_name: isUnlimitedYearlyUpgrade
              ? 'Gói Unlimited Năm (Nâng cấp Ultra 1-1)'
              : effectivePlan === 'ultra'
                ? 'Gói Ultra 1-1'
                : 'Gói Unlimited',
            order_amount: amount,
            commission_rate: 0.20,
            commission_amount: commission,
            status: 'completed',
          })

        await supabaseAdmin
          .from('affiliate_partners')
          .update({
            balance: Number(partner.balance || 0) + commission,
            total_earned: Number(partner.total_earned || 0) + commission,
            total_conversions: Number(partner.total_conversions || 0) + 1,
            updated_at: new Date().toISOString(),
          })
          .eq('id', partner.id)
      }
    } catch (affErr) {
      console.error('[PaymentCompletion] Affiliate commission error:', affErr)
    }
  }

  // 4. Await Slack, Admin Email & Customer Thank-You Email so serverless runtime never drops them
  if (newlyCompleted) {
    try {
      let resolvedEmail = userEmail?.trim() || null
      if (!resolvedEmail) {
        const { data: profileRow } = await supabaseAdmin
          .from('user_profiles')
          .select('email')
          .eq('id', userId)
          .maybeSingle()
        resolvedEmail = profileRow?.email || null
      }
      if (!resolvedEmail) {
        const { data: authData } = await supabaseAdmin.auth.admin.getUserById(userId)
        resolvedEmail = authData?.user?.email || null
      }

      await notifyPaymentSuccess({
        orderCode,
        amount,
        userEmail: resolvedEmail,
        userId,
        planName: 'Gói Unlimited',
        durationMonths,
        referralCode: activeRefCode || null,
        paidAt: new Date(),
        subscriptionEnd,
      })
    } catch (notifyErr) {
      console.error('[PaymentCompletion] Notification dispatch failed:', notifyErr)
    }
  }

  return { newlyCompleted, durationMonths }
}

