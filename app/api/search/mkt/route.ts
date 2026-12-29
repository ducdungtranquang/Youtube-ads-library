export const runtime = "nodejs"
export const maxDuration = 300
import { NextRequest, NextResponse, after } from 'next/server'
import { supabaseCacheManager, SearchPayload } from '@/lib/supabase-cache'
import { supabase } from '@/lib/supabase'
import { claimStalePending, isRetryableError, isStalePending, runMktSearchJob } from '@/lib/yt-search-job'

function withCORS(response: NextResponse) {
  response.headers.set("Access-Control-Allow-Origin", "*")
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
  response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization")
  return response
}
export async function OPTIONS() { return withCORS(new NextResponse(null, { status: 204 })) }

async function requireAuth(request: NextRequest) {
  const authHeader = request.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return true
  const { data: { user }, error } = await supabase.auth.getUser(authHeader.split(' ')[1])
  return Boolean(error || !user)
}

export async function POST(request: NextRequest) {
  if (await requireAuth(request)) return withCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
  try {
    const body = await request.json()
    const {
      searchTerm, countryId = 0, language = '', categoryIds = [], dateFrom = '', dateTo = '',
      showVideos = 'unlisted', sortProp = 'date', orderAsc = false, limit = 300, page = 1,
    } = body
    if (!searchTerm?.trim()) return withCORS(NextResponse.json({ error: 'Search term is required' }, { status: 400 }))
    const searchPayload: SearchPayload = {
      searchTerm: searchTerm.trim(), countryId, language: language || '',
      categoryIds: categoryIds.length > 0 ? categoryIds : [], dateFrom: dateFrom || '',
      dateTo: dateTo || '', showVideos, sortProp, orderAsc, limit, page,
    }
    const cacheEntry = await supabaseCacheManager.getCacheEntry('mkt', searchPayload)
    if (cacheEntry?.status === 'completed') return withCORS(NextResponse.json(cacheEntry.result_data))
    if (cacheEntry?.status === 'pending') {
      if (isStalePending(cacheEntry) && await claimStalePending(cacheEntry.id, cacheEntry.updated_at)) {
        after(() => runMktSearchJob(cacheEntry.id, searchPayload))
      }
      return withCORS(NextResponse.json({ status: 'pending', message: 'Search request is being processed. Please poll again.', cacheId: cacheEntry.id, createdAt: cacheEntry.created_at }))
    }
    if (cacheEntry?.status === 'error' && !isRetryableError(cacheEntry)) {
      return withCORS(NextResponse.json({ status: 'error', error: cacheEntry.error_message || 'Search failed, please retry' }, { status: 502 }))
    }
    const pendingEntry = await supabaseCacheManager.createPendingEntry('mkt', searchPayload, 120)
    if (!pendingEntry) return withCORS(NextResponse.json({ error: 'Failed to initialize search request' }, { status: 500 }))
    // Vercel: return pending fast; after() keeps function alive for the job
    // within maxDuration. If the instance dies, polling retriggers stale pending.
    after(() => runMktSearchJob(pendingEntry.id, searchPayload))
    return withCORS(NextResponse.json({ status: 'pending', message: 'Search request initiated. Please poll for results.', cacheId: pendingEntry.id, createdAt: pendingEntry.created_at }))
  } catch (error) {
    return withCORS(NextResponse.json({ error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 }))
  }
}

export async function GET() {
  return withCORS(NextResponse.json({ error: 'Method not allowed. Use POST instead.' }, { status: 405 }))
}
