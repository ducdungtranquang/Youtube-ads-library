export const runtime = "nodejs"
export const maxDuration = 300
import { NextRequest, NextResponse } from 'next/server'
import { MKTSearchResponse, TransformedVideoResult } from '@/types/mkt-search'
import { vidTaoManager } from '@/lib/vidtao-manager'
import { supabaseCacheManager, SearchPayload } from '@/lib/supabase-cache'
import { supabase } from '@/lib/supabase'
import { dispatchJob, isStalePending, isRetryableError, requeueEntry } from '@/lib/search-job'

function withCORS(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*")
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
  response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization")
  return response
}
export async function OPTIONS() { return withCORS(new NextResponse(null, { status: 204 })) }

async function requireAuth(request: NextRequest) {
  const authHeader = request.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return { user: null, error: true }
  const { data: { user }, error } = await supabase.auth.getUser(authHeader.split(' ')[1])
  return error || !user ? { user: null, error: true } : { user, error: false }
}

function pendingResponse(cacheId: string, createdAt: string, retriggered = false) {
  return withCORS(NextResponse.json({
    status: 'pending',
    message: retriggered ? 'Search was stale and has been re-queued. Please poll again.' : 'Search request is being processed. Please poll again.',
    cacheId, createdAt, retriggered,
  }))
}

async function runSearch(searchParams: any, signal: AbortSignal) {
  const result = await vidTaoManager.mktSearch(searchParams, { signal })
  if (!result.success) throw new Error(result.error || 'VidTao search failed')
  const data = result.data
  const transformed: MKTSearchResponse = {
    success: data.success, search_type: data.search_type, keyword: data.keyword,
    total_results: data.total_results, total_available: data.total_available,
    qdrant_matches: data.qdrant_matches, external_matches: data.external_matches,
    external_matches_used: data.external_matches_used, external_service_used: data.external_service_used,
    clickhouse_matches: data.clickhouse_matches, swiped_matches: data.swiped_matches,
    parameters: data.parameters, timing: data.timing,
    data: {
      hasMore: data.data?.hasMore || false,
      results: data.data?.results?.map((video: any) => transformVidTaoVideo(video)) || [],
      pagination: {
        page: searchParams.page, limit: searchParams.limit,
        total: data.total_available || 0,
        totalPages: Math.ceil((data.total_available || 0) / searchParams.limit),
        hasNextPage: data.data?.hasMore || false,
      },
    },
  }
  return transformed
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request)
  if (auth.error) return withCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
  try {
    const body = await request.json()
    const searchPayload: SearchPayload = body.filters && typeof body.filters === 'object'
      ? { ...body, ...body.filters, filters: undefined } : { ...body }
    const {
      searchTerm = '', countryId = 0, language = '', categoryIds = [], dateFrom = '', dateTo = '',
      showVideos = 'unlisted', sortProp = 'total', orderAsc = false, limit = 210, page = 1,
      orientation = 0, durationRanges = [],
    } = searchPayload
    const searchParams = {
      searchTerm: typeof searchTerm === 'string' ? searchTerm.trim() : '',
      countryId, language, categoryIds, dateFrom, dateTo, showVideos, sortProp, orderAsc,
      limit, page, orientation, durationRanges,
    }

    const cacheEntry = await supabaseCacheManager.getCacheEntry('mkt', searchPayload)
    if (cacheEntry?.status === 'completed') return withCORS(NextResponse.json(cacheEntry.result_data))
    if (cacheEntry?.status === 'pending' && !isStalePending(cacheEntry)) {
      return pendingResponse(cacheEntry.id, cacheEntry.created_at)
    }
    if (cacheEntry?.status === 'error' && !isRetryableError(cacheEntry)) {
      return withCORS(NextResponse.json({ error: 'Search failed', details: cacheEntry.error_message || 'Cached error' }, { status: 500 }))
    }
    if (cacheEntry) {
      // Stale pending (orphaned job) or old error: re-trigger instead of
      // returning pending/500 until TTL expiry.
      await requeueEntry(cacheEntry.id)
      await dispatchJob(cacheEntry.id, (signal) => runSearch(searchParams, signal))
      return pendingResponse(cacheEntry.id, cacheEntry.created_at, true)
    }

    const pendingEntry = await supabaseCacheManager.createPendingEntry('mkt', searchPayload, 120)
    if (!pendingEntry) return withCORS(NextResponse.json({ error: 'Failed to initialize search request' }, { status: 500 }))
    await dispatchJob(pendingEntry.id, (signal) => runSearch(searchParams, signal))
    return pendingResponse(pendingEntry.id, pendingEntry.created_at)
  } catch (error) {
    console.error('MKT API error:', error)
    return withCORS(NextResponse.json({ error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 }))
  }
}

function transformVidTaoVideo(video: any): TransformedVideoResult {
  const cleanYtId = video.ytVideoId ? video.ytVideoId.replace(/^v_/, '') : ''
  const thumbnail = video.thumbnail || video.summary_data?.frame ||
    (cleanYtId ? `https://i.ytimg.com/vi/${cleanYtId}/hqdefault.jpg` : '/placeholder.svg')
  return {
    ...video,
    ytVideoId: video.ytVideoId || video?.summary_data?.yt_video_id || video?.summary_data?.['fv.yt_video_id'] || '',
    title: video.title || '', description: video.description || null, thumbnail,
    duration: video.duration || 0,
    publishedAt: video.publishedAt || video.summary_data?.published_at || '',
    totalSpend: video.totalSpend || 0, is_unlisted: Boolean(video.is_unlisted),
    language: video.language || video.summary_data?.language || '',
    category: video.category ?? video.summary_data?.category_id ?? null,
    last30Days: video.last30Days || 0, last90Days: video.last90Days || 0,
    brandName: video.brandName || video.summary_data?.brand_name || '',
    brandId: video.brandId || video.summary_data?.brand_id || 0,
    similarity_score: video.similarity_score ?? null,
    orientation: video.orientation ?? video.summary_data?.orientation ?? 0,
    days_running: video.days_running ?? 0, is_active: video.is_active ?? false,
    refreshed_at: video.refreshed_at || video.summary_data?.updated_at || null,
    enrichment: video.enrichment || null, summary_data: video.summary_data || null,
    firstSeen: video.publishedAt || video.summary_data?.published_at || '',
    lastSeen: video.summary_data?.updated_at || video.refreshed_at || video.publishedAt || '',
    views: video.totalSpend || 0,
    channel: video.brandName || video.summary_data?.brand_name || '',
    url: cleanYtId ? `https://youtube.com/watch?v=${cleanYtId}` : '',
    companyName: video.brandName || video.summary_data?.brand_name || '',
  }
}

export async function GET() {
  return withCORS(NextResponse.json({ error: 'Method not allowed. Use POST instead.' }, { status: 405 }))
}
