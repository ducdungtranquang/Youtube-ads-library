import { vidTaoManager } from '@/lib/vidtao-manager'
import { supabaseAdmin, supabaseCacheManager } from '@/lib/supabase-cache'
import type { MKTSearchResponse, TransformedVideoResult } from '@/types/mkt-search'
import { resolveVideoThumbnail } from '@/lib/youtube-thumbnail'

export const STALE_PENDING_MS = Number(process.env.YT_SEARCH_STALE_MS || 75000)
export const ERROR_RETRY_MS = Number(process.env.YT_SEARCH_ERROR_RETRY_MS || 30000)
const JOB_TIMEOUT_MS = Number(process.env.YT_SEARCH_JOB_TIMEOUT_MS || 240000)

export function isStalePending(entry: { status: string; updated_at?: string; created_at?: string }, now = Date.now()) {
  if (entry.status !== 'pending') return false
  const ts = Date.parse(entry.updated_at || entry.created_at || '')
  return Number.isFinite(ts) && now - ts > STALE_PENDING_MS
}

export function isRetryableError(entry: { status: string; updated_at?: string; created_at?: string }, now = Date.now()) {
  if (entry.status !== 'error') return false
  const ts = Date.parse(entry.updated_at || entry.created_at || '')
  return !Number.isFinite(ts) || now - ts > ERROR_RETRY_MS
}

/** CAS claim: only one poller/request retriggers a stale pending job. */
export async function claimStalePending(cacheId: string, updatedAt: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from('search_cache')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', cacheId)
    .eq('status', 'pending')
    .eq('updated_at', updatedAt)
    .select('id')
  return !error && Array.isArray(data) && data.length === 1
}

export function payloadFromCacheKey(cacheKey: string): any | null {
  try {
    const idx = cacheKey.indexOf(':')
    return idx >= 0 ? JSON.parse(cacheKey.slice(idx + 1)) : null
  } catch { return null }
}

export async function runMktSearchJob(cacheId: string, searchParams: any): Promise<void> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), JOB_TIMEOUT_MS)
  const heartbeat = setInterval(() => {
    void supabaseAdmin.from('search_cache')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', cacheId).eq('status', 'pending')
  }, 20000)
  try {
    const result = await vidTaoManager.mktSearch({
      ...searchParams, limit: 200, page: 1,
    }, controller.signal)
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
          page: 1, limit: 200, total: data.total_available || 0,
          totalPages: Math.ceil((data.total_available || 0) / 200),
          hasNextPage: data.data?.hasMore || false,
        },
      },
    }
    await supabaseCacheManager.updateCacheEntry(cacheId, 'completed', transformed)
  } catch (error) {
    // Always terminal, including timeout/abort: never leave silent pending.
    await supabaseCacheManager.updateCacheEntry(
      cacheId, 'error', null,
      controller.signal.aborted ? 'VidTao search timed out, please retry' :
        error instanceof Error ? error.message : 'Background search failed',
    )
  } finally {
    clearTimeout(timeout)
    clearInterval(heartbeat)
  }
}

function transformVidTaoVideo(video: any): TransformedVideoResult {
  const clickUrls: string[] = Array.isArray(video.clickUrls)
    ? video.clickUrls.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
    : (typeof video.clickUrl === 'string' && video.clickUrl.trim() ? [video.clickUrl.trim()] : [])
  const rawYtId = typeof video.ytVideoId === 'string' ? video.ytVideoId.trim() : ''
  const isRealYtId = /^[a-zA-Z0-9_-]{11}$/.test(rawYtId) && !rawYtId.startsWith('v_')
  return {
    ytVideoId: rawYtId, title: video.title, description: video.description,
    thumbnail: resolveVideoThumbnail(video), duration: video.duration, publishedAt: video.publishedAt,
    totalSpend: video.totalSpend, is_unlisted: video.is_unlisted, language: video.language,
    category: video.category, last30Days: video.last30Days, last90Days: video.last90Days,
    brandName: video.brandName, brandId: video.brandId, similarity_score: video.similarity_score,
    firstSeen: video.publishedAt, lastSeen: video.summary_data?.updated_at || video.publishedAt,
    views: video.totalSpend, channel: video.brandName,
    url: isRealYtId ? `https://youtube.com/watch?v=${rawYtId}` : '',
    companyName: video.brandName, clickUrls,
    landingPage: clickUrls[0] || (typeof video.landingPage === 'string' && video.landingPage.trim() ? video.landingPage.trim() : null),
    transcript: typeof video.transcript === 'string' && video.transcript.trim() ? video.transcript.trim() : null,
  }
}
