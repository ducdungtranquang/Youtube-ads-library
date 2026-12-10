import { NextRequest, NextResponse } from 'next/server'
import { getServerSessionUser } from '@/lib/supabase-server'
import { getPlanForUser, getFollowsLimit } from '@/lib/telegram-plan'
import { INDUSTRIES } from '@/lib/constants/industries'

export const runtime = 'nodejs'

const COUNTRIES = ['', 'VN', 'TH', 'KH', 'LA', 'ID', 'OTHER'] as const
const SPENDS = ['', 'HIGH', 'MEDIUM', 'LOW'] as const
const INDUSTRY_VALUES = new Set(INDUSTRIES.map((i) => i.value))

function getAccessToken(request: NextRequest): string | null {
  const header = request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) return null
  return header.slice('Bearer '.length).trim() || null
}

type FollowFilters = {
  text?: string
  country?: string
  industry?: string
  estimated_spend?: string
  page_name?: string
}

/** Chỉ giữ các key hợp lệ mà BE worker đọc (text/country/industry/estimated_spend/page_name). */
function sanitizeFilters(input: unknown): FollowFilters | null {
  if (!input || typeof input !== 'object') return {}
  const raw = input as Record<string, unknown>
  const out: FollowFilters = {}
  if (typeof raw.text === 'string' && raw.text.trim()) out.text = raw.text.trim().slice(0, 200)
  if (typeof raw.page_name === 'string' && raw.page_name.trim()) {
    out.page_name = raw.page_name.trim().slice(0, 200)
  }
  if (typeof raw.country === 'string' && (COUNTRIES as readonly string[]).includes(raw.country)) {
    if (raw.country) out.country = raw.country
  }
  if (typeof raw.industry === 'string' && INDUSTRY_VALUES.has(raw.industry)) {
    out.industry = raw.industry
  }
  if (typeof raw.estimated_spend === 'string' && (SPENDS as readonly string[]).includes(raw.estimated_spend)) {
    if (raw.estimated_spend) out.estimated_spend = raw.estimated_spend
  }
  return out
}

function validateFollow(kind: unknown, filters: FollowFilters): string | null {
  if (kind !== 'keyword' && kind !== 'page') return 'Loại theo dõi không hợp lệ'
  if (kind === 'keyword' && !filters.text) return 'Nhập từ khóa cần theo dõi'
  if (kind === 'page' && !filters.page_name) return 'Nhập tên page cần theo dõi'
  return null
}

/**
 * GET /api/telegram/follows — danh sách theo dõi của user đang đăng nhập.
 */
export async function GET(request: NextRequest) {
  try {
    const { user, supabase } = await getServerSessionUser(getAccessToken(request))
    if (!user || !supabase) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data, error } = await supabase
      .from('alert_follows')
      .select('id, kind, label, filters, only_notable, is_active, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('Telegram follows list failed:', error.message)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }

    return NextResponse.json({ follows: data ?? [] })
  } catch (error) {
    console.error('Telegram follows list error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * POST /api/telegram/follows — thêm theo dõi mới.
 * Chặn theo plan (server kiểm tra, không tin client): Free -> 403 UPGRADE_REQUIRED,
 * Unlimited đủ 5 -> 403 LIMIT_REACHED, Ultra không giới hạn.
 */
export async function POST(request: NextRequest) {
  try {
    const { user, supabase } = await getServerSessionUser(getAccessToken(request))
    if (!user || !supabase) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { plan } = await getPlanForUser(user.id, user.user_metadata?.subscription_plan)
    const limit = getFollowsLimit(plan)
    if (limit === 0) {
      return NextResponse.json(
        { error: 'UPGRADE_REQUIRED', message: 'Tính năng Theo dõi chỉ dành cho gói Không Giới Hạn và Ultra' },
        { status: 403 }
      )
    }

    const body = await request.json().catch(() => null)
    const kind = body?.kind
    const filters = sanitizeFilters(body?.filters)
    if (!filters) {
      return NextResponse.json({ error: 'Dữ liệu không hợp lệ' }, { status: 400 })
    }
    const validationError = validateFollow(kind, filters)
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    // only_notable: client gửi boolean thì dùng; không có thì mặc định theo kind
    // (keyword -> true: chỉ báo ad nổi bật; page -> false: báo mọi ad mới).
    const onlyNotable =
      typeof body?.only_notable === 'boolean' ? body.only_notable : kind === 'keyword'

    const { count } = await supabase
      .from('alert_follows')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)

    if (limit > 0 && (count ?? 0) >= limit) {
      return NextResponse.json(
        { error: 'LIMIT_REACHED', message: `Gói Không Giới Hạn tối đa ${limit} theo dõi` },
        { status: 403 }
      )
    }

    const label =
      typeof body?.label === 'string' && body.label.trim()
        ? body.label.trim().slice(0, 200)
        : kind === 'page'
          ? (filters.page_name as string)
          : (filters.text as string)

    const { data, error } = await supabase
      .from('alert_follows')
      .insert({
        user_id: user.id,
        kind,
        label,
        filters,
        only_notable: onlyNotable,
        is_active: true,
      })
      .select('id, kind, label, filters, only_notable, is_active, created_at')
      .single()

    if (error || !data) {
      console.error('Telegram follow create failed:', error?.message)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }

    return NextResponse.json({ success: true, follow: data }, { status: 201 })
  } catch (error) {
    console.error('Telegram follow create error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * PATCH /api/telegram/follows — bật/tắt theo dõi ({ id, is_active }).
 * Chỉ sửa được row của chính mình (RLS + eq user_id).
 */
export async function PATCH(request: NextRequest) {
  try {
    const { user, supabase } = await getServerSessionUser(getAccessToken(request))
    if (!user || !supabase) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    if (!body?.id || typeof body.is_active !== 'boolean') {
      return NextResponse.json({ error: 'Dữ liệu không hợp lệ' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('alert_follows')
      .update({ is_active: body.is_active })
      .eq('id', body.id)
      .eq('user_id', user.id)
      .select('id, kind, label, filters, only_notable, is_active, created_at')
      .maybeSingle()

    if (error) {
      console.error('Telegram follow update failed:', error.message)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
    if (!data) {
      return NextResponse.json({ error: 'Không tìm thấy theo dõi' }, { status: 404 })
    }

    return NextResponse.json({ success: true, follow: data })
  } catch (error) {
    console.error('Telegram follow update error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * DELETE /api/telegram/follows?id=... — xóa theo dõi của chính mình.
 */
export async function DELETE(request: NextRequest) {
  try {
    const { user, supabase } = await getServerSessionUser(getAccessToken(request))
    if (!user || !supabase) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const id = new URL(request.url).searchParams.get('id')
    if (!id) {
      return NextResponse.json({ error: 'Thiếu id' }, { status: 400 })
    }

    const { error } = await supabase
      .from('alert_follows')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)

    if (error) {
      console.error('Telegram follow delete failed:', error.message)
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Telegram follow delete error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
