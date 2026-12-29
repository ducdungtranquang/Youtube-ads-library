// Shared pending-job lifecycle for VidTao search routes.
//
// Modes (env VIDTAO_WORKER_MODE):
// - "inline" (default): web process runs the job in background, but with
//   propagated abort/timeout, heartbeat, and a guaranteed terminal update.
//   Works on Render free / Vercel exactly as before, minus stuck pending.
// - "external": route only enqueues (pending row). The standalone worker
//   (worker/vidtao-worker.mjs on Bryan's VM/bot, PM2 1 instance) claims it.
//   No paid service required.
//
// Lease/heartbeat use search_cache.updated_at (no schema change):
// worker/inline runner touches updated_at every heartbeat; a pending row
// whose updated_at is older than STALE_MS is orphaned and re-triggered.
import { supabaseAdmin, supabaseCacheManager, SearchCacheEntry } from '@/lib/supabase-cache'

export const STALE_PENDING_MS = Number(process.env.VIDTAO_STALE_PENDING_MS || 150000)
export const ERROR_RETRY_MS = Number(process.env.VIDTAO_ERROR_RETRY_MS || 30000)
export const JOB_TIMEOUT_MS = Number(process.env.VIDTAO_JOB_TIMEOUT_MS || 300000)
export const HEARTBEAT_MS = Number(process.env.VIDTAO_HEARTBEAT_MS || 30000)
export const externalWorkerMode = () => process.env.VIDTAO_WORKER_MODE === 'external'

export function isStalePending(entry: Pick<SearchCacheEntry, 'status' | 'updated_at' | 'created_at'>, now = Date.now()): boolean {
  if (entry.status !== 'pending') return false
  const touched = Date.parse(entry.updated_at || entry.created_at || '')
  return !Number.isFinite(touched) || now - touched > STALE_PENDING_MS
}

export function isRetryableError(entry: Pick<SearchCacheEntry, 'status' | 'updated_at' | 'created_at'>, now = Date.now()): boolean {
  if (entry.status !== 'error') return false
  const touched = Date.parse(entry.updated_at || entry.created_at || '')
  return !Number.isFinite(touched) || now - touched > ERROR_RETRY_MS
}

/** Reset a stale-pending / old-error row so a runner picks it up now. */
export async function requeueEntry(id: string): Promise<boolean> {
  const staleAt = new Date(Date.now() - STALE_PENDING_MS - 1000).toISOString()
  const { data, error } = await supabaseAdmin
    .from('search_cache')
    .update({ status: 'pending', error_message: null, updated_at: staleAt })
    .eq('id', id)
    .in('status', ['pending', 'error'])
    .select('id')
  if (error) { console.error('[search-job] requeue failed', error); return false }
  return (data?.length || 0) > 0
}

async function heartbeat(id: string) {
  await supabaseAdmin.from('search_cache')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', id).eq('status', 'pending')
}

async function terminalUpdate(id: string, status: 'completed' | 'error', result: any, errorMessage?: string) {
  // Conditional on still-pending so an external worker result is never clobbered.
  const { data, error } = await supabaseAdmin.from('search_cache')
    .update({
      status,
      result_data: status === 'completed' ? result : null,
      error_message: status === 'error' ? (errorMessage || 'Search failed') : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id).eq('status', 'pending')
    .select('id')
  if (error) console.error('[search-job] terminal update failed', id, error)
  return (data?.length || 0) > 0
}

/**
 * Run a job inline with heartbeat + job timeout. ALWAYS writes a terminal
 * status (completed/error), including on abort/timeout — never returns
 * silently leaving `pending` behind.
 */
export function runInlineJob(cacheId: string, job: (signal: AbortSignal) => Promise<any>): void {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(new Error(`VidTao job timed out after ${JOB_TIMEOUT_MS}ms`)), JOB_TIMEOUT_MS)
  const heartbeatId = setInterval(() => { heartbeat(cacheId).catch(() => {}) }, HEARTBEAT_MS)
  heartbeat(cacheId).catch(() => {})
  ;(async () => {
    try {
      const result = await job(controller.signal)
      await terminalUpdate(cacheId, 'completed', result)
    } catch (error) {
      await terminalUpdate(cacheId, 'error', null, error instanceof Error ? error.message : 'Background search failed')
    } finally {
      clearTimeout(timeoutId)
      clearInterval(heartbeatId)
    }
  })().catch(async (error) => {
    // Last-resort terminal write; job() itself is already guarded above.
    clearTimeout(timeoutId); clearInterval(heartbeatId)
    await supabaseCacheManager.updateCacheEntry(cacheId, 'error', null, String(error?.message || error)).catch(() => {})
  })
}

/** Enqueue-or-run decision shared by mkt/brands/companies routes. */
export async function dispatchJob(cacheId: string, job: (signal: AbortSignal) => Promise<any>): Promise<void> {
  if (externalWorkerMode()) {
    // Make the row immediately claimable by the external worker.
    await requeueEntry(cacheId)
    return
  }
  runInlineJob(cacheId, job)
}
