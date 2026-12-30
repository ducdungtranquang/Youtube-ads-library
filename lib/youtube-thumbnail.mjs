const REAL_YT_ID = /^[a-zA-Z0-9_-]{11}$/
export function extractYouTubeId(...values) {
  for (const v of values) {
    if (typeof v !== 'string') continue
    const s = v.trim()
    if (REAL_YT_ID.test(s) && !s.startsWith('v_')) return s
    const m = s.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|embed\/)|youtu\.be\/|i\.ytimg\.com\/vi\/)([a-zA-Z0-9_-]{11})/)
    if (m) return m[1]
  }
  return ''
}
function candidateUrl(v) {
  if (typeof v === 'string' && /^https?:\/\//.test(v.trim())) return v.trim()
  if (Array.isArray(v)) { for (const x of v) { const u = candidateUrl(x); if (u) return u } }
  if (v && typeof v === 'object') return candidateUrl(v.url || v.src || v.href || v.default || v.high || v.medium)
  return ''
}
export function resolveVideoThumbnail(video = {}) {
  const direct = candidateUrl(video.thumbnail) || candidateUrl(video.thumbnailUrl) ||
    candidateUrl(video.thumbnail_url) || candidateUrl(video.thumbnails) ||
    candidateUrl(video.image) || candidateUrl(video.imageUrl) || candidateUrl(video.image_url) ||
    candidateUrl(video.preview) || candidateUrl(video.poster) || candidateUrl(video.cover)
  if (direct && !direct.includes('placeholder')) return direct
  const id = extractYouTubeId(video.ytVideoId, video.videoId, video.youtubeId, video.yt_id,
    video.externalId, video.id, video.url, video.youtubeUrl, video.watchUrl, direct)
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ''
}
