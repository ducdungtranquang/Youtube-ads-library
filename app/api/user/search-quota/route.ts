import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { completePaymentOrder } from '@/lib/services/payment-completion'
import { isSubscriptionExpired } from '@/lib/search-quota'

export const runtime = 'nodejs'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

const supabaseAdmin = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey)
  : null

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')

    if (!userId || !supabaseAdmin) {
      return NextResponse.json({
        plan: 'free',
        limit: 5,
        used: 0,
        remaining: 5,
        isUnlimited: false,
      })
    }

    const { data: profile, error } = await supabaseAdmin
      .from('user_profiles')
      .select('subscription_plan, subscription_status, subscription_end, daily_search_count, last_search_date')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      console.error('Error fetching user profile for search-quota:', error)
      return NextResponse.json(
        { error: 'Database temporarily unavailable' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    let userProfile = profile
    if (!userProfile) {
      // Only auto-create missing user profile when query succeeded and row truly does not exist
      const { data: createdProfile, error: createError } = await supabaseAdmin
        .from('user_profiles')
        .upsert({
          id: userId,
          subscription_plan: 'free',
          subscription_status: 'free',
          daily_search_count: 0,
          last_search_date: new Date().toISOString().split('T')[0],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id', ignoreDuplicates: true })
        .select('subscription_plan, subscription_status, subscription_end, daily_search_count, last_search_date')
        .maybeSingle()

      if (createError) {
        console.error('Error creating missing user profile:', createError)
        return NextResponse.json(
          { error: 'Failed to initialize profile' },
          { status: 500, headers: { 'Cache-Control': 'no-store' } }
        )
      }

      userProfile = createdProfile
    }

    if (!userProfile) {
      return NextResponse.json({
        plan: 'free',
        limit: 5,
        used: 0,
        remaining: 5,
        isUnlimited: false,
      })
    }

    let plan = (userProfile.subscription_plan || userProfile.subscription_status || 'free').toLowerCase()
    let subscriptionEnd = userProfile.subscription_end || null

    // Kiểm tra hết hạn gói: nếu subscription_end đã qua thời điểm hiện tại -> hạ về free
    if (plan !== 'free' && isSubscriptionExpired(subscriptionEnd)) {
      plan = 'free'
      await supabaseAdmin
        .from('user_profiles')
        .update({
          subscription_plan: 'free',
          subscription_status: 'free',
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
    }

    // Auto-recovery: If user is on 'free' plan, check if they have any pending payment that was already transferred
    if (plan === 'free' && supabaseAdmin) {
      try {
        const { data: pendingPayments } = await supabaseAdmin
          .from('payments')
          .select('id, order_code, amount, user_email, referral_code, plan_id')
          .eq('user_id', userId)
          .in('status', ['pending', 'expired'])
          .order('created_at', { ascending: false })
          .limit(10)

        if (pendingPayments && pendingPayments.length > 0) {
          const { payos } = await import('@/lib/payos')
          for (const pendingPayment of pendingPayments) {
            if (!pendingPayment.order_code) continue
            try {
              const numOrderCode = Number(pendingPayment.order_code)
              const paymentInfo = await payos.paymentRequests.get(numOrderCode)
              const totalTxAmount = Array.isArray(paymentInfo.transactions)
                ? paymentInfo.transactions.reduce((sum: number, t: { amount?: number }) => sum + (Number(t.amount) || 0), 0)
                : 0
              const isPaidInPayOS =
                paymentInfo.status === 'PAID' ||
                (typeof paymentInfo.amountPaid === 'number' && paymentInfo.amountPaid >= paymentInfo.amount) ||
                (paymentInfo.amount > 0 && totalTxAmount >= paymentInfo.amount)

              if (isPaidInPayOS) {
                const paidAmount = Number(pendingPayment.amount || paymentInfo?.amountPaid || paymentInfo?.amount || 0)
                const { durationMonths } = await completePaymentOrder({
                  supabaseAdmin,
                  orderCode: pendingPayment.order_code,
                  amount: paidAmount,
                  userId,
                  userEmail: pendingPayment.user_email || (paymentInfo as any)?.buyerEmail,
                  referralCode: pendingPayment.referral_code,
                  paymentRecord: {
                    id: pendingPayment.id,
                    status: 'pending',
                    referral_code: pendingPayment.referral_code,
                    plan_id: pendingPayment.plan_id,
                  },
                })

                const nextEnd = new Date()
                nextEnd.setMonth(nextEnd.getMonth() + durationMonths)
                subscriptionEnd = nextEnd.toISOString()
                const recoveredPlan =
                  (pendingPayment.plan_id || '').toLowerCase() === 'ultra' || durationMonths === 12
                    ? 'ultra'
                    : 'unlimited'
                plan = recoveredPlan
                userProfile.subscription_plan = recoveredPlan
                break
              }
            } catch (errOne) {
              console.warn('Check single payment failed:', errOne)
            }
          }
        }
      } catch (recoveryErr) {
        console.warn('Pending payment auto-recovery check error:', recoveryErr)
      }
    }
    let limit = 5
    if (plan === 'ultra' || plan === 'unlimited' || plan === 'business' || plan === 'company' || plan === 'personal') {
      limit = -1
    }

    const today = new Date().toISOString().split('T')[0]
    const lastDate = userProfile?.last_search_date
      ? new Date(userProfile.last_search_date).toISOString().split('T')[0]
      : null

    const used = lastDate === today ? (userProfile?.daily_search_count || 0) : 0
    const remaining = limit === -1 ? -1 : Math.max(0, limit - used)

    return NextResponse.json({
      plan,
      subscription_end: subscriptionEnd,
      limit,
      used,
      remaining,
      isUnlimited: limit === -1,
      canSearch: limit === -1 || remaining > 0,
    })
  } catch (error) {
    console.warn('Get search quota error:', error)
    return NextResponse.json({
      plan: 'free',
      limit: 5,
      used: 0,
      remaining: 5,
      isUnlimited: false,
    })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, date } = body

    if (!userId || !supabaseAdmin) {
      return NextResponse.json({ success: true, message: 'Skipped - no user or admin client' })
    }

    const today = date || new Date().toISOString().split('T')[0]

    // Fetch existing profile
    const { data: profile } = await supabaseAdmin
      .from('user_profiles')
      .select('daily_search_count, last_search_date')
      .eq('id', userId)
      .maybeSingle()

    if (profile) {
      const lastDate = profile.last_search_date
        ? new Date(profile.last_search_date).toISOString().split('T')[0]
        : null

      const isSameDay = lastDate === today
      const newCount = isSameDay ? (profile.daily_search_count || 0) + 1 : 1

      await supabaseAdmin
        .from('user_profiles')
        .update({
          daily_search_count: newCount,
          last_search_date: today,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.warn('Update search quota error:', error)
    // Don't fail search if quota sync fails
    return NextResponse.json({ success: true, warning: 'Sync error' })
  }
}
