import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getServerSessionUser } from '@/lib/supabase-server'
import { getPlanForUser, getFollowsLimit, type AlertPlan } from '@/lib/telegram-plan'

export const runtime = 'nodejs'

function getAccessToken(request: NextRequest): string | null {
  const header = request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) return null
  return header.slice('Bearer '.length).trim() || null
}

/**
 * GET /api/telegram/status — trạng thái kết nối Telegram + plan + giới hạn theo dõi.
 * Trả: { connected, telegram_username, connected_at, plan, follows_count, follows_limit }
 * follows_limit: 0 = Free (không có), 5 = Unlimited, -1 = Ultra (không giới hạn).
 */
export async function GET(request: NextRequest) {
  try {
    const { user, supabase } = await getServerSessionUser(getAccessToken(request))
    if (!user || !supabase) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: link } = await supabase
      .from('telegram_links')
      .select('chat_id, telegram_username, status, connected_at')
      .eq('user_id', user.id)
      .maybeSingle()

    const { count } = await supabase
      .from('alert_follows')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)

    const { plan } = await getPlanForUser(user.id, user.user_metadata?.subscription_plan)
    const connected = link?.status === 'active'

    return NextResponse.json({
      connected,
      telegram_username: connected ? (link?.telegram_username as string | null) ?? null : null,
      connected_at: connected ? (link?.connected_at as string | null) ?? null : null,
      plan: plan as AlertPlan,
      follows_count: count ?? 0,
      follows_limit: getFollowsLimit(plan),
    })
  } catch (error) {
    console.error('Telegram status error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * DELETE /api/telegram/status — ngắt kết nối Telegram (đánh status='disconnected').
 * Job gửi báo chỉ gửi cho link status='active' nên ngắt là dừng báo ngay.
 */
export async function DELETE(request: NextRequest) {
  try {
    const { user, supabase } = await getServerSessionUser(getAccessToken(request))
    if (!user || !supabase) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { error } = await supabase
      .from('telegram_links')
      .update({ status: 'disconnected' })
      .eq('user_id', user.id)

    if (error) {
      console.error('Telegram disconnect failed:', error.message)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }

    return NextResponse.json({ success: true, connected: false })
  } catch (error) {
    console.error('Telegram disconnect error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
