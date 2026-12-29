// Main VidTao Manager — lazy auth per account (no init gate that can
// wedge every request), caller signal/timeout propagated to fetches.
import { VidTaoResponse, QuickSearchParams, MKTSearchParams, VidTaoRequestOptions } from './types'
import { DEFAULT_ACCOUNTS } from './config'
import { VidTaoAccountManager } from './account-manager'
import { VidTaoAPIService } from './api-service'
import { VidTaoAuth } from './auth'

export class VidTaoManager {
  private accountManager: VidTaoAccountManager
  private apiService: VidTaoAPIService
  constructor() {
    this.accountManager = new VidTaoAccountManager(DEFAULT_ACCOUNTS)
    this.apiService = new VidTaoAPIService(this.accountManager)
  }

  async refreshAllTokens(): Promise<void> {
    for (const account of this.accountManager.getAccounts()) {
      if (account.isBlocked || !account.email) continue
      try { await VidTaoAuth.refreshToken(account) } catch { /* next request retries lazily */ }
    }
  }

  async makeRequest(endpoint: string, params: any = {}, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.apiService.makeRequest(endpoint, params, opts)
  }
  async quickSearch(params: QuickSearchParams, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.apiService.quickSearch(params, opts)
  }
  async mktSearch(params: MKTSearchParams, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.apiService.mktSearch(params, opts)
  }
  async searchBrands(params: MKTSearchParams, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.apiService.searchBrands(params, opts)
  }
  async searchCompanies(params: MKTSearchParams, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.apiService.searchCompanies(params, opts)
  }
  async getVideoDetails(videoId: string, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.apiService.getVideoDetails(videoId, opts)
  }
  async getBrandDetails(brandId: string, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.apiService.getBrandDetails(brandId, opts)
  }
  async getCompanyDetails(companyId: string, opts: VidTaoRequestOptions = {}): Promise<VidTaoResponse> {
    return this.apiService.getCompanyDetails(companyId, opts)
  }
  getAccountsStatus() { return this.accountManager.getAccountsStatus() }
}

export const vidTaoManager = new VidTaoManager()
