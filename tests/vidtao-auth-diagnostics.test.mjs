import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  normalizeVidTaoEnvValue,
  loadVidTaoAccountsFromEnv,
  sanitizeFirebaseAuthError,
  sanitizeAuthErrorMessage,
  formatVidTaoAuthFailure,
} from '../lib/vidtao/auth-diagnostics.mjs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('env value: trim + strip only a matching quote pair', () => {
  assert.equal(normalizeVidTaoEnvValue('  abc  '), 'abc')
  assert.equal(normalizeVidTaoEnvValue('"abc"'), 'abc')
  assert.equal(normalizeVidTaoEnvValue("  'abc'  "), 'abc')
  // Legitimate lone/mismatched quotes in a password are preserved.
  assert.equal(normalizeVidTaoEnvValue("'abc"), "'abc")
  assert.equal(normalizeVidTaoEnvValue("abc'"), "abc'")
  assert.equal(normalizeVidTaoEnvValue('"abc\''), '"abc\'')
  assert.equal(normalizeVidTaoEnvValue("'"), "'")
  assert.equal(normalizeVidTaoEnvValue('""'), '')
  assert.equal(normalizeVidTaoEnvValue(undefined), '')
})

test('env source: ACCOUNT preferred, legacy fallback, mixed recorded by name', () => {
  const [a1, a2, a3] = loadVidTaoAccountsFromEnv({
    VIDTAO_ACCOUNT_1_EMAIL: 'one@example.com',
    VIDTAO_ACCOUNT_1_PASSWORD: 'pw-one',
    VIDTAO_EMAIL_2: 'two@example.com',
    VIDTAO_PASSWORD_2: 'pw-two',
    VIDTAO_ACCOUNT_3_EMAIL: 'three@example.com',
    VIDTAO_PASSWORD_3: 'pw-three',
    VIDTAO_ACCOUNT_4_EMAIL: 'no-password@example.com',
  })
  assert.equal(a1.envSourceKind, 'ACCOUNT')
  assert.equal(a1.envSource, 'VIDTAO_ACCOUNT_1_EMAIL+VIDTAO_ACCOUNT_1_PASSWORD')
  assert.equal(a1.envWarning, undefined)
  assert.equal(a2.envSourceKind, 'legacy')
  assert.equal(a2.envSource, 'VIDTAO_EMAIL_2+VIDTAO_PASSWORD_2')
  assert.equal(a3.envSourceKind, 'mixed')
  assert.equal(a3.envSource, 'VIDTAO_ACCOUNT_3_EMAIL+VIDTAO_PASSWORD_3')
})

test('both schemes with different emails: warning names vars, never values', () => {
  const [a] = loadVidTaoAccountsFromEnv({
    VIDTAO_ACCOUNT_1_EMAIL: 'preferred@example.com',
    VIDTAO_EMAIL_1: 'legacy@example.com',
    VIDTAO_PASSWORD_1: 'legacy-password',
  })
  assert.equal(a.email, 'preferred@example.com')
  assert.equal(a.envWarningCode, 'both-email-schemes-differ')
  assert.match(a.envWarning, /VIDTAO_ACCOUNT_1_EMAIL and VIDTAO_EMAIL_1/)
  assert.match(a.envWarning, /pairing mismatch/)
  assert.doesNotMatch(a.envWarning, /preferred@example\.com|legacy@example\.com|legacy-password/)
  assert.doesNotMatch(a.envSource, /@/)
})

test('password with lone leading quote survives loading', () => {
  const [a] = loadVidTaoAccountsFromEnv({
    VIDTAO_ACCOUNT_1_EMAIL: 'one@example.com',
    VIDTAO_ACCOUNT_1_PASSWORD: "  'secret  ",
  })
  assert.equal(a.password, "'secret")
})

test('Firebase error code preserved and sanitized', () => {
  assert.equal(
    sanitizeFirebaseAuthError({ error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } }, 400),
    'INVALID_LOGIN_CREDENTIALS (HTTP 400)',
  )
  assert.equal(
    sanitizeFirebaseAuthError({ error: { message: 'USER_DISABLED' } }, 400),
    'USER_DISABLED (HTTP 400)',
  )
  assert.equal(
    sanitizeFirebaseAuthError({ error: { message: 'TOO_MANY_ATTEMPTS_TRY_LATER : Access to this account has been temporarily disabled' } }, 400),
    'TOO_MANY_ATTEMPTS_TRY_LATER (HTTP 400)',
  )
  const cleaned = sanitizeFirebaseAuthError(
    { error: { message: 'bad login for one@example.com with pw-one' } },
    400,
    ['one@example.com', 'pw-one'],
  )
  assert.doesNotMatch(cleaned, /one@example\.com|pw-one/)
  assert.equal(sanitizeFirebaseAuthError({}, 500), 'HTTP 500')
  assert.equal(sanitizeFirebaseAuthError(null, undefined), 'unknown auth error')
})

test('network error sanitized, secrets stripped', () => {
  const err = new Error('fetch failed for one@example.com pw-one')
  err.name = 'TypeError'
  const cleaned = sanitizeAuthErrorMessage(err, ['one@example.com', 'pw-one'])
  assert.match(cleaned, /^TypeError: fetch failed/)
  assert.doesNotMatch(cleaned, /one@example\.com|pw-one/)
})

test('terminal failure line: id + env names + Firebase code, no values', () => {
  const [a] = loadVidTaoAccountsFromEnv({
    VIDTAO_ACCOUNT_1_EMAIL: 'preferred@example.com',
    VIDTAO_EMAIL_1: 'legacy@example.com',
    VIDTAO_ACCOUNT_1_PASSWORD: 'pw-one',
  })
  a.lastAuthError = 'INVALID_LOGIN_CREDENTIALS (HTTP 400)'
  const line = formatVidTaoAuthFailure(a)
  assert.equal(
    line,
    'account1[ACCOUNT:VIDTAO_ACCOUNT_1_EMAIL+VIDTAO_ACCOUNT_1_PASSWORD]:auth:INVALID_LOGIN_CREDENTIALS (HTTP 400);env-warning=both-email-schemes-differ',
  )
  assert.doesNotMatch(line, /preferred@example\.com|legacy@example\.com|pw-one/)
})

test('static: auth preserves code, mktSearch surfaces it per account', () => {
  const auth = read('lib/vidtao/auth.ts')
  assert.match(auth, /sanitizeFirebaseAuthError\(errorData, response\.status/)
  assert.match(auth, /account\.lastAuthError = sanitizeFirebaseAuthError/)
  assert.doesNotMatch(auth, /console\.error\(`Firebase login failed: \$\{response\.status\}`, errorData\)/)
  const api = read('lib/vidtao/api-service.ts')
  assert.match(api, /failures\.push\(formatVidTaoAuthFailure\(account\)\)/)
  assert.doesNotMatch(api, /failures\.push\(`\$\{account\.id\}:auth`\)/)
  assert.match(api, /INVALID_LOGIN_CREDENTIALS means that email\/password pair was rejected/)
  assert.match(read('lib/vidtao/manager.ts'), /account\.envWarning/)
  assert.doesNotMatch(read('lib/vidtao/manager.ts'), /Account \$\{account\.email\}/)
  assert.match(read('lib/vidtao/config.ts'), /loadVidTaoAccountsFromEnv\(\)/)
  assert.doesNotMatch(read('lib/vidtao/config.ts'), /replace\(\/\^\["'\]\|\["'\]\$\/g/)
})
