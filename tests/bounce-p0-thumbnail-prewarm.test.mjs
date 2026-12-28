import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { register } from "node:module";
import { fileURLToPath } from "node:url";

// Import the real TS modules (Node >= 22.18 type stripping). A tiny
// resolve hook maps the "@/..." alias and extensionless relative
// imports the way Next/TS bundler resolution does.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const loader = `
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const root = ${JSON.stringify(root)};
export async function resolve(spec, ctx, next) {
  let candidate = null;
  if (spec.startsWith("@/")) candidate = path.join(root, spec.slice(2));
  else if ((spec.startsWith("./") || spec.startsWith("../")) &&
           !/\\.(ts|tsx|js|mjs|json)$/.test(spec) && ctx.parentURL) {
    candidate = path.resolve(path.dirname(new URL(ctx.parentURL).pathname), spec);
  }
  if (candidate) {
    for (const ext of ["", ".ts", ".tsx", ".js", "/index.ts"]) {
      const f = candidate + ext;
      if (fs.existsSync(f) && fs.statSync(f).isFile()) {
        return { url: pathToFileURL(f).href, shortCircuit: true };
      }
    }
  }
  return next(spec, ctx);
}`;
register("data:text/javascript," + encodeURIComponent(loader));

const thumb = await import("../lib/thumbnail-url.ts");
const cacheMod = await import("../lib/cache/facebook-ads-cache.ts");
const prewarm = await import("../lib/search-prewarm.ts");

let n = 0;
const check = (name, fn) => { fn(); n++; console.log("ok", name); };
const checkAsync = async (name, fn) => { await fn(); n++; console.log("ok", name); };
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

// --- thumbnail-url -------------------------------------------------
check("optimized https url + srcset 320/480", () => {
  const src = "https://cdn.example.com/a b.jpg?x=1&y=2";
  const opt = thumb.optimizedThumbnailUrl(src, 480);
  assert.ok(opt.startsWith("/_next/image?url="));
  assert.ok(opt.includes(encodeURIComponent(src)));
  assert.ok(opt.endsWith("&w=480&q=75"));
  const srcSet = thumb.thumbnailSrcSet(src);
  assert.match(srcSet, /w=320&q=75 320w/);
  assert.match(srcSet, /w=480&q=75 480w/);
  assert.deepEqual([...thumb.THUMBNAIL_WIDTHS], [320, 480]);
});

check("fallback original for non-optimizable urls", () => {
  for (const src of [
    "http://cdn.example.com/a.jpg",
    "https://cdn.example.com/clip.mp4",
    "https://cdn.example.com/icon.svg",
    "data:image/png;base64,AAAA",
    "/_next/image?url=x&w=480&q=75",
    "not a url",
  ]) {
    assert.equal(thumb.isOptimizableThumbnailUrl(src), false, src);
    assert.equal(thumb.optimizedThumbnailUrl(src, 480), src, src);
    assert.equal(thumb.thumbnailSrcSet(src), undefined, src);
    assert.deepEqual(thumb.thumbnailAttempts(src), [{ src }], src);
  }
  assert.equal(thumb.optimizedThumbnailUrl(null), null);
  assert.deepEqual(thumb.thumbnailAttempts(null), []);
});

check("attempts: optimized first, original fallback; avatar 64", () => {
  const src = "https://thumb.example.com/poster.jpg";
  const attempts = thumb.thumbnailAttempts(src);
  assert.equal(attempts.length, 2);
  assert.ok(attempts[0].src.includes("w=480"));
  assert.match(attempts[0].srcSet, /320w/);
  assert.equal(attempts[1].src, src);
  assert.ok(thumb.optimizedThumbnailUrl(src, 64).includes("w=64"));
  assert.equal(thumb.isOptimizableThumbnailUrl("/local.jpg"), true);
});

// --- cache getStale ------------------------------------------------
await checkAsync("getStale serves within grace after TTL, null beyond", async () => {
  const cache = cacheMod.facebookAdsCache;
  await cache.set("test:stale", { v: 1 }, 20);
  assert.equal((await cache.get("test:stale"))?.data.v, 1);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(await cache.get("test:stale"), null, "get() stays fresh-only");
  const stale = await cache.getStale("test:stale", 60_000);
  assert.equal(stale?.data.v, 1, "expired entry kept for getStale");
  assert.equal(await cache.getStale("test:stale", 1), null, "beyond grace");
  assert.equal(await cache.getStale("test:missing", 60_000), null);
  assert.equal(cacheMod.FACEBOOK_ADS_CACHE_STALE_GRACE_MS, 24 * 60 * 60 * 1000);
});

check("cache key caps limit (prewarm/search parity note)", () => {
  const cache = cacheMod.facebookAdsCache;
  const a = cache.createSearchKey(new URLSearchParams("page=1&limit=30&sort_by=start_date"));
  const b = cache.createSearchKey(new URLSearchParams("page=1&limit=20&sort_by=start_date"));
  assert.equal(a, b);
});

// --- prewarm queries ----------------------------------------------
check("prewarm query set: default/VN/OTHER/presets/common text", () => {
  const queries = prewarm.buildSearchPrewarmQueries();
  const names = queries.map((q) => q.name);
  for (const expected of [
    "default", "vn", "other",
    "preset:weekly_winner", "preset:ready_to_scale", "preset:new_ads",
    "preset:weekly_winner:VN", "preset:ready_to_scale:VN", "preset:new_ads:VN",
  ]) assert.ok(names.includes(expected), expected);
  assert.equal(names.filter((name) => name.startsWith("text:")).length, 5);
  assert.equal(queries.length, 14);
  for (const q of queries) {
    assert.equal(q.params.get("page"), "1");
    assert.equal(q.params.get("limit"), "30");
  }
  const vn = queries.find((q) => q.name === "vn");
  assert.equal(vn.params.get("country"), "VN");
  const other = queries.find((q) => q.name === "other");
  assert.equal(other.params.get("country"), "OTHER");
});

check("normalize matches route: preset sorts, new_ads has no sort_order", () => {
  const byName = Object.fromEntries(
    prewarm.buildSearchPrewarmQueries().map((q) => [q.name, prewarm.normalizePrewarmParams(q.params)])
  );
  assert.equal(byName["default"].get("sort_by"), "start_date");
  assert.equal(byName["default"].get("sort_order"), "-1");
  assert.equal(byName["preset:weekly_winner"].get("sort_by"), "trending_score");
  assert.equal(byName["preset:ready_to_scale"].get("sort_by"), "scaling_score");
  assert.equal(byName["preset:new_ads"].get("sort_by"), "start_date");
  assert.equal(byName["preset:new_ads"].get("sort_order"), null);
  assert.equal(byName["preset:new_ads"].get("new_max_days"), "5");
  const text = Object.entries(byName).find(([name]) => name.startsWith("text:"))[1];
  assert.equal(text.get("sort_by"), "relevance");
  assert.equal(text.get("country"), "VN");
});

await checkAsync("runSearchPrewarm: bounded concurrency, same keys/TTL, counts", async () => {
  const realCache = cacheMod.facebookAdsCache;
  const setCalls = [];
  const fakeCache = {
    createSearchKey: (params) => realCache.createSearchKey(params),
    set: async (key, data, ttlMs) => { setCalls.push({ key, ttlMs }); },
  };
  let inFlight = 0;
  let maxInFlight = 0;
  const urls = [];
  const fetchFn = async (url, init) => {
    urls.push({ url: String(url), token: init.headers["x-fb-internal-token"] });
    inFlight++; maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((r) => setTimeout(r, 15));
    inFlight--;
    return { status: 200, json: async () => ({ success: true, data: [] }) };
  };
  const result = await prewarm.runSearchPrewarm({
    fetchFn, cache: fakeCache, baseUrl: "https://backend.example.com/",
    internalToken: "tok", concurrency: 4,
  });
  assert.deepEqual(
    { total: result.total, warmed: result.warmed, failed: result.failed },
    { total: 14, warmed: 14, failed: 0 }
  );
  assert.ok(maxInFlight <= 4 && maxInFlight > 1, `maxInFlight=${maxInFlight}`);
  assert.equal(setCalls.length, 14);
  assert.ok(urls.every((u) => u.url.startsWith("https://backend.example.com/api/ads/search?")));
  assert.ok(urls.every((u) => u.token === "tok"));
  // Keys equal the search route's keys for the normalized params, and
  // TTL splits preset (30m) vs normal (10h).
  const expected = prewarm.buildSearchPrewarmQueries().map((q) => {
    const params = prewarm.normalizePrewarmParams(q.params);
    return {
      key: realCache.createSearchKey(params),
      ttlMs: q.name.startsWith("preset:") ? 30 * 60 * 1000 : 10 * 60 * 60 * 1000,
    };
  });
  assert.deepEqual(
    [...setCalls].sort((a, b) => a.key.localeCompare(b.key)),
    [...expected].sort((a, b) => a.key.localeCompare(b.key))
  );
});

await checkAsync("runSearchPrewarm: failures counted, not cached", async () => {
  const setCalls = [];
  const fakeCache = {
    createSearchKey: (params) => cacheMod.facebookAdsCache.createSearchKey(params),
    set: async (key) => { setCalls.push(key); },
  };
  const queries = [
    { name: "ok", params: new URLSearchParams("page=1&limit=30&sort_by=start_date&sort_order=-1") },
    { name: "bad-success", params: new URLSearchParams("page=1&limit=30&country=VN&sort_by=start_date&sort_order=-1") },
    { name: "throws", params: new URLSearchParams("page=1&limit=30&country=OTHER&sort_by=start_date&sort_order=-1") },
  ];
  const fetchFn = async (url) => {
    if (String(url).includes("country=OTHER")) throw new Error("boom");
    if (String(url).includes("country=VN")) {
      return { status: 200, json: async () => ({ success: false }) };
    }
    return { status: 200, json: async () => ({ success: true, data: [] }) };
  };
  const result = await prewarm.runSearchPrewarm({
    queries, fetchFn, cache: fakeCache, baseUrl: "https://b.example.com", concurrency: 2,
  });
  assert.deepEqual(
    { total: result.total, warmed: result.warmed, failed: result.failed },
    { total: 3, warmed: 1, failed: 2 }
  );
  assert.equal(setCalls.length, 1);
});

check("prewarm auth: CRON_SECRET or INTERNAL_API_TOKEN, fail closed", () => {
  const headers = (obj) => ({ get: (name) => obj[name.toLowerCase()] ?? null });
  const env = { CRON_SECRET: "cron-s", INTERNAL_API_TOKEN: "internal-t" };
  assert.equal(prewarm.isSearchPrewarmAuthorized(headers({ authorization: "Bearer cron-s" }), env), true);
  assert.equal(prewarm.isSearchPrewarmAuthorized(headers({ authorization: "Bearer internal-t" }), env), true);
  assert.equal(prewarm.isSearchPrewarmAuthorized(headers({ "x-fb-internal-token": "internal-t" }), env), true);
  assert.equal(prewarm.isSearchPrewarmAuthorized(headers({ authorization: "Bearer wrong" }), env), false);
  assert.equal(prewarm.isSearchPrewarmAuthorized(headers({}), env), false);
  assert.equal(prewarm.isSearchPrewarmAuthorized(headers({ authorization: "Bearer cron-s" }), {}), false);
});

// --- freshness route (mocked next/server + rate limiter) ----------
await checkAsync("freshness route: MISS -> HIT -> STALE+refresh, empty fallback", async () => {
  const nextMock = "export class NextResponse{constructor(body,init){this.body=body;this.status=init?.status??200;this.headers=new Headers(init?.headers)}static json(body,init){return new NextResponse(body,init)}}export class NextRequest{}";
  const limiterMock = "export const serverRateLimiter={check:()=>({allowed:true}),applyHeaders:(r)=>r,createTooManyRequestsResponse:()=>null};";
  const mockLoader = `
export async function resolve(spec, ctx, next) {
  if (spec === "next/server") return { url: ${JSON.stringify("data:text/javascript," + encodeURIComponent(nextMock))}, shortCircuit: true };
  if (spec === "@/lib/server-rate-limiter") return { url: ${JSON.stringify("data:text/javascript," + encodeURIComponent(limiterMock))}, shortCircuit: true };
  return next(spec, ctx);
}`;
  register("data:text/javascript," + encodeURIComponent(mockLoader));
  process.env.SEARCH_API_URL = "https://backend.example.com";
  let calls = 0;
  let payload = { last_updated_at: 123, new_ads_today: 4 };
  let failBackend = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls++;
    assert.equal(String(url), "https://backend.example.com/api/freshness");
    assert.ok(init.signal, "backend fetch has timeout signal");
    if (failBackend) throw new Error("backend down");
    return { ok: true, json: async () => payload };
  };
  try {
    const route = await import("../app/api/freshness/route.ts");
    const req = { headers: new Headers() };
    const miss = await route.GET(req);
    assert.equal(miss.headers.get("x-cache"), "MISS");
    assert.deepEqual(miss.body, payload);
    assert.match(miss.headers.get("cache-control"), /s-maxage=600, stale-while-revalidate=3600/);
    const hit = await route.GET(req);
    assert.equal(hit.headers.get("x-cache"), "HIT");
    assert.equal(calls, 1, "fresh cache does not call backend");

    // Age the entry past 10m: stale served immediately, refresh in background.
    globalThis.__freshnessCache.cachedAt -= 11 * 60 * 1000;
    payload = { last_updated_at: 456, new_ads_today: 9 };
    const stale = await route.GET(req);
    assert.equal(stale.headers.get("x-cache"), "STALE");
    assert.equal(stale.body.last_updated_at, 123);
    await new Promise((r) => setTimeout(r, 30));
    const refreshed = await route.GET(req);
    assert.equal(refreshed.headers.get("x-cache"), "HIT");
    assert.equal(refreshed.body.last_updated_at, 456);
    assert.equal(calls, 2);

    // No cache + backend down: empty payload, short SWR, still 200.
    globalThis.__freshnessCache = null;
    failBackend = true;
    const empty = await route.GET(req);
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.body, { last_updated_at: null, new_ads_today: null });
    assert.match(empty.headers.get("cache-control"), /s-maxage=60/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// --- static wiring -------------------------------------------------
check("next.config optimizer avif/webp https sizes, not unoptimized", () => {
  const config = read("next.config.mjs");
  assert.doesNotMatch(config, /unoptimized:\s*true/);
  assert.match(config, /image\/avif/);
  assert.match(config, /image\/webp/);
  assert.match(config, /remotePatterns/);
  assert.match(config, /protocol:\s*'https'/);
  assert.match(config, /imageSizes:\s*\[[^\]]*320[^\]]*480/);
});

check("vercel cron search-prewarm 5 16 UTC, winning cron kept", () => {
  const vercel = JSON.parse(read("vercel.json"));
  assert.ok(vercel.crons.some(
    (c) => c.path === "/api/cron/search-prewarm" && c.schedule === "5 16 * * *"
  ));
  assert.ok(vercel.crons.some((c) => c.path === "/api/cron/winning-catalog"));
});

check("freshness: 10m in-memory stale, 2.5s timeout, SWR headers", () => {
  const route = read("app/api/freshness/route.ts");
  assert.match(route, /FRESHNESS_CACHE_TTL_MS = 10 \* 60 \* 1000/);
  assert.match(route, /FRESHNESS_BACKEND_TIMEOUT_MS = 2500/);
  assert.match(route, /AbortSignal\.timeout\(FRESHNESS_BACKEND_TIMEOUT_MS\)/);
  assert.match(route, /s-maxage=600, stale-while-revalidate=3600/);
  assert.match(route, /__freshnessInFlight/);
  assert.match(route, /"STALE"/);
});

check("media fallback + ad card priority/optimized/avatar", () => {
  const media = read("components/facebook-media-fallback.tsx");
  assert.match(media, /thumbnailAttempts/);
  assert.match(media, /srcSet=\{attempt\.srcSet\}/);
  assert.match(media, /loading=\{priority \? "eager" : "lazy"\}/);
  assert.match(media, /fetchPriority=\{priority \? "high"/);
  const card = read("components/facebook-ad-card.tsx");
  assert.match(card, /priority = false/);
  assert.match(card, /priority=\{priority\}/);
  assert.match(card, /optimizedThumbnailUrl\(pageProfile, 64\)/);
});

check("winning product image optimized candidates + original, cards priority", () => {
  const image = read("components/winning-products/product-image.tsx");
  assert.match(image, /thumbnailAttempts\(url\)/);
  assert.match(image, /srcSet=\{attempt\?\.srcSet\}/);
  assert.match(image, /priority/);
  assert.doesNotMatch(image, /images\.unoptimized/);
  for (const rel of [
    "components/winning-products/product-card.tsx",
    "components/winning-products/china-product-card.tsx",
  ]) {
    const card = read(rel);
    assert.match(card, /priority\?: boolean/, rel);
    assert.match(card, /priority=\{priority\}/, rel);
  }
});

check("cron route auth + counts-only response", () => {
  const route = read("app/api/cron/search-prewarm/route.ts");
  assert.match(route, /isSearchPrewarmAuthorized/);
  assert.match(route, /warmed: result\.warmed/);
  assert.doesNotMatch(route, /data:/);
  const lib = read("lib/search-prewarm.ts");
  assert.match(lib, /CRON_SECRET/);
  assert.match(lib, /INTERNAL_API_TOKEN/);
  assert.match(lib, /resolveSearchCacheTtlMs/);
  assert.match(lib, /createSearchKey/);
});

console.log(`${n}/${n} bounce-p0 thumbnail/prewarm tests pass`);
// facebookAdsCache constructor keeps an hourly cleanup interval alive.
process.exit(0);
