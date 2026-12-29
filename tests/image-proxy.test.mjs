import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateImageUrl, hostAllowed, clampWidth, handleRequest } from '../cloudflare/image-proxy/worker.js'

test('allowlist: YouTube/Google hosts pass, others blocked', () => {
  assert.ok(validateImageUrl('https://i.ytimg.com/vi/abc/hqdefault.jpg'))
  assert.ok(validateImageUrl('https://yt3.ggpht.com/abc=s88'))
  assert.ok(validateImageUrl('https://lh3.googleusercontent.com/abc'))
  assert.equal(validateImageUrl('https://evil.example.com/x.jpg'), null)
  assert.equal(validateImageUrl('https://i.ytimg.com.evil.com/x.jpg'), null)
})

test('SSRF guard: http, credentials, odd port, IP literal, localhost blocked', () => {
  assert.equal(validateImageUrl('http://i.ytimg.com/x.jpg'), null)
  assert.equal(validateImageUrl('https://user:pass@i.ytimg.com/x.jpg'), null)
  assert.equal(validateImageUrl('https://i.ytimg.com:8443/x.jpg'), null)
  assert.equal(validateImageUrl('https://127.0.0.1/x.jpg'), null)
  assert.equal(validateImageUrl('https://localhost/x.jpg'), null)
  assert.equal(hostAllowed('169.254.169.254'), false)
})

test('extra hosts via ALLOWED_HOSTS', () => {
  assert.ok(validateImageUrl('https://cdn.example.com/x.jpg', 'cdn.example.com'))
  assert.ok(validateImageUrl('https://a.example.net/x.jpg', '*.example.net'))
  assert.equal(validateImageUrl('https://example.net/x.jpg', '*.example.net'), null)
})

test('width clamp', () => {
  assert.equal(clampWidth('320'), 320)
  assert.equal(clampWidth('99999'), 1280)
  assert.equal(clampWidth('10'), 64)
  assert.equal(clampWidth('abc'), null)
})

test('handleRequest rejects disallowed URL with 400', async () => {
  const res = await handleRequest(new Request('https://proxy.test/?url=' + encodeURIComponent('https://evil.com/x.jpg')), {}, {})
  assert.equal(res.status, 400)
})

test('handleRequest health + CORS preflight', async () => {
  const health = await handleRequest(new Request('https://proxy.test/health'), {}, {})
  assert.equal(health.status, 200)
  const opt = await handleRequest(new Request('https://proxy.test/', { method: 'OPTIONS' }), {}, {})
  assert.equal(opt.headers.get('access-control-allow-origin'), '*')
})

test('FE helper: env optional, fallback original (static)', () => {
  const src = readFileSync(new URL('../lib/image-proxy.ts', import.meta.url), 'utf8')
  assert.match(src, /NEXT_PUBLIC_IMAGE_PROXY_URL/)
  assert.match(src, /if \(!base \|\| !src \|\| !isProxyableImage\(src\)\) return src/)
  const comp = readFileSync(new URL('../components/youtube-image.tsx', import.meta.url), 'utf8')
  assert.match(comp, /proxyImageUrl/)
  assert.match(comp, /setStage\(1\)/) // proxy error -> original
})
