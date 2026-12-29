#!/usr/bin/env node
// Standalone VidTao worker — runs free on Bryan's VM/bot, PM2 1 instance.
// Polls Supabase search_cache for pending mkt/brands/companies rows,
// claims with a lease (updated_at heartbeat), calls VidTao with explicit
// timeout + account rotation + sticky proxy, always writes terminal status.
//
// Required env (server-side only, never commit):
//   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
//   VIDTAO_EMAIL_1, VIDTAO_PASSWORD_1 [, VIDTAO_PROXY_1] ... up to _10
// Optional: VIDTAO_WORKER_POLL_MS=5000 VIDTAO_FETCH_TIMEOUT_MS=240000
//   VIDTAO_JOB_TIMEOUT_MS=300000 VIDTAO_STALE_PENDING_MS=150000
//   VIDTAO_HEARTBEAT_MS=30000 VIDTAO_REQUEST_LIMIT=100
// Proxy needs optional package: npm i undici   (only on worker host)
// Web app must set VIDTAO_WORKER_MODE=external to enqueue-only.
import { pathToFileURL } from 'node:url'
import { createServer } from 'node:http'

export const envInt = (name, fallback) => Number(process.env[name] || fallback)

export function parseAccounts(env = process.env) {
  const accounts = []
  for (let i = 1; i <= 10; i++) {
    const email = env[`VIDTAO_EMAIL_${i}`] || ''
    const password = env[`VIDTAO_PASSWORD_${i}`] || ''
    if (!email && !password) continue
    accounts.push({ id: `account${i}`, email, password, proxyUrl: env[`VIDTAO_PROXY_${i}`] || undefined,
      token: null, refreshToken: null, tokenExpiry: 0, lastUsed: 0, requestCount: 0,
      windowStart: Date.now(), blockedUntil: 0 })
  }
  return accounts
}

export function isStalePending(entry, now = Date.now(), staleMs = envInt('VIDTAO_STALE_PENDING_MS', 150000)) {
  if (entry.status !== 'pending') return false
  const touched = Date.parse(entry.updated_at || entry.created_at || '')
  return !Number.isFinite(touched) || now - touched > staleMs
}

export function payloadFromCacheKey(cacheKey) {
  const idx = String(cacheKey || '').indexOf(':')
  if (idx < 0) throw new Error('Invalid cache_key')
  return JSON.parse(String(cacheKey).slice(idx + 1))
}

export function combinedSignal(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(Math.max(1000, timeoutMs))
  if (!signal) return timeout
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : timeout
}

const FIREBASE_KEY = process.env.VIDTAO_FIREBASE_API_KEY || 'AIzaSyBT1Pf100i5fUrcOo9CzFZv3Yb5-xwq-Og'
const HEADERS = {
  Referer: 'https://www.vidtao.com/',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36',
  'X-VidTao-Client': '3',
}

const dispatchers = new Map()
export async function proxyDispatcher(proxyUrl) {
  if (!proxyUrl) return undefined
  if (dispatchers.has(proxyUrl)) return dispatchers.get(proxyUrl)
  const undici = await import('undici').catch(() => null)
  if (!undici?.ProxyAgent) throw new Error('VIDTAO_PROXY_* set but "undici" not installed on worker host. Run: npm i undici')
  const dispatcher = new undici.ProxyAgent(proxyUrl)
  dispatchers.set(proxyUrl, dispatcher)
  return dispatcher
}

export class SupabaseRest {
  constructor(url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, fetchImpl = fetch) {
    if (!url || !key) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY')
    this.base = `${url.replace(/\/$/, '')}/rest/v1`
    this.key = key
    this.fetch = fetchImpl
  }
  async req(path, init = {}) {
    const res = await this.fetch(`${this.base}${path}`, {
      ...init,
      signal: combinedSignal(init.signal, envInt('VIDTAO_SUPABASE_TIMEOUT_MS', 30000)),
      headers: { apikey: this.key, Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json',
        Prefer: 'return=representation', ...(init.headers || {}) },
    })
    const text = await res.text()
    const data = text ? JSON.parse(text) : null
    if (!res.ok) throw new Error(`Supabase ${res.status}: ${text.slice(0, 300)}`)
    return data
  }
  async listPending(limit = 5) {
    return this.req(`/search_cache?status=eq.pending&search_type=in.(mkt,brands,companies)&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&order=updated_at.asc&limit=${limit}`)
  }
  /** CAS claim: only succeeds if updated_at still equals the value we read. */
  async claim(entry) {
    const now = new Date().toISOString()
    const rows = await this.req(`/search_cache?id=eq.${entry.id}&status=eq.pending&updated_at=eq.${encodeURIComponent(entry.updated_at)}`, {
      method: 'PATCH', body: JSON.stringify({ updated_at: now }),
    })
    return rows?.length ? { ...entry, updated_at: now } : null
  }
  async heartbeat(id) {
    await this.req(`/search_cache?id=eq.${id}&status=eq.pending`, {
      method: 'PATCH', body: JSON.stringify({ updated_at: new Date().toISOString() }),
    }).catch((e) => console.error('[worker] heartbeat failed', id, e.message))
  }
  async terminal(id, status, result, errorMessage) {
    const rows = await this.req(`/search_cache?id=eq.${id}&status=eq.pending`, {
      method: 'PATCH',
      body: JSON.stringify({ status, result_data: status === 'completed' ? result : null,
        error_message: status === 'error' ? String(errorMessage || 'Search failed').slice(0, 1000) : null,
        updated_at: new Date().toISOString() }),
    })
    return rows?.length > 0
  }
}

export class VidTaoClient {
  constructor(accounts = parseAccounts(), fetchImpl = fetch) {
    this.accounts = accounts
    this.fetch = fetchImpl
  }
  available(tried) {
    const now = Date.now()
    const limit = envInt('VIDTAO_REQUEST_LIMIT', 100)
    const list = this.accounts.filter((a) => {
      if (tried.has(a.id) || !a.email || !a.password || now < a.blockedUntil) return false
      if (now - a.windowStart >= 3600000) { a.windowStart = now; a.requestCount = 0 }
      return a.requestCount < limit
    }).sort((a, b) => a.lastUsed - b.lastUsed)
    return list[0] || null
  }
  async auth(account, signal) {
    if (account.token && Date.now() + 300000 < account.tokenExpiry) return true
    const url = account.refreshToken
      ? `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_KEY}`
      : `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_KEY}`
    const body = account.refreshToken
      ? { grant_type: 'refresh_token', refresh_token: account.refreshToken }
      : { clientType: 'CLIENT_TYPE_WEB', email: account.email, password: account.password, returnSecureToken: true }
    const res = await this.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), dispatcher: await proxyDispatcher(account.proxyUrl),
      signal: combinedSignal(signal, envInt('VIDTAO_AUTH_TIMEOUT_MS', 30000)) })
    if (!res.ok) { account.refreshToken = null; return false }
    const data = await res.json()
    account.token = data.idToken || data.id_token || null
    account.refreshToken = data.refreshToken || data.refresh_token || account.refreshToken
    account.tokenExpiry = Date.now() + 50 * 60000
    return !!account.token
  }
  async call(url, body, signal) {
    const tried = new Set()
    let lastError = 'No available VidTao accounts'
    for (;;) {
      const account = this.available(tried)
      if (!account) throw new Error(lastError)
      tried.add(account.id)
      try {
        if (!(await this.auth(account, signal))) {
          account.blockedUntil = Date.now() + 600000
          throw new Error(`VidTao auth failed for ${account.id}`)
        }
        const res = await this.fetch(url, { method: 'POST',
          headers: { ...HEADERS, Authorization: `Bearer ${account.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body), dispatcher: await proxyDispatcher(account.proxyUrl),
          signal: combinedSignal(signal, envInt('VIDTAO_FETCH_TIMEOUT_MS', 240000)) })
        account.lastUsed = Date.now(); account.requestCount++
        if (res.status === 401) { account.token = null; account.blockedUntil = Date.now() + 600000; throw new Error(`VidTao 401 (${account.id})`) }
        if (res.status === 429) { account.blockedUntil = Date.now() + 3600000; throw new Error(`VidTao 429 rate limited (${account.id})`) }
        if (!res.ok) throw new Error(`VidTao API error: ${res.status} ${(await res.text()).slice(0, 200)}`)
        return { data: await res.json(), account: account.id }
      } catch (error) {
        if (error?.name === 'AbortError' || error?.name === 'TimeoutError' || signal?.aborted) throw error
        lastError = error.message
        if (!account.blockedUntil || account.blockedUntil < Date.now()) account.blockedUntil = Date.now() + 300000
      }
    }
  }
}

export function vidTaoBody(type, payload) {
  const f = payload.filters || {}
  const get = (k, d) => f[k] ?? payload[k] ?? d
  if (type === 'mkt') {
    const raw = String(get('sortProp', 'total')).toLowerCase()
    return { searchTerm: payload.searchTerm || '', limit: payload.limit || 210, page: payload.page || 1,
      sortProp: raw === 'date' ? 'date' : raw === 'relevance' || raw === 'similarity_score' ? 'similarity_score' : 'total',
      orderAsc: get('orderAsc', false), orientation: get('orientation', 0), durationRanges: get('durationRanges', []),
      dateFrom: get('dateFrom', ''), dateTo: get('dateTo', ''), countryId: get('countryId', 0),
      language: get('language', ''), categoryIds: get('categoryIds', []), showVideos: get('showVideos', 'unlisted') }
  }
  const sortMap = { date: null, totalSpend: 'totalSpend', views: 'totalSpend', relevance: 'similarity_score' }
  const rawSort = get('sortProp', 'date')
  return { searchTerm: payload.searchTerm || '', limit: payload.limit || (type === 'brands' ? 500 : 1000),
    page: payload.page || 1, sortProp: sortMap[rawSort] !== undefined ? sortMap[rawSort] : null,
    orderAsc: get('orderAsc', false), countryId: get('countryId', 0), isAffiliate: false,
    affiliateNetworkIds: [], affiliateCountryId: get('countryId', 0), categoryIds: get('categoryIds', []),
    softwareIds: [], offerIds: [], language: get('language', ''), showVideos: get('showVideos', 'unlisted'),
    dateFrom: get('dateFrom', ''), dateTo: get('dateTo', '') }
}

export const VIDTAO_URLS = {
  mkt: 'https://apiv2.vidtao.com/search/videos/enriched',
  brands: 'https://apiv2.vidtao.com/search/brands/enriched',
  companies: 'https://apiv2.vidtao.com/search/companies/enhanced',
}

export function transformResult(type, payload, data, account) {
  if (type !== 'mkt') {
    return { ...data, success: true, data: data?.data || { results: [] },
      total_available: data?.total_available || 0, total_results: data?.total_results || 0,
      account, search_type: data?.search_type || type, cached: false }
  }
  const limit = payload.limit || 210
  return { success: data.success, search_type: data.search_type, keyword: data.keyword,
    total_results: data.total_results, total_available: data.total_available,
    qdrant_matches: data.qdrant_matches, external_matches: data.external_matches,
    external_matches_used: data.external_matches_used, external_service_used: data.external_service_used,
    clickhouse_matches: data.clickhouse_matches, swiped_matches: data.swiped_matches,
    parameters: data.parameters, timing: data.timing,
    data: { hasMore: data.data?.hasMore || false,
      results: (data.data?.results || []).map(transformVideo),
      pagination: { page: payload.page || 1, limit, total: data.total_available || 0,
        totalPages: Math.ceil((data.total_available || 0) / limit), hasNextPage: data.data?.hasMore || false } } }
}

export function transformVideo(video) {
  const cleanYtId = video.ytVideoId ? String(video.ytVideoId).replace(/^v_/, '') : ''
  return { ...video,
    ytVideoId: video.ytVideoId || video.summary_data?.yt_video_id || '',
    title: video.title || '', description: video.description || null,
    thumbnail: video.thumbnail || video.summary_data?.frame || (cleanYtId ? `https://i.ytimg.com/vi/${cleanYtId}/hqdefault.jpg` : '/placeholder.svg'),
    duration: video.duration || 0, publishedAt: video.publishedAt || video.summary_data?.published_at || '',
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
    views: video.totalSpend || 0, channel: video.brandName || video.summary_data?.brand_name || '',
    url: cleanYtId ? `https://youtube.com/watch?v=${cleanYtId}` : '',
    companyName: video.brandName || video.summary_data?.brand_name || '' }
}

export async function processEntry(entry, { db, client }) {
  const claimed = await db.claim(entry)
  if (!claimed) return 'skipped-claim'
  const controller = new AbortController()
  const jobTimeout = setTimeout(() => controller.abort(new Error('VidTao job timed out')), envInt('VIDTAO_JOB_TIMEOUT_MS', 300000))
  const heartbeat = setInterval(() => db.heartbeat(entry.id), envInt('VIDTAO_HEARTBEAT_MS', 30000))
  try {
    const payload = payloadFromCacheKey(entry.cache_key)
    const { data, account } = await client.call(VIDTAO_URLS[entry.search_type], vidTaoBody(entry.search_type, payload), controller.signal)
    await db.terminal(entry.id, 'completed', transformResult(entry.search_type, payload, data, account))
    return 'completed'
  } catch (error) {
    await db.terminal(entry.id, 'error', null, error?.message || 'VidTao worker failed')
    return 'error'
  } finally {
    clearTimeout(jobTimeout); clearInterval(heartbeat)
  }
}

export async function pollOnce({ db, client }) {
  const pending = await db.listPending(5)
  // Claimable = fresh enqueue (never touched since create/requeue: updated_at
  // far in past after requeue, or created recently with no heartbeat yet is
  // ambiguous) — with a single worker instance, CAS claim makes this safe:
  // we process oldest first, one at a time.
  const entry = pending?.[0]
  if (!entry) return 'idle'
  return processEntry(entry, { db, client })
}

// Lightweight ping: returns immediately, never does heavy work inline.
// It only nudges an async single-flight queue drain (stale pending rows are
// claimable because claim is CAS on updated_at and heartbeat lease expires).
export function createPingHandler({ drain, accounts = 0 }) {
  let draining = false
  const triggerDrain = () => {
    if (draining) return false
    draining = true
    Promise.resolve().then(drain).catch((e) => console.error('[vidtao-worker] ping drain error', e.message))
      .finally(() => { draining = false })
    return true
  }
  const handler = (req, res) => {
    const triggered = triggerDrain()
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ ok: true, service: 'vidtao-worker', accounts, drainTriggered: triggered, ts: Date.now() }))
  }
  return { handler, triggerDrain, isDraining: () => draining }
}

async function main() {
  const db = new SupabaseRest()
  const client = new VidTaoClient()
  if (!client.accounts.length) throw new Error('No VIDTAO_EMAIL_<n>/VIDTAO_PASSWORD_<n> configured')
  console.log(`[vidtao-worker] started, accounts=${client.accounts.length}, poll=${envInt('VIDTAO_WORKER_POLL_MS', 5000)}ms`)
  let stopping = false
  let wakeResolve = null
  const wake = () => { if (wakeResolve) { wakeResolve(); wakeResolve = null } }
  const drainQueue = async () => {
    // Bounded drain: at most 20 jobs per ping/wake, one at a time.
    for (let i = 0; i < 20 && !stopping; i++) {
      const outcome = await pollOnce({ db, client })
      if (outcome === 'idle') break
      console.log('[vidtao-worker] drain', outcome)
    }
  }
  const ping = createPingHandler({ drain: drainQueue, accounts: client.accounts.length })
  // Render free web service: must bind $PORT. Any HTTP hit (health check,
  // FE poll wake ping) wakes the sleeping instance and nudges the poll loop.
  // On a VM (Oracle Always Free / Bryan bot) set VIDTAO_WORKER_HTTP=0 or keep
  // it on localhost — polling works either way.
  if (process.env.VIDTAO_WORKER_HTTP !== '0') {
    const port = Number(process.env.PORT || 10000)
    const server = createServer((req, res) => {
      wake()
      // /ping and /health are identical lightweight wake+drain triggers;
      // uptime ping every 5 min keeps Render free awake.
      ping.handler(req, res)
    })
    server.listen(port, () => console.log(`[vidtao-worker] http wake server on :${port}`))
    process.on('SIGTERM', () => server.close())
  }
  process.on('SIGTERM', () => { stopping = true; wake() })
  process.on('SIGINT', () => { stopping = true; wake() })
  while (!stopping) {
    try {
      const outcome = await pollOnce({ db, client })
      if (outcome === 'idle') {
        await Promise.race([
          new Promise((r) => setTimeout(r, envInt('VIDTAO_WORKER_POLL_MS', 5000))),
          new Promise((r) => { wakeResolve = r }),
        ])
      } else console.log('[vidtao-worker]', outcome)
    } catch (error) {
      console.error('[vidtao-worker] poll error', error.message)
      await new Promise((r) => setTimeout(r, envInt('VIDTAO_WORKER_POLL_MS', 5000)))
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error('[vidtao-worker] fatal', error); process.exit(1) })
}
