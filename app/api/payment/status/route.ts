import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { payos } from '@/lib/payos'
import { completePaymentOrder } from '@/lib/services/payment-completion'

// Use service role for server-side operations
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const orderCode = searchParams.get('orderCode')

    if (!orderCode) {
      return NextResponse.json(
        { success: false, error: 'Order code is required' },
        { status: 400 }
      )
    }

    // Get payment from PayOS using SDK v2
    const numOrderCode = Number(orderCode)
    const paymentInfo = await payos.paymentRequests.get(numOrderCode)

    // Get payment from database with flexible number/string type check
    let { data: payment } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('order_code', orderCode)
      .maybeSingle()

    if (!payment && !isNaN(numOrderCode)) {
      const { data: p2 } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('order_code', numOrderCode)
        .maybeSingle()
      payment = p2
    }

    // A payment is considered successful if PayOS status is PAID
    // OR if the user paid in full (amountPaid >= amount or transactions sum >= amount)
    const totalTxAmount = Array.isArray(paymentInfo.transactions)
      ? paymentInfo.transactions.reduce((sum: number, t: { amount?: number }) => sum + (Number(t.amount) || 0), 0)
      : 0
    const isPaidInPayOS =
      paymentInfo.status === 'PAID' ||
      (typeof paymentInfo.amountPaid === 'number' && paymentInfo.amountPaid >= paymentInfo.amount) ||
      (paymentInfo.amount > 0 && totalTxAmount >= paymentInfo.amount)

    // If payment is PAID or fully transferred in PayOS, but our DB not updated yet, update it
    if (isPaidInPayOS && payment?.status !== 'completed') {
      const paidAmount = Number(payment?.amount || paymentInfo?.amountPaid || paymentInfo?.amount || 0)
      const userEmail = payment?.user_email || (paymentInfo as any)?.buyerEmail
      let targetUserId = payment?.user_id

      if (!targetUserId && userEmail) {
        const { data: profileByEmail } = await supabaseAdmin
          .from('user_profiles')
          .select('id')
          .eq('email', userEmail)
          .maybeSingle()
        targetUserId = profileByEmail?.id
      }

      if (targetUserId) {
        await completePaymentOrder({
          supabaseAdmin,
          orderCode: numOrderCode || orderCode,
          amount: paidAmount,
          userId: targetUserId,
          userEmail,
          referralCode: payment?.referral_code,
          paymentRecord: payment,
        })
      }

      return NextResponse.json({
        success: true,
        status: 'PAID',
        message: 'Payment verified and profile updated'
      })
    }

    return NextResponse.json({
      success: true,
      status: paymentInfo.status,
      amount: paymentInfo.amount,
      orderCode: paymentInfo.orderCode
    })

  } catch (error) {
    console.error('Payment status check error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to check payment status'
      },
      { status: 500 }
    )
  }
}
