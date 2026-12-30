// VidTao env-account parsing + auth error diagnostics.
//
// Pure helpers (no imports) so they can be unit-tested with plain
// `node --test` and reused from config.ts / auth.ts / api-service.ts.
// Nothing here ever returns an env *value* in a diagnostic string:
// only env var names, account ids and sanitized Firebase error codes.

/**
 * Normalize one env value: trim surrounding whitespace, then strip a
 * single pair of matching surrounding quotes ("..." or '...').
 * A lone leading/trailing quote is legitimate password content and is
 * preserved, as is a mismatched pair ("...').
 */
export function normalizeVidTaoEnvValue(value) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (trimmed.length >= 2) {
    const first = trimmed[0]
    const last = trimmed[trimmed.length - 1]
    if ((first === '"' || first === "'") && first === last) {
      return trimmed.slice(1, -1)
    }
  }
  return trimmed
}

/**
 * Normalize a refresh token copied from browser storage / Vercel env.
 * Handles surrounding quotes, a copied JSON fragment
 * (`"refreshToken": "..."`), a Bearer prefix, trailing comma/semicolon,
 * percent-encoding and accidental whitespace/newlines inside the paste.
 * Firebase refresh tokens contain no whitespace, so removing it is safe.
 */
export function normalizeVidTaoRefreshToken(value) {
  let token = normalizeVidTaoEnvValue(value)
  const jsonMatch = token.match(/"refreshToken"\s*:\s*"([^"]+)"/)
  if (jsonMatch) token = jsonMatch[1]
  token = token.replace(/^Bearer\s+/i, '').replace(/[,;]+$/, '')
  token = normalizeVidTaoEnvValue(token)
  if (/%[0-9A-Fa-f]{2}/.test(token)) {
    try { token = decodeURIComponent(token) } catch { /* keep original */ }
  }
  return token.replace(/\s+/g, '')
}

/**
 * Safe shape diagnostic for a refresh token: length + prefix *category*
 * only, never token characters. Lets us tell apart a real Firebase
 * refresh token (AMf-class, ~150-300 chars) from a copied ID/access
 * JWT (eyJ-class with dots) or a truncated paste, without leaking it.
 */
export function describeVidTaoRefreshToken(token) {
  const value = typeof token === 'string' ? token : ''
  if (!value) return 'len=0,prefix=empty,shape=empty'
  const prefix = value.startsWith('AMf-') || value.startsWith('AMf_')
    ? 'AMf-class'
    : value.startsWith('eyJ') ? 'eyJ-class' : 'other-class'
  const shape = prefix === 'eyJ-class' && value.split('.').length === 3
    ? 'jwt-access-token-like'
    : prefix === 'AMf-class' ? 'firebase-refresh-like'
    : value.length < 80 ? 'short-truncated-like' : 'opaque'
  const chars = /^[A-Za-z0-9._~-]+$/.test(value) ? 'url-safe' : 'has-other-chars'
  return `len=${value.length},prefix=${prefix},shape=${shape},chars=${chars}`
}

/**
 * Load VidTao accounts 1..max from env.
 * Preferred scheme: VIDTAO_ACCOUNT_<n>_EMAIL / VIDTAO_ACCOUNT_<n>_PASSWORD
 * Legacy fallback:  VIDTAO_EMAIL_<n>        / VIDTAO_PASSWORD_<n>
 * Refresh token:    VIDTAO_ACCOUNT_<n>_REFRESH_TOKEN (preferred auth;
 *                   Firebase signInWithPassword from Vercel now fails with
 *                   MISSING_RECAPTCHA_TOKEN, securetoken exchange does not).
 * An account is loaded when it has a refresh token OR email+password.
 * Each field falls back independently (as before), but the account now
 * records which env var names supplied email/password (envSource /
 * envSourceKind) and warns when both schemes are set with different
 * emails (or passwords): the preferred email may then be paired with a
 * password that belongs to the other scheme's account.
 */
export function loadVidTaoAccountsFromEnv(env = process.env, max = 10) {
  const accounts = []
  for (let n = 1; n <= max; n++) {
    const accountEmailName = `VIDTAO_ACCOUNT_${n}_EMAIL`
    const legacyEmailName = `VIDTAO_EMAIL_${n}`
    const accountPasswordName = `VIDTAO_ACCOUNT_${n}_PASSWORD`
    const legacyPasswordName = `VIDTAO_PASSWORD_${n}`

    const accountEmail = normalizeVidTaoEnvValue(env[accountEmailName])
    const legacyEmail = normalizeVidTaoEnvValue(env[legacyEmailName])
    const accountPassword = normalizeVidTaoEnvValue(env[accountPasswordName])
    const legacyPassword = normalizeVidTaoEnvValue(env[legacyPasswordName])

    const refreshTokenName = `VIDTAO_ACCOUNT_${n}_REFRESH_TOKEN`
    const envRefreshToken = normalizeVidTaoRefreshToken(env[refreshTokenName])

    const email = accountEmail || legacyEmail
    const password = accountPassword || legacyPassword
    if (!envRefreshToken && (!email || !password)) continue

    const emailSource = accountEmail ? accountEmailName : legacyEmailName
    const passwordSource = accountPassword ? accountPasswordName : legacyPasswordName
    const emailKind = accountEmail ? 'ACCOUNT' : 'legacy'
    const passwordKind = accountPassword ? 'ACCOUNT' : 'legacy'
    const envSourceKind = envRefreshToken
      ? 'refresh-token'
      : emailKind === passwordKind ? emailKind : 'mixed'

    const warningCodes = []
    const warnings = []
    if (accountEmail && legacyEmail && accountEmail.toLowerCase() !== legacyEmail.toLowerCase()) {
      warningCodes.push('both-email-schemes-differ')
      warnings.push(
        `account${n}: both ${accountEmailName} and ${legacyEmailName} are set with different emails; ` +
        `using ${accountEmailName} - verify the password belongs to that email (pairing mismatch risk)`,
      )
    }
    if (accountPassword && legacyPassword && accountPassword !== legacyPassword) {
      warningCodes.push('both-password-schemes-differ')
      warnings.push(
        `account${n}: both ${accountPasswordName} and ${legacyPasswordName} are set with different passwords; ` +
        `using ${accountPasswordName} - verify it pairs with the email from ${emailSource} (pairing mismatch risk)`,
      )
    }

    accounts.push({
      id: `account${n}`,
      email: email || undefined,
      password: password || undefined,
      refreshToken: envRefreshToken || undefined,
      hasEnvRefreshToken: Boolean(envRefreshToken),
      refreshTokenShape: envRefreshToken ? describeVidTaoRefreshToken(envRefreshToken) : undefined,
      proxyUrl: env[`VIDTAO_PROXY_${n}`] || undefined,
      lastUsed: 0,
      requestCount: 0,
      isBlocked: false,
      envSourceKind,
      envSource: envRefreshToken ? refreshTokenName : `${emailSource}+${passwordSource}`,
      envWarningCode: warningCodes.length ? warningCodes.join('+') : undefined,
      envWarning: warnings.length ? warnings.join('; ') : undefined,
      lastAuthError: undefined,
    })
  }
  return accounts
}

function stripSecrets(text, secrets) {
  let out = String(text || '')
  for (const secret of secrets || []) {
    if (secret && typeof secret === 'string' && secret.length >= 3) {
      out = out.split(secret).join('<redacted>')
    }
  }
  // Never surface an email address in a diagnostic, even if an upstream
  // error message echoes one back.
  out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<redacted-email>')
  return out
}

/**
 * Extract a sanitized Firebase Identity Toolkit error code, e.g.
 * { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } }
 *   -> 'INVALID_LOGIN_CREDENTIALS (HTTP 400)'
 * Falls back to a cleaned, capped message; never echoes secrets/emails.
 */
export function sanitizeFirebaseAuthError(payload, status, secrets = []) {
  const rawMessage =
    (payload && typeof payload === 'object' && payload.error && typeof payload.error === 'object' && payload.error.message) ||
    (payload && typeof payload === 'object' && typeof payload.error === 'string' && payload.error) ||
    (payload && typeof payload === 'object' && payload.message) ||
    ''
  const cleaned = stripSecrets(rawMessage, secrets)
  const codeMatch = cleaned.match(/\b[A-Z][A-Z0-9_]{3,}\b/)
  const http = status ? ` (HTTP ${status})` : ''
  if (codeMatch) return `${codeMatch[0]}${http}`
  const fallback = cleaned.replace(/[^A-Za-z0-9 _.:-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
  if (fallback) return `${fallback}${http}`
  return status ? `HTTP ${status}` : 'unknown auth error'
}

/** Sanitize a thrown network/timeout error for diagnostics. */
export function sanitizeAuthErrorMessage(error, secrets = []) {
  const name = error && typeof error === 'object' && error.name ? String(error.name) : ''
  const message = error instanceof Error ? error.message : String(error || 'unknown error')
  const cleaned = stripSecrets(message, secrets)
    .replace(/[^A-Za-z0-9 _.:/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
  if (name && cleaned && !cleaned.startsWith(name)) return `${name}: ${cleaned}`
  return cleaned || name || 'unknown error'
}

/**
 * One-line per-account failure for the terminal mktSearch error, e.g.
 * account1[ACCOUNT:VIDTAO_ACCOUNT_1_EMAIL+VIDTAO_ACCOUNT_1_PASSWORD]:auth:INVALID_LOGIN_CREDENTIALS (HTTP 400)
 * Contains ids/env names/codes only - no email or password values.
 */
export function formatVidTaoAuthFailure(account, stage = 'auth', detail) {
  const source = account.envSource
    ? `${account.envSourceKind || 'env'}:${account.envSource}`
    : 'env-source-unknown'
  const reason = detail || account.lastAuthError || 'unknown'
  const warning = account.envWarningCode ? `;env-warning=${account.envWarningCode}` : ''
  const shape = account.hasEnvRefreshToken && account.refreshTokenShape
    ? `;token-shape=${account.refreshTokenShape}` : ''
  return `${account.id}[${source}]:${stage}:${reason}${shape}${warning}`
}
