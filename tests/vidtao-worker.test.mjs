import test from 'node:test'
import assert from 'node:assert/strict'
import { parseAccounts, isStalePending, payloadFromCacheKey, vidTaoBody, transformResult, processEntry, VidTaoClient } from '../worker/vidtao-worker.mjs'

test('parseAccounts: rotation + sticky proxy from env, no secrets in code', () => {
  const accounts = parseAccounts({
    VIDTAO_EMAIL_1: 'a@x', VIDTAO_PASSWORD_1: 'p1', VIDTAO_PROXY_1: 'http://u:p@h1:1',
    VIDTAO_EMAIL_2: 'b@x', VIDTAO_PASSWORD_2: 'p2',
  })
  assert.equal(accounts.length, 2)
  assert.equal(accounts[0].proxyUrl, 'http://u:p@h1:1')
  assert.equal(accounts[1].proxyUrl, undefined)
})

test('isStalePending: orphaned pending detected, fresh pending kept', () => {
  const now = Date.parse('2026-12-29T10:00:00Z')
  assert.equal(isStalePending({ status: 'pending', updated_at: '2026-12-29T09:50:00Z' }, now, 150000), true)
  assert.equal(isStalePending({ status: 'pending', updated_at: '2026-12-29T09:59:30Z' }, now, 150000), false)
  assert.equal(isStalePending({ status: 'completed', updated_at: '2026-12-29T09:00:00Z' }, now, 150000), false)
})

test('payloadFromCacheKey round-trips route payload', () => {
  assert.deepEqual(payloadFromCacheKey('mkt:{"searchTerm":"áo","limit":210}'), { searchTerm: 'áo', limit: 210 })
})

test('vidTaoBody mkt/brands shapes preserved', () => {
  const mkt = vidTaoBody('mkt', { searchTerm: 'x', limit: 210, page: 1, sortProp: 'total' })
  assert.equal(mkt.sortProp, 'total'); assert.equal(mkt.showVideos, 'unlisted')
  const brands = vidTaoBody('brands', { searchTerm: 'x', filters: { sortProp: 'date' } })
  assert.equal(brands.sortProp, null); assert.equal(brands.limit, 500)
})

test('transformResult mkt pagination + thumbnail fallback', () => {
  const out = transformResult('mkt', { limit: 210, page: 1 },
    { success: true, total_available: 5, data: { hasMore: false, results: [{ ytVideoId: 'v_abc', title: 't' }] } }, 'account1')
  assert.equal(out.data.results[0].thumbnail, 'https://i.ytimg.com/vi/abc/hqdefault.jpg')
  assert.equal(out.data.pagination.totalPages, 1)
})

function fakeDb() {
  const calls = []
  return { calls,
    async claim(e) { calls.push(['claim', e.id]); return e },
    async heartbeat() {},
    async terminal(id, status, result, err) { calls.push(['terminal', id, status, err || null]); return true } }
}

test('processEntry: success writes completed', async () => {
  const db = fakeDb()
  const client = { async call() { return { data: { success: true, total_available: 0, data: { results: [] } }, account: 'account1' } } }
  const entry = { id: '1', search_type: 'mkt', status: 'pending', cache_key: 'mkt:{"searchTerm":"x"}', updated_at: new Date().toISOString() }
  assert.equal(await processEntry(entry, { db, client }), 'completed')
  assert.deepEqual(db.calls.at(-1), ['terminal', '1', 'completed', null])
})

test('processEntry: VidTao timeout writes error, never leaves pending', async () => {
  const db = fakeDb()
  const client = { async call() { const e = new Error('timed out'); e.name = 'TimeoutError'; throw e } }
  const entry = { id: '2', search_type: 'brands', status: 'pending', cache_key: 'brands:{"searchTerm":"x"}', updated_at: new Date().toISOString() }
  assert.equal(await processEntry(entry, { db, client }), 'error')
  assert.equal(db.calls.at(-1)[2], 'error')
})

test('VidTaoClient rotation: 429 account skipped, next account succeeds, bounded', async () => {
  const accounts = parseAccounts({ VIDTAO_EMAIL_1: 'a@x', VIDTAO_PASSWORD_1: 'p', VIDTAO_EMAIL_2: 'b@x', VIDTAO_PASSWORD_2: 'p' })
  accounts.forEach((a) => { a.token = 't'; a.tokenExpiry = Date.now() + 3600000 })
  let calls = 0
  const fetchImpl = async () => {
    calls++
    if (calls === 1) return { ok: false, status: 429, text: async () => 'rate' }
    return { ok: true, status: 200, json: async () => ({ success: true }), text: async () => '' }
  }
  const client = new VidTaoClient(accounts, fetchImpl)
  const out = await client.call('https://apiv2.vidtao.com/search/videos/enriched', {}, undefined)
  assert.equal(out.account, 'account2')
  assert.equal(calls, 2)
})

test('VidTaoClient abort does not rotate accounts', async () => {
  const accounts = parseAccounts({ VIDTAO_EMAIL_1: 'a@x', VIDTAO_PASSWORD_1: 'p', VIDTAO_EMAIL_2: 'b@x', VIDTAO_PASSWORD_2: 'p' })
  accounts.forEach((a) => { a.token = 't'; a.tokenExpiry = Date.now() + 3600000 })
  let calls = 0
  const fetchImpl = async () => { calls++; const e = new Error('aborted'); e.name = 'AbortError'; throw e }
  const client = new VidTaoClient(accounts, fetchImpl)
  await assert.rejects(() => client.call('https://x', {}, undefined), /aborted/)
  assert.equal(calls, 1)
})

import { createPingHandler } from '../worker/vidtao-worker.mjs'
test('ping endpoint: lightweight immediate response, drain async single-flight', async () => {
  let drains = 0
  const { handler } = createPingHandler({ accounts: 2, drain: async () => { drains++; await new Promise(r => setTimeout(r, 30)) } })
  const mkRes = () => ({ status: 0, body: '', writeHead(s) { this.status = s }, end(b) { this.body = b } })
  const r1 = mkRes(); handler({}, r1)
  const r2 = mkRes(); handler({}, r2)
  assert.equal(r1.status, 200)
  assert.equal(JSON.parse(r1.body).drainTriggered, true)
  assert.equal(JSON.parse(r2.body).drainTriggered, false)
  await new Promise(r => setTimeout(r, 60))
  assert.equal(drains, 1)
})
