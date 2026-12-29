// VidTao Configuration Constants
// Accounts/proxies come only from env. Account i uses sticky proxy i:
//   VIDTAO_EMAIL_1 / VIDTAO_PASSWORD_1 / VIDTAO_PROXY_1
//   VIDTAO_EMAIL_2 / VIDTAO_PASSWORD_2 / VIDTAO_PROXY_2  ... up to _10
// Proxy format: http://user:pass@host:port (never commit real values).

const apiKey = process.env.VIDTAO_FIREBASE_API_KEY || 'AIzaSyBT1Pf100i5fUrcOo9CzFZv3Yb5-xwq-Og'

export const VIDTAO_CONFIG = {
  TOKEN_EXPIRY_TIME: 50 * 60 * 1000,
  REQUEST_LIMIT: Number(process.env.VIDTAO_REQUEST_LIMIT || 100),
  BLOCK_TIME: 60 * 60 * 1000,
  FETCH_TIMEOUT_MS: Number(process.env.VIDTAO_FETCH_TIMEOUT_MS || 240000),
  AUTH_TIMEOUT_MS: Number(process.env.VIDTAO_AUTH_TIMEOUT_MS || 30000),
  VIDTAO_BASE_URL: 'https://apiv1.vidtao.com',
  FIREBASE_AUTH_URL: `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
  API_KEY: apiKey,
}

function accountsFromEnv() {
  const accounts = []
  for (let i = 1; i <= 10; i++) {
    const email = process.env[`VIDTAO_EMAIL_${i}`] || ''
    const password = process.env[`VIDTAO_PASSWORD_${i}`] || ''
    if (!email && !password) continue
    accounts.push({
      id: `account${i}`,
      email,
      password,
      proxyUrl: process.env[`VIDTAO_PROXY_${i}`] || undefined,
      lastUsed: 0,
      requestCount: 0,
      isBlocked: false,
    })
  }
  return accounts
}

export const DEFAULT_ACCOUNTS = accountsFromEnv()
