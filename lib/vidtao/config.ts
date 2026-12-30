// VidTao Configuration Constants

export const VIDTAO_CONFIG = {
  TOKEN_EXPIRY_TIME: 50 * 60 * 1000, // 50 minutes (Firebase tokens expire in 1 hour)
  REQUEST_LIMIT: 100, // requests per hour
  BLOCK_TIME: 60 * 60 * 1000, // 1 hour block
  VIDTAO_BASE_URL: 'https://apiv1.vidtao.com',
  FIREBASE_AUTH_URL: 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=AIzaSyBT1Pf100i5fUrcOo9CzFZv3Yb5-xwq-Og',
  API_KEY: 'AIzaSyBT1Pf100i5fUrcOo9CzFZv3Yb5-xwq-Og'
}

export const DEFAULT_ACCOUNTS = Array.from({ length: 10 }, (_, i) => {
  const n = i + 1
  return {
    id: `account${n}`,
    email: (process.env[`VIDTAO_ACCOUNT_${n}_EMAIL`] || process.env[`VIDTAO_EMAIL_${n}`] || '').trim().replace(/^["']|["']$/g, ''),
    password: (process.env[`VIDTAO_ACCOUNT_${n}_PASSWORD`] || process.env[`VIDTAO_PASSWORD_${n}`] || '').trim().replace(/^["']|["']$/g, ''),
    proxyUrl: process.env[`VIDTAO_PROXY_${n}`] || undefined,
    lastUsed: 0,
    requestCount: 0,
    isBlocked: false,
  }
}).filter((account) => account.email && account.password)
