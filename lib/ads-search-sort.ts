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
 * - Untouched + không từ khóa -> giữ hành vi cũ: có preset thì không gửi
 *   sort_by để backend dùng sort tự nhiên của preset (route sẽ chuẩn hóa
 *   tiếp), không preset thì `start_date` (Mới xuất bản nhất).
 * - Explicit `relevance` mà không có từ khóa vẫn gửi `relevance` (user chủ
 *   động chọn "Liên quan nhất"); untouched thì không bao giờ gửi relevance
 *   cho tìm kiếm không từ khóa.
 */

// Trần phân trang khớp route /api/search/facebook-ads: 333 trang x 30 = 9.990,
// vẫn trong max_result_window 10.000 của Elasticsearch.
export const MAX_SEARCH_PAGES = 333;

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
  /** sort_by cần gửi lên API; null = không gửi (preset tự nhiên, không từ khóa). */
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

  if (input.preset) {
    return { sortBy: null, sortOrder };
  }

  return { sortBy: "start_date", sortOrder };
}

/**
 * Chuẩn hóa sort_by tại route trước khi tạo cache key và gọi backend, để
 * cache key luôn phân biệt relevance/start_date và request thiếu sort vẫn
 * đúng mặc định: có từ khóa -> relevance, không từ khóa -> start_date.
 * Param từ khóa thật của route là `text` (client gửi `text`); `q` chỉ được
 * tính là có từ khóa cho quyết định sort, không đổi param gửi backend.
 */
export function resolveRouteSortBy(searchParams: {
  get(name: string): string | null;
}): string {
  const explicit = normalizeSortBy(searchParams.get("sort_by"));
  if (explicit) return explicit;

  const hasText = Boolean(
    searchParams.get("text")?.trim() || searchParams.get("q")?.trim()
  );
  return hasText ? "relevance" : "start_date";
}
