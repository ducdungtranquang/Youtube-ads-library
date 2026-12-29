// VidTao API Services.
// Fixes vs previous version:
// - caller AbortSignal + explicit timeout propagated to EVERY fetch
// - account rotation is bounded (each account tried at most once per call,
//   plus one token-refresh retry) instead of unbounded recursion
// - abort/timeout does NOT rotate accounts and is returned as an error,
//   so callers can always move the cache entry out of `pending`
// - sticky proxy per account (VIDTAO_PROXY_<n>) via undici dispatcher
import { VidTaoResponse, QuickSearchParams, MKTSearchParams, VidTaoRequestOptions, VidTaoAccount } from './types'
import { VIDTAO_CONFIG } from './config'
import { VidTaoAccountManager } from './account-manager'
import { VidTaoAuth } from './auth'
import { fetchWithTimeout, proxyDispatcher, isAbortError } from './fetch-timeout'

const BROWSER_HEADERS = {
  'Referer': 'https://www.vidtao.com/',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Safari/537.36',
  'X-VidTao-Client': '3',
  'sec-ch-ua': '"Google Chrome";v="155", "Chromium";v="155", "Not(A:Brand";v="24"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"Windows"',
}

type RequestSpec = { url: string; method: string; body?: unknown; headers?: Record<string, string> }

export class VidTaoAPIService {
  constructor(private accountManager: VidTaoAccountManager) {}

  private async execute(spec: RequestSpec, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    const tried = new Set<string>()
    let lastError = 'No available VidTao accounts. All accounts are blocked or rate limited.'
    // Bounded rotation: at most one attempt per configured account.
    for (;;) {
      if (opts.signal?.aborted) return { success: false, error: 'VidTao request aborted' }
      const account = this.accountManager.getAvailableAccount(tried)
      if (!account) return { success: false, error: lastError }
      tried.add(account.id)
      try {
        return await this.executeWithAccount(account, spec, opts, false)
      } catch (error: any) {
        if (isAbortError(error) || opts.signal?.aborted) {
          return { success: false, error: `VidTao request timed out/aborted after ${opts.timeoutMs ?? VIDTAO_CONFIG.FETCH_TIMEOUT_MS}ms`, account: account.id }
        }
        lastError = error instanceof Error ? error.message : 'Unknown error'
        // executeWithAccount already applied cooldown where appropriate;
        // continue rotating to the next account.
      }
    }
  }

  private async executeWithAccount(
    account: VidTaoAccount,
    spec: RequestSpec,
    opts: VidTaoRequestOptions,
    isTokenRetry: boolean,
  ): Promise<VidTaoResponse> {
    const hasValidToken = await VidTaoAuth.ensureValidToken(account, opts)
    if (!hasValidToken) {
      account.isBlocked = true
      account.blockUntil = Date.now() + 10 * 60 * 1000
      throw new Error(`VidTao auth failed for ${account.id}`)
    }
    let response: Response
    try {
      response = await fetchWithTimeout(spec.url, {
        method: spec.method,
        headers: {
          'Authorization': `Bearer ${account.token || account.accessToken}`,
          'Content-Type': 'application/json',
          'User-Agent': BROWSER_HEADERS['User-Agent'],
          ...(spec.headers || {}),
        },
        body: spec.body === undefined ? undefined : JSON.stringify(spec.body),
        dispatcher: await proxyDispatcher(account.proxyUrl),
      }, { signal: opts.signal, timeoutMs: opts.timeoutMs ?? VIDTAO_CONFIG.FETCH_TIMEOUT_MS })
    } catch (error) {
      if (!isAbortError(error)) {
        account.isBlocked = true
        account.blockUntil = Date.now() + 5 * 60 * 1000
      }
      throw error
    }
    account.lastUsed = Date.now()
    account.lastRequestTime = Date.now()
    account.requestCount++

    if (response.status === 401 && !isTokenRetry) {
      const newToken = await VidTaoAuth.refreshToken(account, opts)
      if (newToken) return this.executeWithAccount(account, spec, opts, true)
      account.isBlocked = true
      account.blockUntil = Date.now() + 10 * 60 * 1000
      throw new Error(`VidTao API error: 401 Unauthorized (${account.id})`)
    }
    if (response.status === 429) {
      account.isBlocked = true
      account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
      throw new Error(`VidTao API error: 429 rate limited (${account.id})`)
    }
    if (response.status === 403) {
      account.isBlocked = true
      account.blockUntil = Date.now() + 15 * 60 * 1000
      throw new Error(`VidTao API error: 403 Forbidden (${account.id})`)
    }
    if (!response.ok) {
      const errorText = await response.text().catch(() => '')
      throw new Error(`VidTao API error: ${response.status} ${response.statusText} ${errorText.slice(0, 200)}`)
    }
    return { success: true, data: await response.json(), account: account.id }
  }

  async makeRequest(endpoint: string, params: any = {}, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    const url = new URL(`${VIDTAO_CONFIG.VIDTAO_BASE_URL}${endpoint}`)
    Object.keys(params).forEach((key) => {
      if (params[key] !== undefined && params[key] !== null) url.searchParams.append(key, params[key].toString())
    })
    return this.execute({ url: url.toString(), method: 'GET' }, opts)
  }

  async quickSearch(params: QuickSearchParams & { query?: string }, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.execute({
      url: `${VIDTAO_CONFIG.VIDTAO_BASE_URL}/api/public/videos/quick`,
      method: 'POST',
      body: {
        affiliateCountryId: params.affiliateCountryId || 0,
        affiliateNetworkIds: params.affiliateNetworkIds || [],
        categoryIds: params.categoryIds || [],
        countryId: params.countryId || 0,
        dateFrom: params.dateFrom || '',
        dateTo: params.dateTo || '',
        isAffiliate: params.isAffiliate || false,
        language: params.language || '',
        limit: params.limit || 4,
        offerIds: params.offerIds || [],
        orderAsc: params.orderAsc || false,
        page: params.page || 1,
        searchTerm: params.searchTerm || params.query || '',
        showVideos: params.showVideos || 'unlisted',
        softwareIds: params.softwareIds || [],
        sortProp: params.sortProp || '',
      },
    }, opts)
  }

  private enrichedBody(params: MKTSearchParams, kind: 'videos' | 'brands' | 'companies') {
    const filters = params.filters || {}
    const rawSort = (filters.sortProp ?? params.sortProp ?? '') as string
    let sortProp: string | null
    if (kind === 'videos') {
      const n = rawSort.toLowerCase()
      sortProp = n === 'date' || n === 'published_at' || n === 'publishedat' ? 'date'
        : n === 'relevance' || n === 'similarity_score' ? 'similarity_score' : 'total'
    } else {
      const map: Record<string, string | null> = { date: null, totalSpend: 'totalSpend', views: 'totalSpend', relevance: 'similarity_score' }
      sortProp = map[rawSort] !== undefined ? map[rawSort] : null
    }
    const base: any = {
      searchTerm: params.searchTerm || '',
      limit: params.limit || (kind === 'videos' ? 210 : kind === 'brands' ? 500 : 1000),
      page: params.page || 1,
      sortProp,
      orderAsc: filters.orderAsc ?? params.orderAsc ?? false,
      countryId: filters.countryId ?? params.countryId ?? 0,
      language: filters.language ?? params.language ?? '',
      categoryIds: filters.categoryIds ?? params.categoryIds ?? [],
      showVideos: filters.showVideos ?? params.showVideos ?? 'unlisted',
      dateFrom: filters.dateFrom ?? params.dateFrom ?? '',
      dateTo: filters.dateTo ?? params.dateTo ?? '',
    }
    if (kind === 'videos') {
      base.orientation = filters.orientation ?? params.orientation ?? 0
      base.durationRanges = filters.durationRanges ?? params.durationRanges ?? []
    } else {
      base.isAffiliate = false
      base.affiliateNetworkIds = []
      base.affiliateCountryId = base.countryId
      base.softwareIds = []
      base.offerIds = []
    }
    return base
  }

  async searchBrands(params: MKTSearchParams, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.execute({ url: 'https://apiv2.vidtao.com/search/brands/enriched', method: 'POST', headers: BROWSER_HEADERS, body: this.enrichedBody(params, 'brands') }, opts)
  }

  async searchCompanies(params: MKTSearchParams, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.execute({ url: 'https://apiv2.vidtao.com/search/companies/enhanced', method: 'POST', headers: BROWSER_HEADERS, body: this.enrichedBody(params, 'companies') }, opts)
  }

  async mktSearch(params: MKTSearchParams, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.execute({ url: 'https://apiv2.vidtao.com/search/videos/enriched', method: 'POST', headers: BROWSER_HEADERS, body: this.enrichedBody(params, 'videos') }, opts)
  }

  async getVideoDetails(videoId: string, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.execute(
      { url: `https://apiv1.vidtao.com/api/public/videos/${videoId}?full=1`, method: 'GET', headers: { ...BROWSER_HEADERS, Accept: 'application/json' } },
      { signal: opts.signal, timeoutMs: opts.timeoutMs ?? 30000 },
    )
  }

  async getBrandDetails(brandId: string, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.execute({ url: `${VIDTAO_CONFIG.VIDTAO_BASE_URL}/api/brands/${brandId}?basicInfo=undefined&encrypted`, method: 'GET' }, opts)
  }

  async getCompanyDetails(companyId: string, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.execute({ url: `https://apiv1.vidtao.com/api/companies/${companyId}`, method: 'GET' }, opts)
  }
}
