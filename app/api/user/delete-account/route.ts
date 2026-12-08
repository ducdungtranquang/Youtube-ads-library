import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { ACCESS_TOKEN_COOKIE } from '@/lib/personalization'

export const runtime = 'nodejs'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

const supabaseAdmin =
  supabaseUrl && serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey)
    : null

export async function DELETE(request: NextRequest) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        { success: false, error: 'Dịch vụ xác thực hiện không khả dụng.' },
        { status: 500 }
      )
    }

    const authHeader = request.headers.get('authorization') || ''
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null
    const cookieToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value || null
    const accessToken = bearerToken || cookieToken

    if (!accessToken) {
      return NextResponse.json(
        { success: false, error: 'Bạn cần đăng nhập để thực hiện thao tác này.' },
        { status: 401 }
      )
    }

    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(accessToken)

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' },
        { status: 401 }
      )
    }

    const userId = user.id

    // Clean up user-owned rows first (ignore missing tables/columns safely)
    const cleanupTargets: Array<{ table: string; column: string }> = [
      { table: 'user_preferences', column: 'user_id' },
      { table: 'favorites', column: 'user_id' },
      { table: 'saved_ads', column: 'user_id' },
      { table: 'user_profiles', column: 'id' },
    ]

    for (const target of cleanupTargets) {
      try {
        await supabaseAdmin
          .from(target.table)
          .delete()
          .eq(target.column, userId)
      } catch {
        // Ignore if optional table does not exist in schema
      }
    }

    // Delete the auth user permanently
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId)

    if (deleteError) {
      console.error('[DeleteAccount] Failed to delete auth user:', deleteError)
      return NextResponse.json(
        { success: false, error: 'Không thể xóa tài khoản. Vui lòng thử lại sau.' },
        { status: 500 }
      )
    }

    const response = NextResponse.json({
      success: true,
      message: 'Tài khoản của bạn đã được xóa vĩnh viễn.',
    })
    response.cookies.delete(ACCESS_TOKEN_COOKIE)
    return response
  } catch (error) {
    console.error('[DeleteAccount] Unexpected error:', error)
    return NextResponse.json(
      { success: false, error: 'Đã xảy ra lỗi khi xóa tài khoản.' },
      { status: 500 }
    )
  }
}

