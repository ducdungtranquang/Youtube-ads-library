const DEFAULT_IMAGE_PROXY_URL = 'https://yt-image-proxy.tranquangducdung.workers.dev'

export function proxyImageUrl(src: string, width = 320): string {
  if (!src) return src
  const base = (process.env.NEXT_PUBLIC_IMAGE_PROXY_URL || DEFAULT_IMAGE_PROXY_URL).replace(/\/+$/, '')
  try {
    const parsed = new URL(base)
    if (parsed.protocol !== 'https:') return src
  } catch {
    return src
  }
  return `${base}/?url=${encodeURIComponent(src)}&w=${width}`
}

export function needsImageProxy(src: string): boolean {
  return Boolean(src && (src.includes('yt3.ggpht.com') || src.includes('i.ytimg.com') || src.includes('googleusercontent.com')))
}
