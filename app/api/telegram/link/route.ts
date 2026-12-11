import { NextRequest, NextResponse } from 'next/server'
import { createHash, randomBytes } from 'crypto'
import { getServerSessionUser } from '@/lib/supabase-server'
import { serverRateLimiter } from '@/lib/server-rate-limiter'
import { getPlanForUser } from '@/lib/telegram-plan'

export const runtime = 'nodejs'

const BOT_USERNAME = 'ads_spy_tool_bot'
const LINK_TTL_MINUTES = 15

function getAccessToken(request: NextRequest): string | null {
  const header = request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) return null
  return header.slice('Bearer '.length).trim() || null
}

/**
 * POST /api/telegram/link — sinh link kết nối Telegram cho user đã đăng nhập.
 * Trả deep link https://t.me/ads_spy_tool_bot?start=<token> (token dùng 1 lần, hết hạn 15 phút).
 * Token gốc CHỈ trả 1 lần này; DB chỉ lưu SHA-256 hash (bảng telegram_link_tokens).
 */
export async function POST(request: NextRequest) {
  try {
    const rateLimitResult = serverRateLimiter.check(request, {
      prefix: 'telegram-link',
      windowMs: 60 * 1000,
      maxRequests: 10,
    })
    if (!rateLimitResult.allowed) {
      return serverRateLimiter.createTooManyRequestsResponse(rateLimitResult)
    }

    const { user, supabase } = await getServerSessionUser(getAccessToken(request))
    if (!user || !supabase) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { plan } = await getPlanForUser(user.id, user.user_metadata?.subscription_plan)
    if (plan === 'free') {
      return NextResponse.json(
        { error: 'UPGRADE_REQUIRED', message: 'Tính năng kết nối Telegram chỉ dành cho gói Không Giới Hạn và Ultra' },
        { status: 403 }
      )
    }

    // 1 user tối đa 1 link Telegram đang active — đã nối rồi thì từ chối sinh
    // token mới (409), để UI báo ngay thay vì chờ tới lúc /start mới biết.
    // Webhook vẫn là chốt chặn cuối (kiểm tra lại trước khi upsert).
    const { data: existingLink } = await supabase
      .from('telegram_links')
      .select('status')
      .eq('user_id', user.id)
      .maybeSingle()
    if (existingLink?.status === 'active') {
      return NextResponse.json({ error: 'ALREADY_LINKED' }, { status: 409 })
    }

    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const expiresAt = new Date(Date.now() + LINK_TTL_MINUTES * 60 * 1000).toISOString()

    const { error } = await supabase.from('telegram_link_tokens').insert({
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: expiresAt,
    })

    if (error) {
      console.error('Telegram link token insert failed:', error.message)
      return NextResponse.json(
        { error: 'Tính năng chưa sẵn sàng, vui lòng thử lại sau' },
        { status: 503 }
      )
    }

    const response = NextResponse.json({
      deep_link: `https://t.me/${BOT_USERNAME}?start=${token}`,
      expires_in_minutes: LINK_TTL_MINUTES,
    })
    return serverRateLimiter.applyHeaders(response, rateLimitResult)
  } catch (error) {
    console.error('Telegram link error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
