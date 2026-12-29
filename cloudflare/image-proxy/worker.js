// Cloudflare Worker (free tier) image cache proxy.
// GET /?url=<https image>&w=320&q=75
// - HTTPS + host allowlist only (SSRF guard), no credentials, port 443 only.
// - Cache API long TTL; cf.image resize/WebP when available, fallback original.
// Extra hosts: set Worker var ALLOWED_HOSTS="cdn.example.com,*.example.net".

export const DEFAULT_ALLOWED_HOSTS = [
  'i.ytimg.com',
  'img.youtube.com',
  'yt3.ggpht.com',
  'yt3.googleusercontent.com',
  '*.googleusercontent.com',
  '*.ggpht.com',
];

export const CACHE_TTL_SECONDS = 2592000; // 30 days
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function hostAllowed(hostname, extra = '') {
  const host = String(hostname || '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local')) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) return false; // no IP literals
  const patterns = [...DEFAULT_ALLOWED_HOSTS, ...String(extra).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)];
  return patterns.some((p) => (p.startsWith('*.') ? host.endsWith(p.slice(1)) && host !== p.slice(2) : host === p));
}

export function validateImageUrl(raw, extraHosts = '') {
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== '443') return null;
  if (!hostAllowed(url.hostname, extraHosts)) return null;
  return url;
}

export function clampWidth(raw) {
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(1280, Math.max(64, n));
}

export function clampQuality(raw) {
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return 75;
  return Math.min(90, Math.max(40, n));
}

function responseHeaders(contentType, cacheState) {
  return {
    'Content-Type': contentType,
    'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}, s-maxage=${CACHE_TTL_SECONDS}, immutable`,
    'Access-Control-Allow-Origin': '*',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'X-Content-Type-Options': 'nosniff',
    'X-Image-Proxy': cacheState,
  };
}

async function fetchImage(url, width, quality, useCfImage) {
  const init = {
    headers: { Accept: 'image/webp,image/*,*/*;q=0.8', Referer: 'https://www.youtube.com/' },
    redirect: 'follow',
  };
  if (useCfImage && width) {
    init.cf = { image: { width, quality, format: 'webp', fit: 'cover' }, cacheTtl: CACHE_TTL_SECONDS, cacheEverything: true };
  }
  return fetch(url.toString(), init);
}

export async function handleRequest(request, env = {}, ctx = {}) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' } });
  }
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });

  const reqUrl = new URL(request.url);
  if (reqUrl.pathname === '/health' || reqUrl.pathname === '/ping') {
    return Response.json({ ok: true, service: 'image-proxy' });
  }

  const target = validateImageUrl(reqUrl.searchParams.get('url') || '', env.ALLOWED_HOSTS || '');
  if (!target) return new Response('Invalid or disallowed image URL', { status: 400 });

  const width = clampWidth(reqUrl.searchParams.get('w'));
  const quality = clampQuality(reqUrl.searchParams.get('q'));
  const cacheKey = new Request(`https://image-proxy.cache/${encodeURIComponent(target.toString())}?w=${width || 'orig'}&q=${quality}`);

  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  let upstream = null;
  try {
    upstream = await fetchImage(target, width, quality, true);
    const type = upstream.headers.get('content-type') || '';
    if (!upstream.ok || !type.startsWith('image/')) throw new Error(`cf image failed ${upstream.status} ${type}`);
  } catch {
    try {
      upstream = await fetchImage(target, null, quality, false); // fallback: original bytes
    } catch {
      return new Response('Upstream fetch failed', { status: 502 });
    }
  }

  const contentType = upstream.headers.get('content-type') || '';
  if (!upstream.ok || !contentType.startsWith('image/')) {
    return new Response('Upstream is not an image', { status: 502 });
  }
  const declared = Number(upstream.headers.get('content-length') || 0);
  if (declared > MAX_IMAGE_BYTES) return new Response('Image too large', { status: 413 });

  const body = await upstream.arrayBuffer();
  if (body.byteLength > MAX_IMAGE_BYTES) return new Response('Image too large', { status: 413 });

  const res = new Response(body, { headers: responseHeaders(contentType, 'MISS') });
  if (cache) {
    const put = cache.put(cacheKey, res.clone());
    if (ctx.waitUntil) ctx.waitUntil(put); else await put;
  }
  return res;
}

export default {
  fetch(request, env, ctx) {
    return handleRequest(request, env, ctx);
  },
};
