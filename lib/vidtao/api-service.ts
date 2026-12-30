// VidTao API Services

import { VidTaoResponse, QuickSearchParams, MKTSearchParams } from './types'
import { VIDTAO_CONFIG } from './config'
import { VidTaoAccountManager } from './account-manager'
import { VidTaoAuth } from './auth'
import { formatVidTaoAuthFailure, sanitizeAuthErrorMessage } from './auth-diagnostics'
import { VidTaoSecurityUtils } from './security-utils'

export class VidTaoAPIService {
  private accountManager: VidTaoAccountManager

  constructor(accountManager: VidTaoAccountManager) {
    this.accountManager = accountManager
  }

  /**
   * Helper function to map sort properties to VidTao format
   */
  private mapSortProp(sortProp: string): string {
    const sortMap: Record<string, string> = {
      'date': 'published_at',
      'totalSpend': 'total_spend',
      'views': 'total_spend', // VidTao doesn't have views, use spend as proxy
      'relevance': 'published_at' // Default to date for relevance
    }

    return sortMap[sortProp] || 'published_at'
  }

  /**
   * Make generic request to VidTao API
   */
  async makeRequest(endpoint: string, params: any = {}): Promise<VidTaoResponse> {
    const account = this.accountManager.getAvailableAccount()

    if (!account) {
      return {
        success: false,
        error: 'No available 3rd accounts. All accounts are blocked or rate limited.'
      }
    }

    // Ensure account has valid token
    const hasValidToken = await VidTaoAuth.ensureValidToken(account)
    if (!hasValidToken) {
      // Block this account temporarily
      account.isBlocked = true
      account.blockUntil = Date.now() + (10 * 60 * 1000) // 10 minutes
      return this.makeRequest(endpoint, params) // Try with next account
    }

    try {
      console.log(`Making request to ${endpoint} with account: ${account.id}`)

      const url = new URL(`${VIDTAO_CONFIG.VIDTAO_BASE_URL}${endpoint}`)
      Object.keys(params).forEach(key => {
        if (params[key] !== undefined && params[key] !== null) {
          url.searchParams.append(key, params[key].toString())
        }
      })

      const response = await fetch(url.toString(), {
        method: 'GET',
        ...VidTaoSecurityUtils.createSecureFetchOptions({
          'Authorization': `Bearer ${account.token}`,
          'Content-Type': 'application/json'
        })
      })

      // Update account usage
      account.lastUsed = Date.now()
      account.requestCount++

      if (response.status === 401) {
        // Token expired or invalid - try to refresh and retry
        console.warn(`Account ${account.id} received 401, attempting token refresh`)
        const newToken = await VidTaoAuth.refreshToken(account)
        if (newToken) {
          // Retry the request with new token
          return this.makeRequest(endpoint, params)
        } else {
          // Unable to refresh token, block account temporarily
          account.isBlocked = true
          account.blockUntil = Date.now() + (10 * 60 * 1000) // 10 minutes
          return this.makeRequest(endpoint, params) // Try with next account
        }
      }

      if (response.status === 429) {
        // Too many requests - block this account
        console.warn(`Account ${account.id} hit rate limit, blocking temporarily`)
        account.isBlocked = true
        account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
        return this.makeRequest(endpoint, params) // Try with next account
      }

      if (!response.ok) {
        throw new Error(`VidTao API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()

      return {
        success: true,
        data,
        account: account.id
      }

    } catch (error) {
      console.error(`Request failed with account ${account.id}:`, error)

      // If error is network-related, try next account
      if (error instanceof TypeError && error.message.includes('fetch')) {
        account.isBlocked = true
        account.blockUntil = Date.now() + (5 * 60 * 1000) // 5 minutes
        return this.makeRequest(endpoint, params)
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        account: account.id
      }
    }
  }

  /**
   * QuickSearch for video advertisements
   */
  async quickSearch(params: QuickSearchParams): Promise<VidTaoResponse> {
    const account = this.accountManager.getAvailableAccount()
    if (!account) {
      return {
        success: false,
        error: 'No available 3rd accounts'
      }
    }

    // Ensure account has valid token
    const hasValidToken = await VidTaoAuth.ensureValidToken(account)
    if (!hasValidToken) {
      // Block this account temporarily
      account.isBlocked = true
      account.blockUntil = Date.now() + (10 * 60 * 1000) // 10 minutes
      return this.quickSearch(params) // Try with next account
    }

    try {
      console.log(`Making quickSearch request with account: ${account.id}`)

      const requestBody = {
        affiliateCountryId: params.affiliateCountryId || 0,
        affiliateNetworkIds: params.affiliateNetworkIds || [],
        categoryIds: params.categoryIds || [],
        countryId: params.countryId || 0,
        dateFrom: params.dateFrom || "",
        dateTo: params.dateTo || "",
        isAffiliate: params.isAffiliate || false,
        language: params.language || "",
        limit: params.limit || 4,
        offerIds: params.offerIds || [],
        orderAsc: params.orderAsc || false,
        page: params.page || 1,
        searchTerm: params.searchTerm || "",
        showVideos: params.showVideos || "unlisted",
        softwareIds: params.softwareIds || [],
        sortProp: params.sortProp || ""
      }

      const response = await fetch(`${VIDTAO_CONFIG.VIDTAO_BASE_URL}/api/public/videos/quickSearch`, {
        method: 'POST',
        ...VidTaoSecurityUtils.createSecureFetchOptions({
          'Authorization': `Bearer ${account.token}`,
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify(requestBody)
      })

      // Update account usage
      account.lastUsed = Date.now()
      account.requestCount++

      if (response.status === 401) {
        console.warn(`Account ${account.id} received 401, attempting token refresh`)
        const newToken = await VidTaoAuth.refreshToken(account)
        if (newToken) {
          return this.quickSearch(params)
        } else {
          account.isBlocked = true
          account.blockUntil = Date.now() + (10 * 60 * 1000)
          return this.quickSearch(params)
        }
      }

      if (response.status === 429) {
        console.warn(`Account ${account.id} hit rate limit, blocking temporarily`)
        account.isBlocked = true
        account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
        return this.quickSearch(params)
      }

      if (!response.ok) {
        throw new Error(`QuickSearch API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()

      return {
        success: true,
        data,
        account: account.id
      }

    } catch (error) {
      console.error(`QuickSearch failed with account ${account.id}:`, error)

      if (error instanceof TypeError && error.message.includes('fetch')) {
        account.isBlocked = true
        account.blockUntil = Date.now() + (5 * 60 * 1000)
        return this.quickSearch(params)
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        account: account.id
      }
    }
  }

  /**
   * Search Brands using VidTao Enhanced Brands API
   */
  async searchBrands(params: MKTSearchParams): Promise<VidTaoResponse> {
    const account = this.accountManager.getAvailableAccount()
    if (!account) {
      return {
        success: false,
        error: 'No available 3rd accounts'
      }
    }

    // Ensure account has valid token
    const hasValidToken = await VidTaoAuth.ensureValidToken(account)
    if (!hasValidToken) {
      // Block this account temporarily
      account.isBlocked = true
      account.blockUntil = Date.now() + (10 * 60 * 1000) // 10 minutes
      return this.searchBrands(params) // Try with next account
    }

    try {
      console.log(`Making Brands search request with account: ${account.id}`)

      // Map sort properties to VidTao brands API format
      const mapBrandsSortProp = (sortProp: string): string | null => {
        const sortMap: Record<string, string | null> = {
          'date': null, // Use auto-detection for date
          'totalSpend': 'totalSpend',
          'views': 'totalSpend', // Use totalSpend as proxy for views
          'relevance': 'similarity_score' // Use similarity_score for relevance
        }
        return sortMap[sortProp] !== undefined ? sortMap[sortProp] : null
      }

      // Prepare request body for VidTao API (using quickSearch format for brands)
      const requestBody = {
        searchTerm: params.searchTerm.length > 1 ? params.searchTerm : params.searchTerm + "a",
        limit: params.limit || 300,
        page: params.page || 1,
        sortProp: mapBrandsSortProp(params.sortProp || 'date'),
        orderAsc: params.orderAsc || false,
        countryId: params.countryId || 0,
        isAffiliate: false,
        affiliateNetworkIds: [],
        affiliateCountryId: params.countryId || 0,
        categoryIds: params.categoryIds || [],
        softwareIds: [],
        offerIds: [],
        language: params.language || '',
        showVideos: 'unlisted',
        dateFrom: params.dateFrom || '',
        dateTo: params.dateTo || '',
        similarityThreshold: 0.4,
      }

      const response = await fetch('https://apiv2.vidtao.com/search/brands/enhanced', {
        method: 'POST',
        ...VidTaoSecurityUtils.createSecureFetchOptions({
          'Authorization': `Bearer ${account.token}`,
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify(requestBody)
      })

      // Update account usage
      account.lastUsed = Date.now()
      account.requestCount++

      if (response.status === 401) {
        console.warn(`Account ${account.id} received 401, attempting token refresh`)
        const newToken = await VidTaoAuth.refreshToken(account)
        if (newToken) {
          return this.searchBrands(params)
        } else {
          account.isBlocked = true
          account.blockUntil = Date.now() + (10 * 60 * 1000)
          return this.searchBrands(params)
        }
      }

      if (response.status === 429) {
        console.warn(`Account ${account.id} hit rate limit, blocking temporarily`)
        account.isBlocked = true
        account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
        return this.searchBrands(params)
      }

      if (!response.ok) {
        const errorText = await response.text()
        console.error(`Brands Search API error: ${response.status} ${response.statusText}`, errorText)
        throw new Error(`Brands Search API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()

      return {
        success: true,
        data,
        account: account.id
      }

    } catch (error) {
      console.error(`Brands Search failed with account ${account.id}:`, error)

      // If error is network-related, try next account
      if (error instanceof TypeError && error.message.includes('fetch')) {
        account.isBlocked = true
        account.blockUntil = Date.now() + (5 * 60 * 1000) // 5 minutes
        return this.searchBrands(params)
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        account: account.id
      }
    }
  }

  /**
   * Search Companies using VidTao Enhanced Companies API
   */
  async searchCompanies(params: MKTSearchParams): Promise<VidTaoResponse> {
    const account = this.accountManager.getAvailableAccount()
    if (!account) {
      return {
        success: false,
        error: 'No available 3rd accounts'
      }
    }

    // Ensure account has valid token
    const hasValidToken = await VidTaoAuth.ensureValidToken(account)
    if (!hasValidToken) {
      // Block this account temporarily
      account.isBlocked = true
      account.blockUntil = Date.now() + (10 * 60 * 1000) // 10 minutes
      return this.searchCompanies(params) // Try with next account
    }

    try {
      console.log(`Making Companies search request with account: ${account.id}`)

      // Map sort properties to VidTao companies API format
      const mapCompaniesSortProp = (sortProp: string): string | null => {
        const sortMap: Record<string, string | null> = {
          'date': null, // Use auto-detection for date
          'totalSpend': 'totalSpend',
          'views': 'totalSpend', // Use totalSpend as proxy for views
          'relevance': 'similarity_score' // Use similarity_score for relevance
        }
        return sortMap[sortProp] !== undefined ? sortMap[sortProp] : null
      }

      // Prepare request body for VidTao API (using quickSearch format for companies)
      const requestBody = {
        searchTerm: params.searchTerm,
        limit: params.limit || 1000,
        page: params.page || 1,
        sortProp: mapCompaniesSortProp(params.sortProp || 'date'),
        orderAsc: params.orderAsc || false,
        countryId: params.countryId || 0,
        isAffiliate: false,
        affiliateNetworkIds: [],
        affiliateCountryId: params.countryId || 0,
        categoryIds: params.categoryIds || [],
        softwareIds: [],
        offerIds: [],
        language: params.language || '',
        showVideos: 'unlisted',
        dateFrom: params.dateFrom || '',
        dateTo: params.dateTo || ''
      }

      const response = await fetch('https://apiv2.vidtao.com/search/companies/enhanced', {
        method: 'POST',
        ...VidTaoSecurityUtils.createSecureFetchOptions({
          'Authorization': `Bearer ${account.token}`,
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify(requestBody)
      })

      // Update account usage
      account.lastUsed = Date.now()
      account.requestCount++

      if (response.status === 401) {
        console.warn(`Account ${account.id} received 401, attempting token refresh`)
        const newToken = await VidTaoAuth.refreshToken(account)
        if (newToken) {
          return this.searchCompanies(params)
        } else {
          account.isBlocked = true
          account.blockUntil = Date.now() + (10 * 60 * 1000)
          return this.searchCompanies(params)
        }
      }

      if (response.status === 429) {
        console.warn(`Account ${account.id} hit rate limit, blocking temporarily`)
        account.isBlocked = true
        account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
        return this.searchCompanies(params)
      }

      if (!response.ok) {
        const errorText = await response.text()
        console.error(`Companies Search API error: ${response.status} ${response.statusText}`, errorText)
        throw new Error(`Companies Search API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()

      return {
        success: true,
        data,
        account: account.id
      }

    } catch (error) {
      console.error(`Companies Search failed with account ${account.id}:`, error)

      // If error is network-related, try next account
      if (error instanceof TypeError && error.message.includes('fetch')) {
        account.isBlocked = true
        account.blockUntil = Date.now() + (5 * 60 * 1000) // 5 minutes
        return this.searchCompanies(params)
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        account: account.id
      }
    }
  }

  /**
   * MKT Search using VidTao Enhanced Search API.
   * Direct from Vercel server runtime; rotates accounts on auth/429/network.
   * Sticky proxy per account is not applied: Node fetch on Vercel has no
   * supported per-request proxy dispatcher without an extra agent dependency,
   * so VIDTAO_PROXY_<n> is reserved/documented, not silently faked.
   */
  async mktSearch(params: MKTSearchParams, signal?: AbortSignal): Promise<VidTaoResponse> {
    // Try EVERY configured account once. Auth-fail/429 accounts are cooled
    // down and skipped; terminal error only when all accounts fail.
    // Available accounts first, cooled-down accounts last (still tried if
    // they are the only ones left, so a stale in-memory block cannot brick
    // search on a warm serverless instance).
    const now = Date.now()
    const all = [...this.accountManager.getAccounts()]
    const isCooling = (a: any) => a.isBlocked && a.blockUntil && now < a.blockUntil
    const candidates = [
      ...all.filter(a => !isCooling(a)).sort((a, b) => a.lastUsed - b.lastUsed),
      ...all.filter(a => isCooling(a)).sort((a, b) => (a.blockUntil || 0) - (b.blockUntil || 0)),
    ]
    const failures: string[] = []
    let lastError = 'No available VidTao accounts'
    for (const account of candidates) {
      if (signal?.aborted) return { success: false, error: 'VidTao search timed out' }
      const hasValidToken = await VidTaoAuth.ensureValidToken(account, signal)
      if (!hasValidToken) {
        account.isBlocked = true
        account.blockUntil = Date.now() + 30 * 60 * 1000
        failures.push(formatVidTaoAuthFailure(account))
        console.warn(`[VidTao] ${account.id} [${account.envSource || 'env-source-unknown'}] auth failed: ${account.lastAuthError || 'unknown'}, cooling down 30m, trying next account (${failures.length}/${candidates.length})`)
        continue
      }
      try {
        let normalizedSortProp = params.sortProp || "total"
        if (normalizedSortProp === "totalSpend" || normalizedSortProp === "views") normalizedSortProp = "total"
        const requestBody: Record<string, any> = {
          searchTerm: params.searchTerm || "",
          limit: params.limit || 210,
          sortProp: normalizedSortProp,
          orderAsc: params.orderAsc ?? false,
          orientation: (params as any).orientation ?? 0,
          durationRanges: (params as any).durationRanges || [],
          dateFrom: params.dateFrom || "",
          dateTo: params.dateTo || ""
        }
        if (params.countryId) requestBody.countryId = params.countryId
        if (params.language) requestBody.language = params.language
        if (params.categoryIds?.length) requestBody.categoryIds = params.categoryIds
        if (params.showVideos) requestBody.showVideos = params.showVideos
        if (params.page && params.page > 1) requestBody.page = params.page
        const timeoutMs = Number(process.env.VIDTAO_FETCH_TIMEOUT_MS || 90000)
        const response = await fetch('https://apiv2.vidtao.com/search/videos/enriched', {
          method: 'POST',
          ...VidTaoSecurityUtils.createSecureFetchOptions({
            'Authorization': `Bearer ${account.token}`,
            'Content-Type': 'application/json',
            'Referer': 'https://www.vidtao.com/',
            'X-VidTao-Client': '3'
          }, signal, timeoutMs),
          body: JSON.stringify(requestBody)
        })
        account.lastUsed = Date.now()
        account.requestCount++
        if (response.status === 401 || response.status === 403) {
          account.token = undefined
          account.isBlocked = true
          account.blockUntil = Date.now() + 10 * 60 * 1000
          failures.push(formatVidTaoAuthFailure(account, 'vidtao-auth', `HTTP ${response.status}`))
          console.warn(`[VidTao] ${account.id} auth rejected ${response.status}, trying next account`)
          continue
        }
        if (response.status === 429) {
          account.isBlocked = true
          account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
          failures.push(formatVidTaoAuthFailure(account, 'rate-limited', 'HTTP 429'))
          console.warn(`[VidTao] ${account.id} rate limited, trying next account`)
          continue
        }
        if (!response.ok) throw new Error(`MKT Search API error: ${response.status} ${response.statusText}`)
        const data = await response.json()
        return { success: true, data, account: account.id }
      } catch (error) {
        const name = error instanceof Error ? error.name : ''
        if (signal?.aborted || name === 'AbortError') return { success: false, error: 'VidTao search timed out', account: account.id }
        lastError = sanitizeAuthErrorMessage(error, [account.email, account.password])
        failures.push(formatVidTaoAuthFailure(account, 'request', lastError.slice(0, 80)))
        account.isBlocked = true
        account.blockUntil = Date.now() + 5 * 60 * 1000
      }
    }
    if (failures.length) {
      const envWarnings = candidates.filter(a => a.envWarning).map(a => a.envWarning).join(' ')
      return { success: false, error: `VidTao failed on all ${candidates.length} configured account(s): ${failures.join(', ')}. MISSING_RECAPTCHA_TOKEN means Firebase blocks password login from Vercel - set VIDTAO_ACCOUNT_<n>_REFRESH_TOKEN per account instead (see docs/VIDTAO_REFRESH_TOKEN.md). refresh:TOKEN_EXPIRED/INVALID_REFRESH_TOKEN means that refresh token must be re-captured from a fresh vidtao.com login. INVALID_LOGIN_CREDENTIALS means the email/password pair was rejected.${envWarnings ? ` Env warnings: ${envWarnings}` : ''}` }
    }
    return { success: false, error: lastError }
  }

  /**
   * Get Video Details using VidTao Video API
   */
  async getVideoDetails(videoId: string): Promise<VidTaoResponse> {
    const account = this.accountManager.getAvailableAccount()
    if (!account) {
      return {
        success: false,
        error: 'No available 3rd accounts'
      }
    }

    // Ensure account has valid token
    const hasValidToken = await VidTaoAuth.ensureValidToken(account)
    if (!hasValidToken) {
      // Block this account temporarily
      account.isBlocked = true
      account.blockUntil = Date.now() + (10 * 60 * 1000) // 10 minutes
      return this.getVideoDetails(videoId) // Try with next account
    }

    try {
      console.log(`Making Video Details request with account: ${account.id} for video: ${videoId}`)

      // Use token (preferred) or accessToken as fallback
      const authToken = account.token || account.accessToken
      if (!authToken) {
        throw new Error('No valid token found for account')
      }

      const response = await fetch(`https://apiv1.vidtao.com/api/public/videos/${videoId}?full=1`, {
        method: 'GET',
        ...VidTaoSecurityUtils.createSecureFetchOptions({
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Referer': 'https://www.vidtao.com/',
          'X-VidTao-Client': '3'
        }),
        signal: AbortSignal.timeout(30000) // 30 second timeout
      })

      // Update account usage
      account.lastUsed = Date.now()
      account.requestCount++
      if (account.lastRequestTime !== undefined) {
        account.lastRequestTime = Date.now()
      }

      if (response.status === 401) {
        console.warn(`Account ${account.id} received 401, attempting token refresh`)
        const newToken = await VidTaoAuth.refreshToken(account)
        if (newToken) {
          return this.getVideoDetails(videoId)
        } else {
          account.isBlocked = true
          account.blockUntil = Date.now() + (10 * 60 * 1000)
          return this.getVideoDetails(videoId)
        }
      }

      if (response.status === 403) {
        console.warn(`Account ${account.id} received 403 Forbidden - insufficient permissions`)
        account.isBlocked = true
        account.blockUntil = Date.now() + (15 * 60 * 1000) // Block for longer on 403
        return this.getVideoDetails(videoId)
      }

      if (response.status === 429) {
        console.warn(`Account ${account.id} hit rate limit, blocking temporarily`)
        account.isBlocked = true
        account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
        return this.getVideoDetails(videoId)
      }

      if (!response.ok) {
        const errorText = await response.text()
        console.error(`Video Details API error: ${response.status} ${response.statusText}`, errorText)
        throw new Error(`Video Details API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      const rawItem = (data && typeof data === 'object' && 'data' in data && data.data) ? data.data : (data || {})
      const clickUrls: string[] = Array.isArray(rawItem.clickUrls)
        ? rawItem.clickUrls.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
        : (typeof rawItem.clickUrl === 'string' && rawItem.clickUrl.trim() ? [rawItem.clickUrl.trim()] : [])
      const landingPage: string | null = clickUrls.length > 0 ? clickUrls[0] : (rawItem.landingPage || null)
      const transcript: string | null = typeof rawItem.transcript === 'string' && rawItem.transcript.trim()
        ? rawItem.transcript.trim()
        : null

      return {
        success: true,
        data,
        landingPage,
        clickUrls,
        transcript,
        account: account.id
      }

    } catch (error) {
      console.error(`Video Details failed with account ${account.id}:`, error)

      // If error is network-related, try next account
      if (error instanceof TypeError && error.message.includes('fetch')) {
        account.isBlocked = true
        account.blockUntil = Date.now() + (5 * 60 * 1000) // 5 minutes
        return this.getVideoDetails(videoId)
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        account: account.id
      }
    }
  }

  /**
   * Reveal real YouTube Video ID from masked VidTao video token
   */
  async revealVideo(token: string): Promise<VidTaoResponse> {
    const account = this.accountManager.getAvailableAccount()
    if (!account) {
      return {
        success: false,
        error: 'No available 3rd accounts'
      }
    }

    // Ensure account has valid token
    const hasValidToken = await VidTaoAuth.ensureValidToken(account)
    if (!hasValidToken) {
      // Block this account temporarily
      account.isBlocked = true
      account.blockUntil = Date.now() + (10 * 60 * 1000) // 10 minutes
      return this.revealVideo(token) // Try with next account
    }

    try {
      console.log(`Making Reveal request with account: ${account.id} for token: ${token}`)

      const authToken = account.token || account.accessToken
      if (!authToken) {
        throw new Error('No valid token found for account')
      }

      const response = await fetch(`${VIDTAO_CONFIG.VIDTAO_BASE_URL}/api/vidtao3/videos/reveal`, {
        method: 'POST',
        ...VidTaoSecurityUtils.createSecureFetchOptions({
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Referer': 'https://www.vidtao.com/',
          'X-VidTao-Client': '3'
        }),
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(20000)
      })

      // Update account usage
      account.lastUsed = Date.now()
      account.requestCount++
      if (account.lastRequestTime !== undefined) {
        account.lastRequestTime = Date.now()
      }

      if (response.status === 401) {
        console.warn(`Account ${account.id} received 401 on reveal, attempting token refresh`)
        const newToken = await VidTaoAuth.refreshToken(account)
        if (newToken) {
          return this.revealVideo(token)
        } else {
          account.isBlocked = true
          account.blockUntil = Date.now() + (10 * 60 * 1000)
          return this.revealVideo(token)
        }
      }

      if (response.status === 429) {
        console.warn(`Account ${account.id} hit rate limit on reveal, blocking temporarily`)
        account.isBlocked = true
        account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
        return this.revealVideo(token)
      }

      if (!response.ok) {
        const errorText = await response.text()
        console.error(`Reveal API error: ${response.status} ${response.statusText}`, errorText)
        throw new Error(`Reveal API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      return {
        success: true,
        data,
        account: account.id
      }
    } catch (error) {
      console.error(`Reveal failed with account ${account.id}:`, error)

      if (error instanceof TypeError && error.message.includes('fetch')) {
        account.isBlocked = true
        account.blockUntil = Date.now() + (5 * 60 * 1000)
        return this.revealVideo(token)
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        account: account.id
      }
    }
  }

  /**
   * Get Brand Details using VidTao Brand API
   */
  async getBrandDetails(brandId: string): Promise<VidTaoResponse> {
    const account = this.accountManager.getAvailableAccount()
    if (!account) {
      return {
        success: false,
        error: 'No available 3rd accounts'
      }
    }

    // Ensure account has valid token
    const hasValidToken = await VidTaoAuth.ensureValidToken(account)
    if (!hasValidToken) {
      // Block this account temporarily
      account.isBlocked = true
      account.blockUntil = Date.now() + (10 * 60 * 1000) // 10 minutes
      return this.getBrandDetails(brandId) // Try with next account
    }

    try {
      const response = await fetch(`${VIDTAO_CONFIG.VIDTAO_BASE_URL}/api/brands/${brandId}?basicInfo=undefined&encrypted`, {
        method: 'GET',
        ...VidTaoSecurityUtils.createSecureFetchOptions({
          'Authorization': `Bearer ${account.token}`,
          'Content-Type': 'application/json'
        })
      })

      // Update account usage
      account.lastUsed = Date.now()
      account.requestCount++

      if (response.status === 401) {
        console.warn(`Account ${account.id} received 401, attempting token refresh`)
        const newToken = await VidTaoAuth.refreshToken(account)
        if (newToken) {
          return this.getBrandDetails(brandId)
        } else {
          account.isBlocked = true
          account.blockUntil = Date.now() + (10 * 60 * 1000)
          return this.getBrandDetails(brandId)
        }
      }

      if (response.status === 429) {
        console.warn(`Account ${account.id} hit rate limit, blocking temporarily`)
        account.isBlocked = true
        account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
        return this.getBrandDetails(brandId)
      }

      if (!response.ok) {
        throw new Error(`Brand Details API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()

      return {
        success: true,
        data,
        account: account.id
      }

    } catch (error) {
      console.error(`Brand Details failed with account ${account.id}:`, error)

      if (error instanceof TypeError && error.message.includes('fetch')) {
        account.isBlocked = true
        account.blockUntil = Date.now() + (5 * 60 * 1000) // 5 minutes
        return this.getBrandDetails(brandId)
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        account: account.id
      }
    }
  }

  /**
   * Get Company Details using VidTao Company API
   */
  async getCompanyDetails(companyId: string): Promise<VidTaoResponse> {
    const account = this.accountManager.getAvailableAccount()
    if (!account) {
      return {
        success: false,
        error: 'No available 3rd accounts'
      }
    }

    // Ensure account has valid token
    const hasValidToken = await VidTaoAuth.ensureValidToken(account)
    if (!hasValidToken) {
      // Block this account temporarily
      account.isBlocked = true
      account.blockUntil = Date.now() + (10 * 60 * 1000) // 10 minutes
      return this.getCompanyDetails(companyId) // Try with next account
    }

    try {
      const response = await fetch(`https://apiv1.vidtao.com/api/companies/${companyId}`, {
        method: 'GET',
        ...VidTaoSecurityUtils.createSecureFetchOptions({
          'Authorization': `Bearer ${account.token}`,
          'Content-Type': 'application/json'
        })
      })

      // Update account usage
      account.lastUsed = Date.now()
      account.requestCount++

      if (response.status === 401) {
        console.warn(`Account ${account.id} received 401, attempting token refresh`)
        const newToken = await VidTaoAuth.refreshToken(account)
        if (newToken) {
          return this.getCompanyDetails(companyId)
        } else {
          account.isBlocked = true
          account.blockUntil = Date.now() + (10 * 60 * 1000)
          return this.getCompanyDetails(companyId)
        }
      }

      if (response.status === 429) {
        console.warn(`Account ${account.id} hit rate limit, blocking temporarily`)
        account.isBlocked = true
        account.blockUntil = Date.now() + VIDTAO_CONFIG.BLOCK_TIME
        return this.getCompanyDetails(companyId)
      }

      if (!response.ok) {
        throw new Error(`Company Details API error: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()

      return {
        success: true,
        data,
        account: account.id
      }

    } catch (error) {
      console.error(`Company Details failed with account ${account.id}:`, error)

      if (error instanceof TypeError && error.message.includes('fetch')) {
        account.isBlocked = true
        account.blockUntil = Date.now() + (5 * 60 * 1000) // 5 minutes
        return this.getCompanyDetails(companyId)
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        account: account.id
      }
    }
  }
}