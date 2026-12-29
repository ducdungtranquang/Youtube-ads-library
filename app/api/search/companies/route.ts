export const runtime = "nodejs"
export const maxDuration = 300
import { NextRequest, NextResponse } from 'next/server'
import { supabaseCacheManager, SearchPayload } from '@/lib/supabase-cache'
import { vidTaoManager } from '@/lib/vidtao/manager'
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

async function runSearch(searchParams: any, signal: AbortSignal) {
  const result = await vidTaoManager.searchCompanies(searchParams, { signal })
  if (!result.success) throw new Error(result.error || 'Companies search failed')
  const data = result.data
  return {
    ...data, success: true, data: data?.data || { results: [] },
    total_available: data?.total_available || 0, total_results: data?.total_results || 0,
    account: result.account, search_type: data?.search_type || 'companies', cached: false,
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request)
  if (auth.error) return withCORS(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
  try {
    const body = await request.json()
    const { searchTerm, page = 1, limit = 50, filters = {} } = body
    const searchPayload: SearchPayload = { type: 'companies', searchTerm, page, limit, filters }
    const searchParams = {
      searchTerm, page, limit,
      countryId: filters.countryId, categoryIds: filters.categoryIds, language: filters.language,
      dateFrom: filters.dateFrom, dateTo: filters.dateTo,
      sortProp: filters.sortProp || 'date', orderAsc: filters.orderAsc || false, filters,
    }
    const pending = (id: string, createdAt: string, retriggered = false) => withCORS(NextResponse.json({
      status: 'pending', message: 'Companies search is being processed. Please poll again.',
      cacheId: id, createdAt, retriggered,
    }))
    const cacheEntry = await supabaseCacheManager.getCacheEntry('companies', searchPayload)
    if (cacheEntry?.status === 'completed') return withCORS(NextResponse.json(cacheEntry.result_data))
    if (cacheEntry?.status === 'pending' && !isStalePending(cacheEntry)) return pending(cacheEntry.id, cacheEntry.created_at)
    if (cacheEntry?.status === 'error' && !isRetryableError(cacheEntry)) {
      return withCORS(NextResponse.json({ error: 'Search failed', details: cacheEntry.error_message || 'Cached error' }, { status: 500 }))
    }
    if (cacheEntry) {
      await requeueEntry(cacheEntry.id)
      await dispatchJob(cacheEntry.id, (signal) => runSearch(searchParams, signal))
      return pending(cacheEntry.id, cacheEntry.created_at, true)
    }
    const pendingEntry = await supabaseCacheManager.createPendingEntry('companies', searchPayload, 120)
    if (!pendingEntry) return withCORS(NextResponse.json({ error: 'Failed to initialize search request' }, { status: 500 }))
    await dispatchJob(pendingEntry.id, (signal) => runSearch(searchParams, signal))
    return pending(pendingEntry.id, pendingEntry.created_at)
  } catch (error) {
    return withCORS(NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Unknown error occurred' }, { status: 500 }))
  }
}
export async function GET() {
  return withCORS(NextResponse.json({ error: 'Method not allowed. Use POST instead.' }, { status: 405 }))
}
