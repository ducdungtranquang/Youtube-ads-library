import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { payos } from '@/lib/payos'
import { completePaymentOrder } from '@/lib/services/payment-completion'

// Use service role for server-side operations
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    console.log('PayOS Webhook received:', JSON.stringify(body, null, 2))

    // Verify webhook signature using SDK v2
    let webhookData: any = null
    try {
      webhookData = await payos.webhooks.verify(body)
      console.log('Verified webhook data:', webhookData)
    } catch (verifyError) {
      console.error('Invalid webhook signature:', verifyError)
      return NextResponse.json(
        { success: false, error: 'Invalid signature' },
        { status: 400 }
      )
    }

    const orderCode = webhookData?.orderCode ?? body?.data?.orderCode ?? body?.orderCode
    const code = body?.code ?? webhookData?.code ?? body?.data?.code
    const desc = body?.desc ?? webhookData?.desc ?? body?.data?.desc

    // code === '00' or success status means payment success
    const isPaymentSuccess = code === '00' || desc === 'success' || body?.success === true

    if (isPaymentSuccess && orderCode) {
      // Get payment info from database with flexible number/string type check
      let { data: payment } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('order_code', orderCode)
        .maybeSingle()

      if (!payment && typeof orderCode === 'number') {
        const { data: p2 } = await supabaseAdmin
          .from('payments')
          .select('*')
          .eq('order_code', String(orderCode))
          .maybeSingle()
        payment = p2
      } else if (!payment && typeof orderCode === 'string') {
        const num = Number(orderCode)
        if (!isNaN(num)) {
          const { data: p2 } = await supabaseAdmin
            .from('payments')
            .select('*')
            .eq('order_code', num)
            .maybeSingle()
          payment = p2
        }
      }

      // Check if PayOS has payment info in case DB insert was missing
      let paymentInfo: any = null
      try {
        paymentInfo = await payos.paymentRequests.get(Number(orderCode))
      } catch (payosErr) {
        console.warn('[Webhook] Could not fetch paymentRequests from PayOS:', payosErr)
      }

      // Resolve user ID and Email
      let targetUserId = payment?.user_id
      let targetEmail = payment?.user_email || webhookData?.counterAccountName || paymentInfo?.buyerEmail

      if (!targetUserId && targetEmail) {
        const { data: profileByEmail } = await supabaseAdmin
          .from('user_profiles')
          .select('id, email')
          .eq('email', targetEmail)
          .maybeSingle()
        if (profileByEmail) {
          targetUserId = profileByEmail.id
          targetEmail = profileByEmail.email
        }
      }

      if (!targetUserId) {
        console.error('Payment user not found for orderCode:', orderCode)
        return NextResponse.json(
          { success: false, error: 'User for payment not found' },
          { status: 404 }
        )
      }

      const rawAmount = Number(payment?.amount || webhookData?.amount || body?.data?.amount || paymentInfo?.amount || 0)

      await completePaymentOrder({
        supabaseAdmin,
        orderCode,
        amount: rawAmount,
        userId: targetUserId,
        userEmail: targetEmail,
        referralCode: payment?.referral_code,
        paymentRecord: payment,
      })

      console.log(`Payment ${orderCode} completed successfully for user ${targetUserId}`)

      return NextResponse.json({ success: true })
    } else {
      // Payment failed or cancelled
      console.log(`Payment ${orderCode} failed/cancelled: ${desc}`)

      if (orderCode) {
        await supabaseAdmin
          .from('payments')
          .update({
            status: 'failed',
            error_message: desc
          })
          .eq('order_code', orderCode)
      }

      return NextResponse.json({ success: true })
    }

  } catch (error) {
    console.error('Webhook processing error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Webhook processing failed'
      },
      { status: 500 }
    )
  }
}

// PayOS may send GET request for webhook verification
export async function GET() {
  return NextResponse.json({ message: 'PayOS Webhook endpoint is active' })
}
