/**
 * Contract sắp xếp dùng chung cho client tìm kiếm Facebook Ads và route
 * /api/search/facebook-ads. Giữ logic thuần (không phụ thuộc React/Next)
 * để client, route và harness test dùng đúng một nguồn sự thật.
 *
 * Quy tắc:
 * - User đã chủ động chọn sort (explicit, kể cả qua URL sort_by) -> tôn trọng
 *   lựa chọn đó, gõ/xóa từ khóa không tự đổi. `score` là alias legacy của
 *   `relevance`.
 * - User chưa chọn sort (untouched) + có từ khóa -> `relevance` (backend xếp
 *   theo _score + boost). Preset vẫn được áp làm bộ lọc; chỉ thứ tự xếp hạng
 *   mặc định đổi sang liên quan nhất khi có từ khóa.
 * - Untouched + không từ khóa + preset weekly_winner -> `trending_score`,
 *   ready_to_scale -> `scaling_score` (gửi tường minh; trước đây client bỏ
 *   trống sort_by và route ép thành `start_date` nên preset xếp theo ngày
 *   bắt đầu thay vì điểm bứt phá/scaling). Preset khác (new_ads) và không
 *   preset -> `start_date` (Mới xuất bản nhất); new_ads vẫn bỏ trống ở
 *   client để route chuẩn hóa thành `start_date` như cũ.
 * - Explicit `relevance` mà không có từ khóa vẫn gửi `relevance` (user chủ
 *   động chọn "Liên quan nhất"); untouched thì không bao giờ gửi relevance
 *   cho tìm kiếm không từ khóa.
 */

// Trần phân trang khớp route /api/search/facebook-ads: 333 trang x 30 = 9.990,
// vẫn trong max_result_window 10.000 của Elasticsearch.
export const MAX_SEARCH_PAGES = 333;

/** Sort mặc định (untouched, không từ khóa) của từng preset điểm số. */
export const PRESET_DEFAULT_SORT_BY: Record<string, string> = {
  weekly_winner: "trending_score",
  ready_to_scale: "scaling_score",
};

export function presetDefaultSortBy(preset?: string | null): string | null {
  if (!preset) return null;
  return PRESET_DEFAULT_SORT_BY[preset.trim()] ?? null;
}

/** Các preset mà response phụ thuộc cohort/anchor dữ liệu (cache ngắn hơn). */
export const ANCHORED_PRESETS = ["weekly_winner", "ready_to_scale", "new_ads"] as const;

export function isAnchoredPreset(preset?: string | null): boolean {
  return Boolean(preset && (ANCHORED_PRESETS as readonly string[]).includes(preset.trim()));
}

export function clampSearchPage(page: number): number {
  if (!Number.isFinite(page) || page < 1) return 1;
  return Math.min(Math.floor(page), MAX_SEARCH_PAGES);
}

/**
 * Chuẩn hóa một giá trị sort_by thô (từ URL/state/request).
 * Trả null khi thiếu/rỗng/không hợp lệ legacy (`seen_count`) để caller coi
 * như chưa chọn sort. Giá trị lạ khác được giữ nguyên (backend quyết định),
 * đúng hành vi passthrough hiện tại.
 */
export function normalizeSortBy(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value || value === "seen_count") return null;
  if (value === "score") return "relevance";
  return value;
}

export interface ClientSortDecision {
  /** sort_by cần gửi lên API; null = không gửi (chỉ new_ads untouched). */
  sortBy: string | null;
  /** sort_order đi kèm khi sortBy khác null. */
  sortOrder: number;
}

export function resolveClientSort(input: {
  text?: string | null;
  sortBy?: string | null;
  sortOrder?: number;
  isSortExplicit?: boolean;
  preset?: string | null;
}): ClientSortDecision {
  const sortOrder = input.sortOrder === 1 ? 1 : -1;

  if (input.isSortExplicit) {
    return { sortBy: normalizeSortBy(input.sortBy) ?? "start_date", sortOrder };
  }

  if (input.text?.trim()) {
    // Mặc định liên quan nhất luôn giảm dần theo điểm; sort_order lạ trong
    // URL khi chưa chọn sort không được biến thành "kém liên quan nhất".
    return { sortBy: "relevance", sortOrder: -1 };
  }

  const presetSort = presetDefaultSortBy(input.preset);
  if (presetSort) {
    // Điểm bứt phá/scaling luôn cao trước; sort_order lạ trong URL khi
    // untouched không được biến thành "điểm thấp nhất trước".
    return { sortBy: presetSort, sortOrder: -1 };
  }

  if (input.preset) {
    // new_ads: giữ hành vi cũ, route chuẩn hóa thiếu sort thành start_date.
    return { sortBy: null, sortOrder };
  }

  return { sortBy: "start_date", sortOrder };
}

/**
 * Chuẩn hóa sort_by tại route trước khi tạo cache key và gọi backend, để
 * cache key luôn phân biệt relevance/start_date/trending_score/scaling_score
 * và request thiếu sort vẫn đúng mặc định: explicit giữ nguyên (score legacy
 * -> relevance); thiếu sort + có từ khóa -> relevance (thắng sort preset);
 * thiếu sort + không từ khóa + preset weekly_winner/ready_to_scale ->
 * trending_score/scaling_score; còn lại -> start_date.
 * Param từ khóa thật của route là `text` (client gửi `text`); `q` chỉ được
 * tính là có từ khóa cho quyết định sort, không đổi param gửi backend.
 * Preset đọc từ `filter` (client gửi) hoặc alias `preset`.
 */
export function resolveRouteSortBy(searchParams: {
  get(name: string): string | null;
}): string {
  const explicit = normalizeSortBy(searchParams.get("sort_by"));
  if (explicit) return explicit;

  const hasText = Boolean(
    searchParams.get("text")?.trim() || searchParams.get("q")?.trim()
  );
  if (hasText) return "relevance";

  const presetSort = presetDefaultSortBy(
    searchParams.get("filter") || searchParams.get("preset")
  );
  return presetSort ?? "start_date";
}

/**
 * TTL cache route search: search thường giữ 10 giờ như cũ; preset neo theo
 * cohort dữ liệu chỉ 30 phút để sau FULL/analyzer xong, response preset cũ
 * (anchor cũ) không bị giữ sai quá lâu. Route không biết anchor trước khi
 * gọi backend nên không đưa anchor vào cache key được; đánh đổi là preset
 * gọi backend thường xuyên hơn (tối đa ~20 lần so với 10 giờ cho cùng một
 * key nóng), đổi lại nhãn/badge/list preset tươi trong vòng 30 phút.
 */
export const NORMAL_SEARCH_CACHE_TTL_MS = 10 * 60 * 60 * 1000;
export const PRESET_SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;

export function resolveSearchCacheTtlMs(searchParams: {
  get(name: string): string | null;
}): number {
  const preset = searchParams.get("filter") || searchParams.get("preset");
  return isAnchoredPreset(preset)
    ? PRESET_SEARCH_CACHE_TTL_MS
    : NORMAL_SEARCH_CACHE_TTL_MS;
}

/**
 * Metadata dữ liệu stale backend trả kèm search/filter-stats:
 * `data_as_of` (ISO|null), `data_as_of_ms` (number|null),
 * `data_stale_days` (number), `preset_anchor_applied` (boolean).
 * Backend cũ chưa có các field này -> parse trả null, UI không hiện nhãn.
 */
export interface PresetDataMeta {
  dataAsOf: string;
  dataAsOfMs: number;
  dataStaleDays: number | null;
  presetAnchorApplied: true;
}

export function parsePresetDataMeta(payload: unknown): PresetDataMeta | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  // Chịu được cả khi metadata nằm trong `data` dạng object (không phải mảng ads).
  const nested =
    root.data && typeof root.data === "object" && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : null;
  const src =
    root.preset_anchor_applied !== undefined || root.data_as_of !== undefined
      ? root
      : nested;
  if (!src || src.preset_anchor_applied !== true) return null;

  const rawMs = src.data_as_of_ms;
  const rawIso = typeof src.data_as_of === "string" ? src.data_as_of.trim() : "";
  const isoMs = rawIso ? Date.parse(rawIso) : NaN;
  const dataAsOfMs =
    typeof rawMs === "number" && Number.isFinite(rawMs) && rawMs > 0
      ? rawMs
      : Number.isFinite(isoMs) && isoMs > 0
        ? isoMs
        : NaN;
  if (!Number.isFinite(dataAsOfMs)) return null;

  const rawStale = src.data_stale_days;
  return {
    dataAsOf: rawIso || new Date(dataAsOfMs).toISOString(),
    dataAsOfMs,
    dataStaleDays:
      typeof rawStale === "number" && Number.isFinite(rawStale) && rawStale >= 0
        ? rawStale
        : null,
    presetAnchorApplied: true,
  };
}

/**
 * Nhãn nhỏ khi preset đang neo theo cohort dữ liệu cũ, vd
 * "Dữ liệu tới 11/12/2026 · preset tính theo cohort dữ liệu".
 * Lấy ngày từ tiền tố YYYY-MM-DD của ISO để không lệch múi giờ; thiếu
 * metadata/không neo -> null (không hiện, không gây nhiễu khi dữ liệu tươi).
 */
export function formatPresetAnchorLabel(
  meta: PresetDataMeta | null | undefined,
  isZh = false
): string | null {
  if (!meta?.presetAnchorApplied) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(meta.dataAsOf);
  let day: string, month: string, year: string;
  if (match) {
    [, year, month, day] = match;
  } else {
    const d = new Date(meta.dataAsOfMs);
    if (Number.isNaN(d.getTime())) return null;
    day = String(d.getUTCDate()).padStart(2, "0");
    month = String(d.getUTCMonth() + 1).padStart(2, "0");
    year = String(d.getUTCFullYear());
  }
  return isZh
    ? `数据截至 ${day}/${month}/${year} · 预设按数据批次计算`
    : `Dữ liệu tới ${day}/${month}/${year} · preset tính theo cohort dữ liệu`;
}

/** Tooltip giải thích badge preset là số toàn cầu, list còn lọc thêm. */
export function presetBadgeGlobalTitle(isZh = false): string {
  return isZh
    ? "徽章数字为全球总数；列表还会按国家/行业等筛选，因此可能更少"
    : "Số trên badge là toàn cầu; danh sách còn lọc theo quốc gia/ngành nên có thể ít hơn";
}
