import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('no Render dependency in YT hooks', () => {
  for (const p of ['hooks/use-cache-polling.ts', 'hooks/use-vidtao-search.ts']) {
    assert.doesNotMatch(read(p), /onrender\.com/)
    assert.match(read(p), /\/api\//)
  }
})

test('YT thumbnails use Cloudflare proxy, not /api/proxy-image', () => {
  assert.doesNotMatch(read('components/youtube-image.tsx'), /proxy-image/)
  assert.match(read('lib/image-proxy.ts'), /yt-image-proxy\.tranquangducdung\.workers\.dev/)
  assert.match(read('lib/image-proxy.ts'), /NEXT_PUBLIC_IMAGE_PROXY_URL/)
})

test('mkt route returns pending fast and uses after()', () => {
  const s = read('app/api/search/mkt/route.ts')
  assert.match(s, /after\(\(\) => runMktSearchJob/)
  assert.match(s, /isStalePending/)
  assert.match(s, /isRetryableError/)
})

test('job always terminal + heartbeat + stale claim', () => {
  const s = read('lib/yt-search-job.ts')
  assert.match(s, /updateCacheEntry\(\s*cacheId, 'error'/)
  assert.match(s, /setInterval/)
  assert.match(s, /claimStalePending/)
})

test('account rotation env 1-10, no hardcoded accounts', () => {
  const s = read('lib/vidtao/config.ts')
  assert.match(s, /VIDTAO_ACCOUNT_/)
  assert.match(s, /VIDTAO_EMAIL_/)
  assert.match(read('lib/vidtao/api-service.ts'), /429/)
})

test('rotation tries all accounts, auth-fail cooled down and skipped', () => {
  const s = read('lib/vidtao/api-service.ts')
  assert.doesNotMatch(s, /Math\.min\(3,/)
  assert.match(s, /for \(const account of candidates\)/)
  assert.match(s, /cooling down 30m, trying next account/)
  assert.match(s, /failed on all \$\{candidates\.length\} configured account/)
  assert.doesNotMatch(s, /failures\.push\(`\$\{account\.email\}/)
  assert.match(read('lib/vidtao/config.ts'), /loadVidTaoAccountsFromEnv/)
  assert.match(read('lib/vidtao/auth-diagnostics.mjs'), /\.trim\(\)/)
})

test('refresh-token env accounts load without email/password', async () => {
  const { loadVidTaoAccountsFromEnv } = await import('../lib/vidtao/auth-diagnostics.mjs')
  const accounts = loadVidTaoAccountsFromEnv({
    VIDTAO_ACCOUNT_1_REFRESH_TOKEN: '  "rt-one"  ',
    VIDTAO_ACCOUNT_2_EMAIL: 'a@example.com',
    VIDTAO_ACCOUNT_2_PASSWORD: 'pw',
    VIDTAO_ACCOUNT_3_REFRESH_TOKEN: 'rt-three',
    VIDTAO_ACCOUNT_3_EMAIL: 'c@example.com',
    VIDTAO_ACCOUNT_3_PASSWORD: 'pw3',
  })
  assert.equal(accounts.length, 3)
  assert.equal(accounts[0].hasEnvRefreshToken, true)
  assert.equal(accounts[0].refreshToken, 'rt-one')
  assert.equal(accounts[0].email, undefined)
  assert.equal(accounts[0].envSource, 'VIDTAO_ACCOUNT_1_REFRESH_TOKEN')
  assert.equal(accounts[1].hasEnvRefreshToken, false)
  assert.equal(accounts[2].hasEnvRefreshToken, true)
})

test('auth exchanges env refresh token via securetoken, password only without it', () => {
  const s = read('lib/vidtao/auth.ts')
  assert.match(s, /securetoken\.googleapis\.com\/v1\/token/)
  // Firebase docs require form-urlencoded, not JSON, for securetoken.
  assert.match(s, /'Content-Type': 'application\/x-www-form-urlencoded'/)
  assert.match(s, /new URLSearchParams\(\{\s*grant_type: 'refresh_token',\s*refresh_token: account\.refreshToken/)
  assert.doesNotMatch(s, /grant_type: 'refresh_token',\s*refresh_token: account\.refreshToken\s*\}\)\)\s*\}/)
  assert.match(s, /if \(account\.hasEnvRefreshToken && account\.refreshToken\) \{\s*return this\.exchangeRefreshToken/)
  assert.equal((s.match(/if \(account\.hasEnvRefreshToken\) return null/g) || []).length, 3)
  assert.match(read('docs/VIDTAO_REFRESH_TOKEN.md'), /VIDTAO_ACCOUNT_1_REFRESH_TOKEN/)
  assert.match(read('docs/VIDTAO_REFRESH_TOKEN.md'), /firebaseLocalStorageDb/)
})

test('refresh token normalization + safe shape diagnostics', async () => {
  const { normalizeVidTaoRefreshToken, describeVidTaoRefreshToken, formatVidTaoAuthFailure } =
    await import('../lib/vidtao/auth-diagnostics.mjs')
  assert.equal(normalizeVidTaoRefreshToken('  "AMf-abc"  '), 'AMf-abc')
  assert.equal(normalizeVidTaoRefreshToken('"refreshToken": "AMf-xyz",'), 'AMf-xyz')
  assert.equal(normalizeVidTaoRefreshToken('Bearer AMf-a b\nc'), 'AMf-abc')
  const shape = describeVidTaoRefreshToken('AMf-' + 'a'.repeat(180))
  assert.match(shape, /^len=184,prefix=AMf-class,shape=firebase-refresh-like,chars=url-safe$/)
  assert.doesNotMatch(shape, /aaaa/)
  assert.match(describeVidTaoRefreshToken('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature'),
    /prefix=eyJ-class,shape=jwt-access-token-like/)
  const failure = formatVidTaoAuthFailure({
    id: 'account1', envSourceKind: 'refresh-token',
    envSource: 'VIDTAO_ACCOUNT_1_REFRESH_TOKEN', hasEnvRefreshToken: true,
    refreshTokenShape: shape, lastAuthError: 'refresh:INVALID_REFRESH_TOKEN (HTTP 400)',
  })
  assert.match(failure, /token-shape=len=184,prefix=AMf-class/)
  assert.doesNotMatch(failure, /aaaa/)
})

test('thumbnail derive from yt id / alternate fields, masked id stays empty', async () => {
  const { resolveVideoThumbnail } = await import('../lib/youtube-thumbnail.mjs')
  assert.equal(resolveVideoThumbnail({ ytVideoId: 'dQw4w9WgXcQ' }), 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg')
  assert.equal(resolveVideoThumbnail({ thumbnail: '/placeholder.svg', url: 'https://youtube.com/watch?v=dQw4w9WgXcQ' }), 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg')
  assert.equal(resolveVideoThumbnail({ thumbnails: [{ url: 'https://i.ytimg.com/vi/abc123XYZ_-/hqdefault.jpg' }] }), 'https://i.ytimg.com/vi/abc123XYZ_-/hqdefault.jpg')
  assert.equal(resolveVideoThumbnail({ imageUrl: 'https://example.com/a.jpg' }), 'https://example.com/a.jpg')
  assert.equal(resolveVideoThumbnail({ ytVideoId: 'v_abcdefghijklmnopqrstuv' }), '')
  assert.match(read('components/video-card.tsx'), /resolveVideoThumbnail/)
  assert.match(read('lib/yt-search-job.ts'), /resolveVideoThumbnail\(video\)/)
})
