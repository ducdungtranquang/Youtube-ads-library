// VidTao Configuration Constants

import { loadVidTaoAccountsFromEnv } from './auth-diagnostics'

export const VIDTAO_CONFIG = {
  TOKEN_EXPIRY_TIME: 50 * 60 * 1000, // 50 minutes (Firebase tokens expire in 1 hour)
  REQUEST_LIMIT: 100, // requests per hour
  BLOCK_TIME: 60 * 60 * 1000, // 1 hour block
  VIDTAO_BASE_URL: 'https://apiv1.vidtao.com',
  FIREBASE_AUTH_URL: 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=AIzaSyBT1Pf100i5fUrcOo9CzFZv3Yb5-xwq-Og',
  API_KEY: 'AIzaSyBT1Pf100i5fUrcOo9CzFZv3Yb5-xwq-Og'
}

// Accounts 1-10 from env: VIDTAO_ACCOUNT_<n>_EMAIL/PASSWORD preferred,
// VIDTAO_EMAIL_<n>/VIDTAO_PASSWORD_<n> legacy fallback. Values are trimmed
// and a single matching quote pair is stripped (a lone quote is kept).
// Each account records its env var names (envSource/envSourceKind) and an
// envWarning when both naming schemes are set with different emails, so
// auth failures can be diagnosed without ever printing secret values.
export const DEFAULT_ACCOUNTS = loadVidTaoAccountsFromEnv()
