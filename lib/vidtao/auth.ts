// VidTao Authentication Manager

import { VidTaoAccount } from './types'
import { VIDTAO_CONFIG } from './config'
import { describeVidTaoRefreshToken, normalizeVidTaoRefreshToken, sanitizeAuthErrorMessage, sanitizeFirebaseAuthError } from './auth-diagnostics'

export class VidTaoAuth {
  /**
   * Login to VidTao using Firebase Authentication
   */
  static async loginToVidTao(account: VidTaoAccount, signal?: AbortSignal): Promise<string | null> {
    // Preferred: exchange the env refresh token via securetoken. Firebase
    // signInWithPassword from Vercel now fails MISSING_RECAPTCHA_TOKEN, so
    // password login is only a fallback when NO refresh token is configured.
    if (account.hasEnvRefreshToken && account.refreshToken) {
      return this.exchangeRefreshToken(account, signal)
    }
    if (!account.email || !account.password) {
      account.lastAuthError = 'NO_CREDENTIALS (set VIDTAO_ACCOUNT_<n>_REFRESH_TOKEN or EMAIL/PASSWORD)'
      return null
    }
    try {
      console.log(`Logging in to VidTao with Firebase account: ${account.id}`)
      
      const response = await fetch(VIDTAO_CONFIG.FIREBASE_AUTH_URL, {
        method: 'POST',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000),
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        body: JSON.stringify({
          clientType: "CLIENT_TYPE_WEB",
          email: account.email,
          password: account.password,
          returnSecureToken: true
        })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        // Preserve the Firebase error code (e.g. INVALID_LOGIN_CREDENTIALS,
        // USER_DISABLED, TOO_MANY_ATTEMPTS_TRY_LATER) sanitized on the
        // account so callers can surface it; never log the raw payload.
        account.lastAuthError = sanitizeFirebaseAuthError(errorData, response.status, [account.email, account.password])
        console.error(`Firebase login failed for ${account.id} [${account.envSource || 'env-source-unknown'}]: ${account.lastAuthError}`)
        return null
      }

      const data = await response.json()
      
      if (data.idToken) {
        account.token = data.idToken
        account.refreshToken = data.refreshToken
        // Firebase tokens expire in 1 hour, we refresh at 50 minutes
        account.tokenExpiry = Date.now() + VIDTAO_CONFIG.TOKEN_EXPIRY_TIME
        account.lastAuthError = undefined
        console.log(`Successfully logged in to Firebase with account: ${account.id}`)
        console.log(`Token expires at: ${new Date(account.tokenExpiry).toISOString()}`)
        return data.idToken
      }

      account.lastAuthError = `NO_ID_TOKEN (HTTP ${response.status})`
      console.error(`Firebase login failed for ${account.id} [${account.envSource || 'env-source-unknown'}]: ${account.lastAuthError}`)
      return null
    } catch (error) {
      account.lastAuthError = sanitizeAuthErrorMessage(error, [account.email, account.password])
      console.error(`Failed to login to Firebase with account ${account.id} [${account.envSource || 'env-source-unknown'}]: ${account.lastAuthError}`)
      return null
    }
  }

  /**
   * Check if token is expired or will expire soon
   */
  static isTokenExpired(account: VidTaoAccount): boolean {
    if (!account.token || !account.tokenExpiry) {
      return true
    }
    
    // Consider token expired if it expires within 5 minutes
    const bufferTime = 5 * 60 * 1000 // 5 minutes in milliseconds
    return Date.now() + bufferTime >= account.tokenExpiry
  }

  /**
   * Refresh Firebase token using refresh token
   */
  static async refreshToken(account: VidTaoAccount, signal?: AbortSignal): Promise<string | null> {
    if (!account.refreshToken) {
      console.log(`No refresh token available for account ${account.id}, performing full login`)
      return this.loginToVidTao(account, signal)
    }
    return this.exchangeRefreshToken(account, signal)
  }

  /**
   * Exchange account.refreshToken for a fresh ID token via
   * securetoken.googleapis.com. On failure: env-refresh accounts stop here
   * (diagnostics carry the Firebase code, e.g. TOKEN_EXPIRED /
   * INVALID_REFRESH_TOKEN); password-only accounts fall back to full login.
   */
  static async exchangeRefreshToken(account: VidTaoAccount, signal?: AbortSignal): Promise<string | null> {

    try {
      console.log(`Refreshing token for account: ${account.id}`)
      
      // Firebase Auth REST docs: securetoken exchange is
      // application/x-www-form-urlencoded (NOT JSON) with
      // grant_type=refresh_token&refresh_token=... and the Web API key
      // of the same Firebase project that issued the token.
      account.refreshToken = normalizeVidTaoRefreshToken(account.refreshToken)
      account.refreshTokenShape = describeVidTaoRefreshToken(account.refreshToken)
      const refreshUrl = `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(VIDTAO_CONFIG.API_KEY)}`
      const response = await fetch(refreshUrl, {
        method: 'POST',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: account.refreshToken
        })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        account.lastAuthError = `refresh:${sanitizeFirebaseAuthError(errorData, response.status, [account.email, account.password, account.refreshToken])}`
        console.error(`Token refresh failed for ${account.id} [${account.envSource || 'env-source-unknown'}]: ${account.lastAuthError}`)
        if (account.hasEnvRefreshToken) return null
        return this.loginToVidTao(account, signal)
      }

      const data = await response.json()
      
      if (data.id_token) {
        account.token = data.id_token
        if (data.refresh_token) account.refreshToken = data.refresh_token
        account.tokenExpiry = Date.now() + VIDTAO_CONFIG.TOKEN_EXPIRY_TIME
        account.lastAuthError = undefined
        console.log(`Successfully refreshed token for account: ${account.id}`)
        return data.id_token
      }

      account.lastAuthError = `refresh:NO_ID_TOKEN (HTTP ${response.status})`
      console.error(`Token refresh failed for ${account.id}: ${account.lastAuthError}`)
      if (account.hasEnvRefreshToken) return null
      return this.loginToVidTao(account, signal)
    } catch (error) {
      account.lastAuthError = `refresh:${sanitizeAuthErrorMessage(error, [account.email, account.password, account.refreshToken])}`
      console.error(`Failed to refresh token for account ${account.id}: ${account.lastAuthError}`)
      if (account.hasEnvRefreshToken) return null
      return this.loginToVidTao(account, signal)
    }
  }

  /**
   * Ensure account has valid token
   */
  static async ensureValidToken(account: VidTaoAccount, signal?: AbortSignal): Promise<boolean> {
    // Check if token is still valid
    if (!this.isTokenExpired(account)) {
      return true
    }

    // Token is expired or about to expire, try to refresh
    const token = await this.refreshToken(account, signal)
    return token !== null
  }
}