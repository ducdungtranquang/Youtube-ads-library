export const ADS_PREVIEW_LIMIT = 18;
export const WINNING_TEASER_LIMIT = 12;

/**
 * Public preview is intentionally one fixed slice. Every caller-supplied
 * filter/page/text parameter is discarded server-side, so changing the URL
 * cannot enumerate the catalog one slice at a time.
 */
export function buildAdsPreviewParams(): URLSearchParams {
  return new URLSearchParams({
    page: "1",
    limit: String(ADS_PREVIEW_LIMIT),
    country: "VN",
    sort_by: "start_date",
    sort_order: "-1",
    hide_entertainment: "1",
  });
}

const SAFE_SCALAR_FIELDS = [
  "page_name",
  "headline",
  "title",
  "text",
  "description",
  "thumbnail_r2",
  "thumbnail_local",
  "page_profile_image_url",
  "display_format",
  "country",
  "countries",
  "industry",
  "cta",
  "scaling_level",
  "start_date",
  "last_seen",
  "first_seen",
  "duration_days",
  "duplicates_count",
  "clones_count",
  "page_ads_count",
  "domain_ads_count",
  "estimated_spend_usd",
  "estimated_spend",
  "estimated_reach",
  "score",
  "trending_score",
  "scaling_score",
  "is_active",
  "status",
] as const;

const SAFE_FILTER_SIGNAL_FIELDS = [
  "duplicates_count",
  "age_days",
  "is_weekly_winner",
  "is_ready_to_scale",
  "is_new_ad",
] as const;

function safeImages(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 3).map((item: any) => ({
    resized_image_url: item?.resized_image_url || item?.thumbnail_url || null,
    thumbnail_url: item?.thumbnail_url || item?.resized_image_url || null,
  })).filter((item) => item.resized_image_url || item.thumbnail_url);
}

function safeVideos(value: unknown) {
  if (!Array.isArray(value)) return [];
  // Poster only: no stream URLs in the public preview.
  return value.slice(0, 3).map((item: any) => ({
    thumbnail_url: item?.thumbnail_url || item?.video_preview_image_url || null,
  })).filter((item) => item.thumbnail_url);
}

export function redactAdForPreview(ad: any, index = 0) {
  const source = ad && typeof ad === "object" ? ad : {};
  const snapshot = source.snapshot && typeof source.snapshot === "object" ? source.snapshot : {};
  const out: Record<string, any> = {
    id: `preview-${index + 1}`,
    preview: true,
  };
  for (const field of SAFE_SCALAR_FIELDS) {
    if (source[field] !== undefined) out[field] = source[field];
  }
  if (typeof out.text === "string") out.text = out.text.slice(0, 600);
  if (typeof out.description === "string") out.description = out.description.slice(0, 600);
  out.images = safeImages(source.images);
  out.videos = safeVideos(source.videos);
  out.snapshot = {
    page_name: snapshot.page_name || source.page_name || null,
    title: snapshot.title || source.headline || null,
    display_format: snapshot.display_format || source.display_format || null,
    page_profile_picture_url:
      snapshot.page_profile_picture_url || source.page_profile_image_url || null,
    body: { text: String(snapshot.body?.text || source.text || "").slice(0, 600) },
    images: safeImages(snapshot.images),
    videos: safeVideos(snapshot.videos),
  };
  if (source.filter_signals && typeof source.filter_signals === "object") {
    out.filter_signals = {};
    for (const field of SAFE_FILTER_SIGNAL_FIELDS) {
      if (source.filter_signals[field] !== undefined) {
        out.filter_signals[field] = source.filter_signals[field];
      }
    }
  }
  return out;
}

export function buildAdsPreviewResponse(payload: any) {
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  const total = Number(payload?.pagination?.total);
  return {
    success: true,
    data: rows.slice(0, ADS_PREVIEW_LIMIT).map(redactAdForPreview),
    pagination: {
      total: Number.isFinite(total) ? total : rows.length,
      page: 1,
      limit: ADS_PREVIEW_LIMIT,
      pages: 1,
    },
    preview: true,
    access: { authenticated: false, preview: true, limit: ADS_PREVIEW_LIMIT },
    data_as_of: payload?.data_as_of ?? null,
    data_as_of_ms: payload?.data_as_of_ms ?? null,
    data_stale_days: payload?.data_stale_days ?? null,
    preset_anchor_applied: false,
  };
}
