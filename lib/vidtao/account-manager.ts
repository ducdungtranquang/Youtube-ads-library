// VidTao Account Manager — least-recently-used rotation, hourly window reset.
import { VidTaoAccount } from './types'
import { VIDTAO_CONFIG } from './config'

export class VidTaoAccountManager {
  private accounts: VidTaoAccount[]
  constructor(accounts: VidTaoAccount[]) { this.accounts = accounts }

  getAvailableAccount(excludeIds: Set<string> = new Set()): VidTaoAccount | null {
    const now = Date.now()
    const available = this.accounts.filter((account) => {
      if (excludeIds.has(account.id) || !account.email || !account.password) return false
      if (account.isBlocked && account.blockUntil && now >= account.blockUntil) {
        account.isBlocked = false
        account.blockUntil = undefined
        account.requestCount = 0
        account.requestWindowStart = now
      }
      if (!account.requestWindowStart || now - account.requestWindowStart >= 60 * 60 * 1000) {
        account.requestWindowStart = now
        account.requestCount = 0
      }
      return !account.isBlocked && account.requestCount < VIDTAO_CONFIG.REQUEST_LIMIT
    })
    available.sort((a, b) => a.lastUsed - b.lastUsed)
    return available[0] || null
  }

  resetRequestCounts(): void { this.accounts.forEach((a) => { a.requestCount = 0 }) }

  getAccountsStatus() {
    return this.accounts.map((account) => ({
      id: account.id,
      // Do not expose full email/proxy credentials in status endpoints.
      email: account.email ? account.email.replace(/^(.).*(@.*)$/, '$1***$2') : '',
      hasProxy: !!account.proxyUrl,
      hasToken: !!account.token,
      hasRefreshToken: !!account.refreshToken,
      tokenExpiry: account.tokenExpiry,
      isTokenExpired: !account.token || !account.tokenExpiry || Date.now() + 5 * 60 * 1000 >= account.tokenExpiry,
      lastUsed: account.lastUsed,
      requestCount: account.requestCount,
      isBlocked: account.isBlocked,
      blockUntil: account.blockUntil,
    }))
  }

  getAccounts(): VidTaoAccount[] { return this.accounts }
}
