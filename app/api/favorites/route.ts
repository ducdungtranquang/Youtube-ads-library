import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { FavoritesService, AddFavoriteRequest } from '@/lib/favorites'
import { getWinningAccess } from '@/lib/winning-products-access'
import { sanitizeWinningFavoriteData, WINNING_PRIVATE_CACHE_HEADERS } from '@/lib/winning-products-policy'
import { applyWinningImageValidation, primeWinningImageValidationCache } from '@/lib/services/winning-image-validation'
import { loadPersistentValidation } from '@/lib/services/winning-catalog-store'

export const dynamic = 'force-dynamic'

// GET /api/favorites - Get user's favorites
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    
    // Get user from session
    const authHeader = request.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.split(' ')[1]
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const [result, access] = await Promise.all([
      FavoritesService.getFavorites(user.id, type as any, page, limit, async (items) => {
        const urls = items.flatMap((item: any) => item.thumbnail_candidates || [item.thumbnail, item.thumbnail_r2].filter(Boolean))
        primeWinningImageValidationCache(await loadPersistentValidation(urls).catch(() => []))
        return (await applyWinningImageValidation(items, {
          mode: 'bounded',
          maxUrls: 128,
          budgetMs: 700,
          scheduleBackground: false,
        })).items
      }),
      getWinningAccess(request),
    ])
    // Stored item_data may contain paid links from when the user was Unlimited.
    // Re-redact on every read according to the current plan.
    const favorites = result.favorites.map((favorite: any) =>
      favorite.item_type === 'winning_product'
        ? { ...favorite, item_data: sanitizeWinningFavoriteData(favorite.item_data || {}, access.paid) }
        : favorite
    )
    return NextResponse.json(
      { ...result, favorites },
      { headers: WINNING_PRIVATE_CACHE_HEADERS }
    )

  } catch (error) {
    console.error('Error fetching favorites:', error)
    return NextResponse.json(
      { error: 'Internal server error' }, 
      { status: 500 }
    )
  }
}

// POST /api/favorites - Add to favorites
export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as AddFavoriteRequest
    
    // Get user from session
    const authHeader = request.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.split(' ')[1]
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const access = await getWinningAccess(request)
    const safeBody =
      body.item_type === 'winning_product'
        ? { ...body, item_data: sanitizeWinningFavoriteData(body.item_data || {}, access.paid) }
        : body
    const favorite = await FavoritesService.addFavorite(user.id, safeBody)

    return NextResponse.json(
      {
        success: true,
        favorite,
        message: 'Đã thêm vào danh sách yêu thích',
      },
      { headers: WINNING_PRIVATE_CACHE_HEADERS }
    )

  } catch (error: any) {
    console.error('Error adding favorite:', error)
    return NextResponse.json(
      { error: error.message || 'Internal server error' }, 
      { status: 400 }
    )
  }
}

// DELETE /api/favorites - Remove from favorites
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')
    const itemId = searchParams.get('itemId')

    if (!type || !itemId) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 })
    }
    
    // Get user from session
    const authHeader = request.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.split(' ')[1]
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    await FavoritesService.removeFavorite(user.id, type as any, itemId)

    return NextResponse.json({ 
      success: true,
      message: 'Đã xóa khỏi danh sách yêu thích' 
    })

  } catch (error: any) {
    console.error('Error removing favorite:', error)
    return NextResponse.json(
      { error: error.message || 'Internal server error' }, 
      { status: 400 }
    )
  }
}