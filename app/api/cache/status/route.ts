import { NextRequest, NextResponse } from 'next/server'
import { cacheManager } from '@/lib/cache-manager'
import { supabaseCacheManager, supabaseAdmin } from '@/lib/supabase-cache'
import { isStalePending, requeueEntry, externalWorkerMode } from '@/lib/search-job'

function withCORS(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*")
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS, DELETE")
  response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization")
  return response
}
export async function OPTIONS() { return withCORS(new NextResponse(null, { status: 204 })) }

// Wake a sleeping free worker (Render free spins down after ~15 min idle).
// Fire-and-forget with a short timeout; FE polling this endpoint is what
// brings the worker back. Set VIDTAO_WORKER_WAKE_URL=https://<worker>.onrender.com/health
function wakeWorker() {
  const url = process.env.VIDTAO_WORKER_WAKE_URL
  if (!url) return
  fetch(url, { signal: AbortSignal.timeout(10000) }).catch(() => {})
}

export async function GET(request: NextRequest) {
  try {
    const cacheId = new URL(request.url).searchParams.get('cacheId')
    if (cacheId) {
      const { data, error } = await supabaseAdmin.from('search_cache').select('*').eq('id', cacheId).single()
      if (error || !data) return withCORS(NextResponse.json({ error: 'Cache entry not found' }, { status: 404 }))
      if (new Date() > new Date(data.expires_at)) {
        return withCORS(NextResponse.json({ error: 'Cache entry expired' }, { status: 410 }))
      }
      if (data.status === 'completed') {
        return withCORS(NextResponse.json({ status: 'completed', data: data.result_data, updatedAt: data.updated_at }))
      }
      if (data.status === 'pending') {
        const stale = isStalePending(data)
        if (externalWorkerMode()) {
          wakeWorker()
          // Orphaned pending (worker slept/died mid-job): make it claimable
          // again so the woken worker re-runs it instead of polling forever.
          if (stale) await requeueEntry(data.id)
        }
        return withCORS(NextResponse.json({
          status: 'pending',
          message: stale ? 'Search was stale and has been re-queued' : 'Search is still processing',
          createdAt: data.created_at, updatedAt: data.updated_at, stale, retriggered: stale && externalWorkerMode(),
        }))
      }
      if (data.status === 'error') {
        return withCORS(NextResponse.json({ status: 'error', error: data.error_message || 'Search failed', updatedAt: data.updated_at }, { status: 500 }))
      }
      return withCORS(NextResponse.json({ status: data.status, updatedAt: data.updated_at }))
    }
    const [memoryStats, supabaseStats] = await Promise.all([cacheManager.getStats(), supabaseCacheManager.getCacheStats()])
    return withCORS(NextResponse.json({
      success: true,
      data: {
        memory_cache: memoryStats, supabase_cache: supabaseStats,
        info: {
          description: 'Cache statistics for VidTao API requests',
          memoryTypes: ['ads', 'offers'], supabaseTypes: ['mkt', 'quicksearch', 'brands', 'companies'],
          memoryTTL: '5 minutes', supabaseTTL: '1-2 hours',
          autoCleanup: '10 minutes (memory), periodic (supabase)',
        },
      },
      timestamp: Date.now(),
    }))
  } catch (error) {
    console.error('Cache status error:', error)
    return withCORS(NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 }))
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const cacheType = searchParams.get('cache') as 'memory' | 'supabase' | 'all'
    const type = searchParams.get('type') as 'ads' | 'offers' | 'mkt' | 'quicksearch' | 'brands' | 'companies' | 'all'
    if (cacheType === 'memory' || cacheType === 'all') {
      if (type === 'all') cacheManager.clear()
      else if (type === 'ads' || type === 'offers') cacheManager.clearByType(type)
    }
    if (cacheType === 'supabase' || cacheType === 'all') {
      if (type === 'all') {
        await Promise.all(['mkt', 'quicksearch', 'brands', 'companies'].map((t) => supabaseCacheManager.clearCacheByType(t as any)))
      } else if (['mkt', 'quicksearch', 'brands', 'companies'].includes(type)) {
        await supabaseCacheManager.clearCacheByType(type as any)
      }
    }
    await supabaseCacheManager.cleanupExpiredEntries()
    return withCORS(NextResponse.json({ success: true, message: `Cache cleared: ${cacheType || 'all'} cache, ${type || 'all'} types` }))
  } catch (error) {
    console.error('Clear cache error:', error)
    return withCORS(NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 }))
  }
}
