// VidTao Authentication Manager — every fetch has an explicit timeout
// and honours the caller's abort signal + the account's sticky proxy.
import { VidTaoAccount, VidTaoRequestOptions } from './types'
import { VIDTAO_CONFIG } from './config'
import { fetchWithTimeout, proxyDispatcher } from './fetch-timeout'

export class VidTaoAuth {
  static async loginToVidTao(account: VidTaoAccount, opts: VidTaoRequestOptions = {}): Promise<string | null> {
    try {
      const response = await fetchWithTimeout(VIDTAO_CONFIG.FIREBASE_AUTH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        body: JSON.stringify({ clientType: 'CLIENT_TYPE_WEB', email: account.email, password: account.password, returnSecureToken: true }),
        dispatcher: await proxyDispatcher(account.proxyUrl),
      }, { signal: opts.signal, timeoutMs: opts.timeoutMs ?? VIDTAO_CONFIG.AUTH_TIMEOUT_MS })
      if (!response.ok) throw new Error(`Firebase login failed: ${response.status}`)
      const data = await response.json()
      if (!data.idToken) throw new Error('No idToken received from Firebase')
      account.token = data.idToken
      account.refreshToken = data.refreshToken
      account.tokenExpiry = Date.now() + VIDTAO_CONFIG.TOKEN_EXPIRY_TIME
      return data.idToken
    } catch (error) {
      if ((error as any)?.name === 'AbortError' || (error as any)?.name === 'TimeoutError') throw error
      console.error(`Failed to login to Firebase with account ${account.id}:`, error)
      return null
    }
  }

  static isTokenExpired(account: VidTaoAccount): boolean {
    if (!account.token || !account.tokenExpiry) return true
    return Date.now() + 5 * 60 * 1000 >= account.tokenExpiry
  }

  static async refreshToken(account: VidTaoAccount, opts: VidTaoRequestOptions = {}): Promise<string | null> {
    if (!account.refreshToken) return this.loginToVidTao(account, opts)
    try {
      const response = await fetchWithTimeout(`https://securetoken.googleapis.com/v1/token?key=${VIDTAO_CONFIG.API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: account.refreshToken }),
        dispatcher: await proxyDispatcher(account.proxyUrl),
      }, { signal: opts.signal, timeoutMs: opts.timeoutMs ?? VIDTAO_CONFIG.AUTH_TIMEOUT_MS })
      if (!response.ok) return this.loginToVidTao(account, opts)
      const data = await response.json()
      if (!data.id_token) throw new Error('No id_token received from refresh')
      account.token = data.id_token
      account.refreshToken = data.refresh_token
      account.tokenExpiry = Date.now() + VIDTAO_CONFIG.TOKEN_EXPIRY_TIME
      return data.id_token
    } catch (error) {
      if ((error as any)?.name === 'AbortError' || (error as any)?.name === 'TimeoutError') throw error
      return this.loginToVidTao(account, opts)
    }
  }

  static async ensureValidToken(account: VidTaoAccount, opts: VidTaoRequestOptions = {}): Promise<boolean> {
    if (!this.isTokenExpired(account)) return true
    return (await this.refreshToken(account, opts)) !== null
  }
}
