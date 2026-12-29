// VidTao Types and Interfaces

export interface VidTaoAccount {
  id: string
  email: string
  password: string
  /** Sticky proxy URL for this account only (env VIDTAO_PROXY_<n>). */
  proxyUrl?: string
  token?: string
  refreshToken?: string
  tokenExpiry?: number
  lastUsed: number
  requestCount: number
  requestWindowStart?: number
  isBlocked: boolean
  blockUntil?: number
  accessToken?: string
  lastRequestTime?: number
}

export interface VidTaoRequestOptions {
  signal?: AbortSignal
  timeoutMs?: number
}

export interface VidTaoResponse {
  success: boolean
  data?: any
  error?: string
  account?: string
}

export interface QuickSearchParams {
  affiliateCountryId?: number
  affiliateNetworkIds?: number[]
  categoryIds?: number[]
  countryId?: number
  dateFrom?: string
  dateTo?: string
  isAffiliate?: boolean
  language?: string
  searchTerm?: string
  page?: number
  sortBy?: string
  videoType?: string
  ytVideoId?: string
  limit?: number
  showVideos?: string
  orderAsc?: boolean
  sortProp?: string
  offerIds?: number[]
  softwareIds?: number[]
}

export interface MKTSearchParams {
  searchTerm: string
  countryId?: number
  language?: string
  categoryIds?: number[]
  dateFrom?: string
  dateTo?: string
  showVideos?: string
  sortProp?: string
  orderAsc?: boolean
  limit?: number
  page?: number
  orientation?: number
  durationRanges?: Array<{ min?: number | null; max?: number | null }>
  filters?: {
    countryId?: number
    language?: string
    categoryIds?: number[]
    dateFrom?: string
    dateTo?: string
    showVideos?: string
    sortProp?: string
    orderAsc?: boolean
    orientation?: number
    durationRanges?: Array<{ min?: number | null; max?: number | null }>
  }
}

export interface VidTaoConfig {
  TOKEN_EXPIRY_TIME: number
  REQUEST_LIMIT: number
  BLOCK_TIME: number
  FETCH_TIMEOUT_MS: number
  AUTH_TIMEOUT_MS: number
  VIDTAO_BASE_URL: string
  FIREBASE_AUTH_URL: string
  API_KEY: string
}
