// Main VidTao Manager - Safe Production Version

import { VidTaoResponse, QuickSearchParams, MKTSearchParams } from './types'
import { DEFAULT_ACCOUNTS } from './config'
import { VidTaoAccountManager } from './account-manager'
import { VidTaoAPIService } from './api-service'
import { VidTaoAuth } from './auth'

export class VidTaoManager {
  private accountManager: VidTaoAccountManager
  private apiService: VidTaoAPIService

  private isInitialized = false
  private initializingPromise: Promise<void> | null = null

  constructor() {
    // Surface env pairing warnings once (env var names only, no values).
    for (const account of DEFAULT_ACCOUNTS) {
      if (account.envWarning) console.warn(`[VidTao] ${account.envWarning}`)
    }
    this.accountManager = new VidTaoAccountManager(DEFAULT_ACCOUNTS)
    this.apiService = new VidTaoAPIService(this.accountManager)
  }

  /* ============================= */
  /* SAFE INIT WITH LOCK */
  /* ============================= */

  private async ensureInitialized() {
    if (this.isInitialized) return

    if (!this.initializingPromise) {
      this.initializingPromise = this.initializeAccounts()
    }

    await this.initializingPromise
  }

  private async initializeAccounts(): Promise<void> {
    console.log('Initializing 3rd accounts...')

    const accounts = this.accountManager.getAccounts()
    let success = false

    for (const account of accounts) {
      if (!account.hasEnvRefreshToken && (!account.email || !account.password)) continue

      try {
        const id = await VidTaoAuth.loginToVidTao(account)

        if (id) {
          console.log(`✅ Account ${account.id} [${account.envSource || 'env-source-unknown'}] initialized`)
          success = true
          break // dừng khi có 1 account pass
        }
      } catch (err) {
        console.log(`❌ Login failed: ${account.id} [${account.envSource || 'env-source-unknown'}] ${account.lastAuthError || ''}`)
      }

      await this.sleep(500)
    }

    if (!success) {
      const detail = accounts.map(a => `${a.id}[${a.envSource || 'env-source-unknown'}]:${a.lastAuthError || 'unknown'}${a.envWarningCode ? `;env-warning=${a.envWarningCode}` : ''}`).join(', ')
      console.error(`❌ No account could login: ${detail}`)
      throw new Error(`VidTao initialization failed: ${detail}`)
    }

    this.isInitialized = true
    console.log('VidTao initialization completed')
  }

  /* ============================= */
  /* TOKEN REFRESH (MANUAL CALL) */
  /* ============================= */

  async refreshAllTokens(): Promise<void> {
    console.log('Refreshing VidTao tokens...')

    const accounts = this.accountManager.getAccounts()

    for (const account of accounts) {
      if (account.isBlocked) continue

      try {
        await VidTaoAuth.refreshToken(account)
      } catch {
        console.log(`Refresh failed → re-login ${account.id}`)
        await VidTaoAuth.loginToVidTao(account)
      }

      await this.sleep(1000)
    }
  }

  /* ============================= */
  /* WRAP ALL API CALLS WITH INIT */
  /* ============================= */

  async makeRequest(endpoint: string, params: any = {}): Promise<VidTaoResponse> {
    await this.ensureInitialized()
    return this.apiService.makeRequest(endpoint, params)
  }

  async quickSearch(params: QuickSearchParams): Promise<VidTaoResponse> {
    await this.ensureInitialized()
    return this.apiService.quickSearch(params)
  }

  async mktSearch(params: MKTSearchParams, signal?: AbortSignal): Promise<VidTaoResponse> {
    if (this.accountManager.getAccounts().length === 0) return { success: false, error: 'No VidTao accounts configured. Set VIDTAO_ACCOUNT_1_REFRESH_TOKEN (preferred) or VIDTAO_ACCOUNT_1_EMAIL/PASSWORD on Vercel.' }
    return this.apiService.mktSearch(params, signal)
  }

  async searchBrands(params: MKTSearchParams): Promise<VidTaoResponse> {
    await this.ensureInitialized()
    return this.apiService.searchBrands(params)
  }

  async searchCompanies(params: MKTSearchParams): Promise<VidTaoResponse> {
    await this.ensureInitialized()
    return this.apiService.searchCompanies(params)
  }

  async getVideoDetails(videoId: string): Promise<VidTaoResponse> {
    await this.ensureInitialized()
    return this.apiService.getVideoDetails(videoId)
  }

  async revealVideo(token: string): Promise<VidTaoResponse> {
    await this.ensureInitialized()
    return this.apiService.revealVideo(token)
  }

  async getBrandDetails(brandId: string): Promise<VidTaoResponse> {
    await this.ensureInitialized()
    return this.apiService.getBrandDetails(brandId)
  }

  async getCompanyDetails(companyId: string): Promise<VidTaoResponse> {
    await this.ensureInitialized()
    return this.apiService.getCompanyDetails(companyId)
  }

  getAccountsStatus() {
    return this.accountManager.getAccountsStatus()
  }

  private sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}

/* Singleton */
export const vidTaoManager = new VidTaoManager()