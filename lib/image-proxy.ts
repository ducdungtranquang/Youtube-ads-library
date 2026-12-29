// Optional Cloudflare image cache proxy. When NEXT_PUBLIC_IMAGE_PROXY_URL is
// unset/invalid, returns the original URL so the app behaves exactly as before.
const PROXY_HOSTS = ['i.ytimg.com', 'img.youtube.com', 'yt3.ggpht.com', 'yt3.googleusercontent.com']

export function isProxyableImage(src: string): boolean {
  try {
    const url = new URL(src)
    if (url.protocol !== 'https:') return false
    return PROXY_HOSTS.includes(url.hostname) || url.hostname.endsWith('.googleusercontent.com') || url.hostname.endsWith('.ggpht.com')
  } catch {
    return false
  }
}

export function proxyImageUrl(src: string, width?: number): string {
  const base = process.env.NEXT_PUBLIC_IMAGE_PROXY_URL?.trim().replace(/\/$/, '')
  if (!base || !src || !isProxyableImage(src)) return src
  try {
    const proxy = new URL(base)
    if (proxy.protocol !== 'https:') return src
  } catch {
    return src
  }
  const w = width ? Math.min(1280, Math.max(64, Math.round(width))) : 480
  return `${base}/?url=${encodeURIComponent(src)}&w=${w}&q=75`
}
