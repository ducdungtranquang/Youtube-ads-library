export const runtime = 'nodejs'
export const maxDuration = 300
import { NextRequest, NextResponse, after } from 'next/server'
import { claimStalePending, isStalePending, payloadFromCacheKey, runMktSearchJob } from '@/lib/yt-search-job'
import { cacheManager } from '@/lib/cache-manager'
import { supabaseCacheManager, supabaseAdmin } from '@/lib/supabase-cache'

// Hàm thêm CORS headers
function withCORS(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*")
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS, DELETE")
  response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization")
  return response
}

// OPTIONS handler cho preflight request
export async function OPTIONS() {
  const res = new NextResponse(null, { status: 204 })
  return withCORS(res)
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const cacheId = searchParams.get('cacheId')

    // If cacheId is provided, check specific cache entry status
    if (cacheId) {
      const { data, error } = await supabaseAdmin
        .from('search_cache')
        .select('*')
        .eq('id', cacheId)
        .single()

      if (error || !data) {
        return withCORS(NextResponse.json(
          { error: 'Cache entry not found' },
          { status: 404 }
        ))
      }

      // Check if expired
      const now = new Date()
      const expiresAt = new Date(data.expires_at)
      
      if (now > expiresAt) {
        return withCORS(NextResponse.json(
          { error: 'Cache entry expired' },
          { status: 410 }
        ))
      }

      // Return status and data based on current state
      if (data.status === 'completed') {
        return withCORS(NextResponse.json({
          status: 'completed',
          data: data.result_data,
          updatedAt: data.updated_at
        }))
      } else if (data.status === 'pending') {
        if (data.search_type === 'mkt' && isStalePending(data) && await claimStalePending(data.id, data.updated_at)) {
          const payload = payloadFromCacheKey(data.cache_key || '')
          if (payload) after(() => runMktSearchJob(data.id, payload))
        }
        return withCORS(NextResponse.json({
          status: 'pending',
          message: 'Search is still processing',
          createdAt: data.created_at,
          updatedAt: data.updated_at
        }))
      } else if (data.status === 'error') {
        return withCORS(NextResponse.json({
          status: 'error',
          error: data.error_message || 'Search failed',
          updatedAt: data.updated_at
        }))
      }

      return NextResponse.json({
        status: data.status,
        updatedAt: data.updated_at
      })
    }

    // If no cacheId, return general cache statistics
    const [memoryStats, supabaseStats] = await Promise.all([
      cacheManager.getStats(),
      supabaseCacheManager.getCacheStats()
    ])
    
    return withCORS(NextResponse.json({
      success: true,
      data: {
        memory_cache: memoryStats,
        supabase_cache: supabaseStats,
        info: {
          description: 'Cache statistics for VidTao API requests',
          memoryTypes: ['ads', 'offers'],
          supabaseTypes: ['mkt', 'quicksearch', 'brands', 'companies'],
          memoryTTL: '5 minutes',
          supabaseTTL: '1-2 hours',
          autoCleanup: '10 minutes (memory), periodic (supabase)'
        }
      },
      timestamp: Date.now()
    }))

  } catch (error) {
    console.error('Cache status error:', error)
    return withCORS(NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    ))
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const cacheType = searchParams.get('cache') as 'memory' | 'supabase' | 'all'
    const type = searchParams.get('type') as 'ads' | 'offers' | 'mkt' | 'quicksearch' | 'brands' | 'companies' | 'all'

    if (cacheType === 'memory' || cacheType === 'all') {
      if (type === 'all') {
        cacheManager.clear()
      } else if (type === 'ads' || type === 'offers') {
        cacheManager.clearByType(type)
      }
    }

    if (cacheType === 'supabase' || cacheType === 'all') {
      if (type === 'all') {
        // Clear all supabase cache types
        const deletePromises = ['mkt', 'quicksearch', 'brands', 'companies'].map(
          t => supabaseCacheManager.clearCacheByType(t as any)
        )
        await Promise.all(deletePromises)
      } else if (['mkt', 'quicksearch', 'brands', 'companies'].includes(type)) {
        await supabaseCacheManager.clearCacheByType(type as any)
      }
    }

    // Also clean up expired entries
    await supabaseCacheManager.cleanupExpiredEntries()

    return withCORS(NextResponse.json({
      success: true,
      message: `Cache cleared: ${cacheType || 'all'} cache, ${type || 'all'} types`
    }))

  } catch (error) {
    console.error('Clear cache error:', error)
    return withCORS(NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    ))
  }
}