import { NextRequest, NextResponse } from 'next/server'
import { createHash, timingSafeEqual } from 'crypto'
import { createClient } from '@supabase/supabase-js'
import { getPlanForUser } from '@/lib/telegram-plan'

export const runtime = 'nodejs'

const BOT_API_BASE = 'https://api.telegram.org'

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return null
  return createClient(supabaseUrl, serviceKey)
}

function getBotToken(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN || null
}

function isSecretValid(request: NextRequest): boolean {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET
  if (!expected) {
    // Chưa set secret: vẫn xử lý (để test lúc đầu) nhưng log cảnh báo rõ ràng.
    // Production BẮT BUỘC set TELEGRAM_WEBHOOK_SECRET, xem NOTES.md.
    console.warn('[Telegram webhook] TELEGRAM_WEBHOOK_SECRET chưa set — webhook đang mở không kiểm tra secret!')
    return true
  }
  const got = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || ''
  if (got.length !== expected.length) return false
  try {
    return timingSafeEqual(Buffer.from(got), Buffer.from(expected))
  } catch {
    return false
  }
}

async function sendTelegramMessage(chatId: number, text: string): Promise<void> {
  const botToken = getBotToken()
  if (!botToken) {
    console.error('[Telegram webhook] TELEGRAM_BOT_TOKEN chưa set — không gửi được tin nhắn xác nhận.')
    return
  }
  try {
    const res = await fetch(`${BOT_API_BASE}/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) {
      console.warn('[Telegram webhook] sendMessage lỗi:', res.status, await res.text().catch(() => ''))
    }
  } catch (error) {
    console.warn('[Telegram webhook] sendMessage exception:', (error as Error)?.message || error)
  }
}

function planLine(plan: string): string {
  if (plan === 'ultra') return 'gói Ultra: báo ngay khi có ad mới, không giới hạn theo dõi.'
  if (plan === 'unlimited') return 'gói Không Giới Hạn: tối đa 5 theo dõi, báo gom 1 lần/ngày sau khi dữ liệu cập nhật.'
  return 'gói Miễn phí: tính năng báo chỉ dành cho gói Không Giới Hạn và Ultra — nâng cấp để nhận báo.'
}

/**
 * POST /api/telegram/webhook — nhận update từ Telegram (Bot API setWebhook).
 * Luôn trả HTTP 200 (kể cả khi xử lý lỗi) để Telegram không retry vô hạn vì lỗi của mình.
 * Chỉ 401 khi secret header sai (và secret đã được cấu hình).
 */
export async function POST(request: NextRequest) {
  try {
    if (!isSecretValid(request)) {
      return NextResponse.json({ ok: false }, { status: 401 })
    }

    const update = await request.json().catch(() => null)
    const message = update?.message
    const text: string | undefined = typeof message?.text === 'string' ? message.text : undefined
    const chatId: number | undefined = message?.chat?.id
    const chatUsername: string | undefined = message?.chat?.username
    const chatType: string | undefined = message?.chat?.type

    // Chỉ xử lý tin nhắn text trong chat riêng (DM với bot).
    if (!text || !chatId || chatType !== 'private') {
      return NextResponse.json({ ok: true })
    }

    const admin = getAdminClient()
    if (!admin) {
      console.error('[Telegram webhook] Thiếu Supabase service_role — không nối được tài khoản.')
      return NextResponse.json({ ok: true })
    }

    const trimmed = text.trim()

    if (trimmed === '/stop') {
      await admin
        .from('telegram_links')
        .update({ status: 'disconnected' })
        .eq('chat_id', chatId)
      await sendTelegramMessage(
        chatId,
        'Đã ngắt kết nối Telegram. Bạn sẽ không nhận báo nữa. Mở web bấm "Kết nối Telegram" để nối lại bất cứ lúc nào.'
      )
      return NextResponse.json({ ok: true })
    }

    if (trimmed.startsWith('/start')) {
      const parts = trimmed.split(/\s+/)
      const token = parts[1] || ''

      if (!token) {
        await sendTelegramMessage(
          chatId,
          'Để kết nối tài khoản, mở web Ads Spy Tool, vào mục "Theo dõi" rồi bấm "Kết nối Telegram" để lấy link.'
        )
        return NextResponse.json({ ok: true })
      }

      const tokenHash = createHash('sha256').update(token).digest('hex')
      const nowIso = new Date().toISOString()

      const { data: tokenRow } = await admin
        .from('telegram_link_tokens')
        .select('user_id, expires_at, used_at')
        .eq('token_hash', tokenHash)
        .maybeSingle()

      const expired = !tokenRow || !!tokenRow.used_at || Date.parse(tokenRow.expires_at as string) < Date.now()
      if (expired) {
        await sendTelegramMessage(
          chatId,
          'Link này đã hết hạn hoặc đã dùng rồi. Mở web vào mục "Theo dõi" rồi bấm "Kết nối Telegram" để lấy link mới (link chỉ dùng được 15 phút).'
        )
        return NextResponse.json({ ok: true })
      }

      const userId = tokenRow.user_id as string

      // Quy tắc 1 user = tối đa 1 link Telegram đang active (user_id là PK của
      // telegram_links nên DB đã chặn 2 dòng; ở đây chặn cả việc ghi đè lặng lẽ):
      // người khác cầm chung tài khoản mà /start từ Telegram khác thì KHÔNG được
      // cướp link của chủ tài khoản — bắt ngắt kết nối cũ trước.
      const { data: existingLink } = await admin
        .from('telegram_links')
        .select('chat_id, status')
        .eq('user_id', userId)
        .maybeSingle()

      if (existingLink?.status === 'active' && Number(existingLink.chat_id) !== chatId) {
        // Đang active với 1 chat khác: từ chối, KHÔNG upsert, KHÔNG đánh dấu
        // token đã dùng (để user ngắt cũ xong dùng lại đúng link này trong 15 phút).
        await sendTelegramMessage(
          chatId,
          'Tài khoản này đã liên kết với một Telegram khác rồi. Để đổi, ngắt kết nối cũ trước (gửi /stop từ Telegram cũ, hoặc bấm "Ngắt kết nối" trên web mục "Theo dõi") rồi liên kết lại.'
        )
        return NextResponse.json({ ok: true })
      }

      if (existingLink?.status === 'active') {
        // Đúng cùng chat cũ: nối lại idempotent, không đổi gì.
        await admin
          .from('telegram_link_tokens')
          .update({ used_at: nowIso })
          .eq('token_hash', tokenHash)
        await sendTelegramMessage(
          chatId,
          'Telegram này đã liên kết với tài khoản của bạn rồi — báo vẫn gửi vào đây.'
        )
        return NextResponse.json({ ok: true })
      }

      // Chưa có link, hoặc link cũ đã disconnected/blocked: nối mới.
      // Nối tài khoản (1 user tối đa 1 link đang hoạt động).
      const { error: linkError } = await admin.from('telegram_links').upsert(
        {
          user_id: userId,
          chat_id: chatId,
          telegram_username: chatUsername || null,
          status: 'active',
          connected_at: nowIso,
        },
        { onConflict: 'user_id' }
      )
      if (linkError) {
        console.error('[Telegram webhook] upsert telegram_links lỗi:', linkError.message)
        return NextResponse.json({ ok: true })
      }

      // Đánh dấu token đã dùng (dùng 1 lần).
      await admin
        .from('telegram_link_tokens')
        .update({ used_at: nowIso })
        .eq('token_hash', tokenHash)

      const { plan } = await getPlanForUser(userId)
      await sendTelegramMessage(
        chatId,
        `Đã kết nối Telegram ✅\n\nTài khoản của bạn sẽ nhận báo ad mới tại đây (${planLine(plan)})\nQuản lý theo dõi trên web: mục "Theo dõi". Gửi /stop để ngắt kết nối.`
      )
      return NextResponse.json({ ok: true })
    }

    // Tin nhắn khác: trả lời ngắn gọn, không làm gì thêm.
    await sendTelegramMessage(
      chatId,
      'Bot này chỉ gửi báo ad mới. Quản lý kết nối và theo dõi trên web Ads Spy Tool, mục "Theo dõi". Gửi /stop để ngắt kết nối.'
    )
    return NextResponse.json({ ok: true })
  } catch (error) {
    // Không bao giờ trả 5xx cho Telegram (tránh retry); log lỗi để soi.
    console.error('[Telegram webhook] Lỗi xử lý update:', error)
    return NextResponse.json({ ok: true })
  }
}
