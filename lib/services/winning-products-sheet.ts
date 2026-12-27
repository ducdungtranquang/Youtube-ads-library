import { WinningProductSortOption } from "../../types/winning-product";
import { withAllCountryAdsLibraryUrl } from "../utils";
import { placeholderToNull, safeHttpUrl } from "../winning-products-policy";
import {
  filterWinningProductsWithImages,
  hasUsableWinningImage,
  winningImageCandidates,
} from "../winning-product-image";
import {
  applyWinningImageValidation,
  mergeWinningImageValidationSummaries,
  type WinningImageValidationMode,
} from "./winning-image-validation";
import {
  parseAdArchiveId,
  recoverWinningProductImages,
  type WinningImageRecoveryFields,
} from "./winning-image-recovery";
import { readMaterializedWinningCatalogWithReason } from "./winning-catalog-store";
import {
  emptyDiagnostics,
  fetchWithTimeout,
  parseCSVRows,
  recordRejected,
  sourceHash,
  validateSheetConfig,
  type MaterializedReadError,
  type WinningSyncMeta,
} from "./winning-products-sync";

export type { WinningSyncMeta } from "./winning-products-sync";

function buildStableProductId(parts: Array<string | undefined>): string {
  const raw = parts.map((p) => (p || "").trim().toLowerCase()).join("|");
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `wp_${(hash >>> 0).toString(36)}`;
}

/**
 * Service trích xuất và tối ưu hóa dữ liệu Winning Products từ Google Sheets
 * URL: https://docs.google.com/spreadsheets/d/1caTdmpu0CdJ6xVMJjDq3WtRrFDCzBp4MwvluayokQhM/edit
 */

export interface SheetWinningProduct extends WinningImageRecoveryFields {
  id: string;
  /** Internal only: parsed from Link Library / Link Ảnh/Video for image recovery. Stripped before API responses. */
  image_recovery_ad_id?: string | null;
  title: string;              // Tên Hàng
  library_url: string | null; // Link Library
  landing_url: string | null; // Link Landing
  thumbnail: string | null;   // Ảnh Sản Phẩm
  thumbnail_candidates: string[];
  price: string | null;       // Giá Sản Phẩm
  ads_running_count: number;  // Bao Nhiêu ADS Chạy
  duration_days: string;      // Tổng Số Ngày Chạy
  scan_date: string;          // Ngày quét
  market: string;             // Thị trường chạy
  market_type: "VN" | "GLOBAL";
  country_code: string | null; // e.g. 'vn', 'us', 'de' hoặc null nếu không rõ nước
  country_name: string;
  country_flag: string | null; // emoji cờ hoặc null nếu không rõ nước
  ads_spy_url: string | null; // Link Đến ADS SPY TOOL (nếu có)
  page_name: string;          // Tên PAGE
  win_reason: string | null; // Lý do WIN
  platform_raw: string;       // Dạng chạy gốc từ Sheet (vd: "Mess tin nhắn", "Landing", "Mess tin nhắn (WhatsApp)")
  platform_type: "LANDING" | "MESSENGER" | "WHATSAPP" | "OTHER";
  platform_label: string;     // "Landing Page", "Messenger", "WhatsApp", "Chưa rõ"
}

// Bảng ánh xạ quốc gia chuẩn
const COUNTRY_MAP: Record<string, { code: string; name: string; flag: string }> = {
  "việt nam": { code: "vn", name: "Việt Nam", flag: "🇻🇳" },
  "vietnam": { code: "vn", name: "Việt Nam", flag: "🇻🇳" },
  "mỹ": { code: "us", name: "Hoa Kỳ (Mỹ)", flag: "🇺🇸" },
  "hoa kỳ": { code: "us", name: "Hoa Kỳ (Mỹ)", flag: "🇺🇸" },
  "đức": { code: "de", name: "Đức", flag: "🇩🇪" },
  "nam phi": { code: "za", name: "Nam Phi", flag: "🇿🇦" },
  "campuchia": { code: "kh", name: "Campuchia", flag: "🇰🇭" },
  "thái lan": { code: "th", name: "Thái Lan", flag: "🇹🇭" },
  "thailand": { code: "th", name: "Thái Lan", flag: "🇹🇭" },
  "lào": { code: "la", name: "Lào", flag: "🇱🇦" },
  "laos": { code: "la", name: "Lào", flag: "🇱🇦" },
  "úc": { code: "au", name: "Úc (Australia)", flag: "🇦🇺" },
  "ba lan": { code: "pl", name: "Ba Lan", flag: "🇵🇱" },
  "colombia": { code: "co", name: "Colombia", flag: "🇨🇴" },
  "hà lan": { code: "nl", name: "Hà Lan", flag: "🇳🇱" },
  "nigeria": { code: "ng", name: "Nigeria", flag: "🇳🇬" },
  "philippines": { code: "ph", name: "Philippines", flag: "🇵🇭" },
  "anh": { code: "gb", name: "Vương quốc Anh (UK)", flag: "🇬🇧" },
  "qatar": { code: "qa", name: "Qatar", flag: "🇶🇦" },
  "đan mạch": { code: "dk", name: "Đan Mạch", flag: "🇩🇰" },
};

function resolveCountry(marketRaw: string): {
  code: string | null;
  name: string;
  flag: string | null;
  isVN: boolean;
} {
  const raw = (marketRaw || "").trim().toLowerCase();
  if (!raw) return { code: null, name: "Chưa rõ", flag: null, isVN: false };

  if (raw.includes("việt nam") || raw.includes("vietnam")) {
    return { code: "vn", name: "Việt Nam", flag: "🇻🇳", isVN: true };
  }

  for (const [key, val] of Object.entries(COUNTRY_MAP)) {
    if (raw.includes(key)) {
      return { code: val.code, name: val.name, flag: val.flag, isVN: false };
    }
  }

  // Các trường hợp ghi chung chung "Nước ngoài", "Nước ngoà", "Nước ngo`",...
  // User yêu cầu: product nào không rõ nước thì KHÔNG hiện icon cờ (code = null, flag = null)
  return { code: null, name: marketRaw || "Nước ngoài", flag: null, isVN: false };
}

// Chuẩn hóa và phân loại Dạng chạy / Nền tảng (Landing Page vs Messenger vs WhatsApp)
export function resolvePlatformType(
  rawPlatform: string,
  landingUrl?: string
): {
  type: "LANDING" | "MESSENGER" | "WHATSAPP" | "OTHER";
  label: string;
  raw: string;
} {
  const raw = (rawPlatform || "").trim();
  const lower = raw.toLowerCase();

  if (lower.includes("whatsapp")) {
    return { type: "WHATSAPP", label: "WhatsApp", raw };
  }
  if (
    lower.includes("mess") ||
    lower.includes("tin nhắn") ||
    lower.includes("tin nhan") ||
    lower.includes("inbox") ||
    lower.includes("chat")
  ) {
    return { type: "MESSENGER", label: "Messenger", raw };
  }
  if (
    lower.includes("landing") ||
    lower.includes("web") ||
    lower.includes("ladipage") ||
    lower.includes("chuyển đổi") ||
    lower.includes("chuyen doi")
  ) {
    return { type: "LANDING", label: "Landing Page", raw };
  }

  // Fallback dựa vào Link Landing nếu cột Dạng chạy bị bỏ trống
  const urlLower = (landingUrl || "").toLowerCase();
  if (urlLower.includes("wa.me") || urlLower.includes("whatsapp.com")) {
    return { type: "WHATSAPP", label: "WhatsApp", raw: raw || "WhatsApp" };
  }
  if (
    urlLower.includes("m.me") ||
    urlLower.includes("facebook.com/messages") ||
    urlLower === "https://www.facebook.com/" ||
    urlLower === "https://facebook.com/"
  ) {
    return { type: "MESSENGER", label: "Messenger", raw: raw || "Mess tin nhắn" };
  }
  if (urlLower.startsWith("http") && !urlLower.includes("facebook.com")) {
    return { type: "LANDING", label: "Landing Page", raw: raw || "Landing" };
  }

  return { type: "OTHER", label: raw || "Chưa rõ", raw: raw || "Chưa rõ" };
}

/**
 * Kiểm tra xem ảnh sản phẩm có hợp lệ không (có link url và không phải chuỗi rỗng/lỗi)
 */
export function isValidThumbnailUrl(url?: string): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) return false;
  if (
    trimmed.includes("không lấy được") ||
    trimmed.includes("không rõ") ||
    trimmed.includes("n/a") ||
    trimmed.includes("placeholder")
  ) {
    return false;
  }
  return true;
}

/**
 * Chuyển đổi chuỗi ngày quét (định dạng DD/MM/YYYY) sang timestamp mili-giây
 */
export function parseScanDate(dateStr?: string): number {
  if (!dateStr || typeof dateStr !== "string") return 0;
  const parts = dateStr.trim().split(/[/.-]/);
  if (parts.length >= 3) {
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const year = parseInt(parts[2], 10);
    if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
      return new Date(year, month - 1, day).getTime();
    }
  }
  const parsed = Date.parse(dateStr);
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Trích xuất giá trị số chuẩn hóa (quy đổi ra VND tương đương) từ chuỗi giá sản phẩm để so sánh
 */
export function parsePriceValue(priceStr?: string): number {
  if (!priceStr || typeof priceStr !== "string") return 0;
  const raw = priceStr.trim().toLowerCase();

  // Bỏ qua các trường hợp không có giá hợp lệ
  if (
    raw.includes("không lấy được") ||
    raw.includes("không rõ") ||
    raw.includes("liên hệ") ||
    raw.includes("n/a")
  ) {
    return 0;
  }

  // Nếu là ngoại tệ USD, CAD ($19.99, $35 CAD, ...)
  if (raw.includes("$") || raw.includes("usd") || raw.includes("cad")) {
    const match = raw.match(/[\d]+(?:[.,]\d+)?/);
    if (match) {
      const val = parseFloat(match[0].replace(",", "."));
      if (!isNaN(val)) {
        // Quy đổi ước tính 1 USD ~ 25,400 VND để so sánh tương quan cùng giá VND
        return Math.round(val * 25400);
      }
    }
  }

  // Nếu là định dạng K (ví dụ: 99K, 150k)
  const kMatch = raw.match(/(\d+(?:[.,]\d+)?)\s*k\b/);
  if (kMatch) {
    const val = parseFloat(kMatch[1].replace(",", "."));
    if (!isNaN(val)) return Math.round(val * 1000);
  }

  // Định dạng số tiền VND chuẩn (ví dụ: 365.000đ, 1.200.000, 250000)
  const cleanDigits = raw.replace(/[^\d]/g, "");
  if (cleanDigits) {
    const val = parseInt(cleanDigits, 10);
    return isNaN(val) ? 0 : val;
  }

  return 0;
}

// Hàm parse CSV chuẩn RFC 4180. Bản nội bộ giữ số dòng gốc để diagnostics/map ảnh.
export function parseCSV(text: string): string[][] {
  return parseCSVRows(text)
    .filter((row) => !row.blank)
    .map((row) => row.cells);
}

export { parseCSVRows };

// Bộ nhớ đệm in-memory một lớp. Response API là private/no-store; không chồng
// thêm Next Data Cache/CDN public cho payload có dữ liệu trả phí.
interface CacheStore {
  items: SheetWinningProduct[];
  lastFetchedAt: number;
  sourceHash: string | null;
  diagnostics: WinningSyncMeta["diagnostics"];
  refreshError: string | null;
  inflight: Promise<WinningProductsSnapshot> | null;
}

export interface WinningProductsSnapshot {
  items: SheetWinningProduct[];
  meta: WinningSyncMeta;
}

const globalForSheet = globalThis as unknown as {
  winningProductsSheetCacheV2?: CacheStore;
};

const cache: CacheStore =
  globalForSheet.winningProductsSheetCacheV2 ||
  (globalForSheet.winningProductsSheetCacheV2 = {
    items: [],
    lastFetchedAt: 0,
    sourceHash: null,
    diagnostics: emptyDiagnostics(),
    refreshError: null,
    inflight: null,
  });

const CACHE_TTL_MS = 15 * 60 * 1000;

function sheetCsvUrl(): string {
  const { id, gid } = validateSheetConfig(
    process.env.WINNING_PRODUCTS_SHEET_ID || "1caTdmpu0CdJ6xVMJjDq3WtRrFDCzBp4MwvluayokQhM",
    process.env.WINNING_PRODUCTS_SHEET_GID || "0"
  );
  return "https://docs.google.com/spreadsheets/d/" + id + "/export?format=csv&gid=" + gid;
}

function snapshotFromCache(stale: boolean): WinningProductsSnapshot {
  return {
    items: cache.items,
    meta: {
      synced_at: cache.lastFetchedAt ? new Date(cache.lastFetchedAt).toISOString() : null,
      source_hash: cache.sourceHash,
      stale,
      refresh_error: cache.refreshError,
      diagnostics: cache.diagnostics,
    },
  };
}

/**
 * Đánh dấu cache hết hạn nhưng KHÔNG xóa dữ liệu cũ. Nếu refresh lỗi,
 * stale fallback vẫn còn để phục vụ thay vì làm sập trang.
 */
export function clearWinningProductsCache(): void {
  cache.lastFetchedAt = 0;
}

async function fetchAndParseSheet(): Promise<WinningProductsSnapshot> {
  const res = await fetchWithTimeout(sheetCsvUrl(), {
    method: "GET",
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AdsSpyTool/1.0",
    },
  });

  if (!res.ok) {
    throw new Error("Google Sheets export returned status " + res.status);
  }

  const csvText = await res.text();
  const rows = parseCSVRows(csvText);
  const headerRow = rows.find((r) => r.cells.some((c) => c.includes("Tên Hàng")));
  if (!headerRow) {
    throw new Error("Không tìm thấy dòng tiêu đề 'Tên Hàng' trong Google Sheet");
  }

  const headers = headerRow.cells;
  const diagnostics = emptyDiagnostics();
  const items: SheetWinningProduct[] = [];

  for (const row of rows) {
    if (row.rowNumber <= headerRow.rowNumber) continue;
    if (row.blank) {
      diagnostics.blank_rows += 1;
      continue;
    }
    diagnostics.source_rows += 1;
    const raw: Record<string, string> = {};
    headers.forEach((h, hIdx) => {
      raw[h] = row.cells[hIdx] || "";
    });

    const title = (raw["Tên Hàng"] || "").trim();
    if (!title) {
      recordRejected(diagnostics, row.rowNumber, ["missing_title"]);
      continue;
    }

    const country = resolveCountry(raw["Thị trường chạy"] || "");
    const rawAds = raw["Bao Nhiêu ADS Chạy"] || "0";
    const adsCount = parseInt(rawAds.replace(/\D/g, "") || "0", 10);
    const rawPlatform =
      raw["Dạng chạy"] ||
      raw["Dạng Chạy"] ||
      raw["Dạng chạy (Landing / Mess)"] ||
      raw["Nền tảng"] ||
      "";
    const landingUrl = safeHttpUrl(raw["Link Landing"], { rejectFacebookRoot: true });
    const platform = resolvePlatformType(rawPlatform, landingUrl || "");
    const rawLibraryUrl = safeHttpUrl(raw["Link Library"]);
    const libraryUrl = rawLibraryUrl
      ? withAllCountryAdsLibraryUrl(rawLibraryUrl) || rawLibraryUrl
      : null;
    const pageName = (raw["Tên PAGE"] || "").trim();
    const scanDate = (raw["Ngày quét"] || "").trim();
    // "Link Ảnh/Video" is usually a Facebook Library page (rejected by the
    // image normalizer), but when a row contains a direct image/poster URL
    // it becomes a useful fallback instead of being discarded.
    const mediaUrl = safeHttpUrl(raw["Link Ảnh/Video"]);
    const thumbnailCandidates = winningImageCandidates(
      raw["Ảnh Sản Phẩm"],
      raw["Link Ảnh/Video"]
    );
    const thumbnail = thumbnailCandidates[0] || null;
    if (!thumbnail) diagnostics.missing_thumbnail_rows += 1;

    items.push({
      id: buildStableProductId([
        rawLibraryUrl || landingUrl || undefined,
        title,
        pageName,
        scanDate,
        String(row.rowNumber),
      ]),
      title,
      library_url: libraryUrl,
      landing_url: landingUrl,
      thumbnail,
      thumbnail_r2: null,
      thumbnail_candidates: thumbnailCandidates,
      image_recovery_ad_id: parseAdArchiveId(rawLibraryUrl, mediaUrl),
      price: placeholderToNull(raw["Giá Sản Phẩm"]),
      ads_running_count: adsCount,
      duration_days: (raw["Tổng Số Ngày Chạy"] || "").trim(),
      scan_date: scanDate,
      market: (raw["Thị trường chạy"] || "").trim(),
      market_type: country.isVN ? "VN" : "GLOBAL",
      country_code: country.code,
      country_name: country.name,
      country_flag: country.flag,
      ads_spy_url: safeHttpUrl(raw["Link Đến ADS SPY TOOL (nếu có)"]),
      page_name: pageName,
      win_reason: placeholderToNull(raw["Lý do WIN"]),
      platform_raw: platform.raw,
      platform_type: platform.type,
      platform_label: platform.label,
    });
  }

  diagnostics.accepted_rows = items.length;
  cache.items = items;
  cache.lastFetchedAt = Date.now();
  cache.sourceHash = sourceHash([csvText]);
  cache.diagnostics = diagnostics;
  cache.refreshError = null;
  // Populate the URL validation cache in the background. A normal request
  // never waits for the whole catalog; admin refresh waits explicitly.
  void applyWinningImageValidation(items, {
    mode: "cached",
    backgroundKey: `main:${cache.sourceHash || items.length}`,
  }).catch(() => undefined);
  return snapshotFromCache(false);
}

function refreshSingleFlight(): Promise<WinningProductsSnapshot> {
  if (cache.inflight) return cache.inflight;
  const promise = fetchAndParseSheet()
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      cache.refreshError = message;
      console.error("[WinningProductsSheet] Refresh failed:", error);
      if (cache.items.length > 0) return snapshotFromCache(true);
      throw error;
    })
    .finally(() => {
      if (cache.inflight === promise) cache.inflight = null;
    });
  cache.inflight = promise;
  return promise;
}

export async function getWinningProductsSnapshot(options?: {
  forceRefresh?: boolean;
}): Promise<WinningProductsSnapshot> {
  const expired = Date.now() - cache.lastFetchedAt > CACHE_TTL_MS;
  if (options?.forceRefresh) return refreshSingleFlight();
  if (cache.items.length > 0 && !expired) return snapshotFromCache(false);
  if (cache.items.length > 0 && expired) {
    void refreshSingleFlight().catch(() => undefined);
    return snapshotFromCache(true);
  }
  return refreshSingleFlight();
}

export async function getAllSheetWinningProducts(options?: {
  forceRefresh?: boolean;
}): Promise<SheetWinningProduct[]> {
  return (await getWinningProductsSnapshot(options)).items;
}

/**
 * Catalog visible to users: backend image recovery first, then products
 * still without a usable image are removed entirely.
 */
export async function getVisibleSheetWinningProducts(options?: {
  forceRefresh?: boolean;
  imageValidationMode?: WinningImageValidationMode;
  /** Internal sync/materialize path bypasses the published snapshot. */
  bypassMaterialized?: boolean;
}): Promise<{
  items: SheetWinningProduct[];
  meta: WinningSyncMeta;
}> {
  let materializedReadError: MaterializedReadError | null = null;
  if (!options?.forceRefresh && !options?.bypassMaterialized) {
    const read = await readMaterializedWinningCatalogWithReason<SheetWinningProduct>("main");
    materializedReadError = read.read_error;
    if (read.catalog) {
      return { items: read.catalog.items.map((item) => ({ ...item })), meta: read.catalog.meta };
    }
  }
  const snapshot = await getWinningProductsSnapshot(options);
  const mode = options?.imageValidationMode || (options?.forceRefresh ? "refresh" : "cached");
  const boundedFallback = !options?.forceRefresh && !options?.bypassMaterialized;
  // 1) Prune candidates already known dead (or validate all on admin refresh).
  // 2) Backend recovery now also covers dead candidates, because validation
  //    clears them. 3) Validate recovered candidates before filtering.
  const validated = await applyWinningImageValidation(
    snapshot.items.map((item) => ({ ...item })),
    { mode, backgroundKey: `main:${snapshot.meta.source_hash || snapshot.items.length}` }
  );
  // No materialized snapshot yet: never make a user request wait for dozens
  // of backend recovery calls. Cron/admin materialize does recovery outside
  // the request; fallback hides no-candidate rows until the first publish.
  const recovered = await recoverWinningProductImages(validated.items, boundedFallback ? { maxTargets: 8, timeoutMs: 700 } : undefined);
  const recoveredValidated = await applyWinningImageValidation(recovered.items, {
    mode: mode === "cached" ? "bounded" : mode,
    budgetMs: boundedFallback ? 700 : undefined,
    scheduleBackground: boundedFallback ? false : undefined,
    maxUrls: 128,
    validateItem: (item) => item.image_recovery_status === "recovered",
    backgroundKey: `main-recovered:${snapshot.meta.source_hash || snapshot.items.length}`,
  });
  const filtered = filterWinningProductsWithImages(recoveredValidated.items);
  return {
    items: filtered.items,
    meta: {
      ...snapshot.meta,
      image_validation: mergeWinningImageValidationSummaries(
        validated.summary,
        recoveredValidated.summary
      ),
      image_recovery: recovered.summary,
      image_filter: filtered.summary,
      materialized: boundedFallback
        ? { version: null, generated_at: null, source_hash: snapshot.meta.source_hash, stale: true, fallback: true, read_error: materializedReadError }
        : snapshot.meta.materialized,
    },
  };
}

export async function revalidateWinningProductsCache(): Promise<{
  success: boolean;
  total: number;
  meta: WinningSyncMeta;
}> {
  const visible = await getVisibleSheetWinningProducts({
    forceRefresh: true,
    imageValidationMode: "refresh",
  });
  return {
    success: !visible.meta.refresh_error,
    total: visible.items.length,
    meta: visible.meta,
  };
}

/**
 * Lọc và phân trang cho danh sách (chỉ trả về các trường cơ bản cho card để tối ưu băng thông và tốc độ)
 */
const DEDICATED_MARKET_CODES = new Set(["vn", "th", "la"]);

function isGlobalOtherMarket(item: SheetWinningProduct): boolean {
  if (item.market_type === "VN") return false;
  if (item.country_code && DEDICATED_MARKET_CODES.has(item.country_code.toLowerCase())) {
    return false;
  }
  return item.market_type === "GLOBAL";
}

export async function getWinningProductsList(params: {
  q?: string;
  market?: "ALL" | "VN" | "TH" | "LA" | "GLOBAL";
  platform?: "ALL" | "LANDING" | "MESSENGER" | "WHATSAPP";
  sort?: WinningProductSortOption;
  page?: number;
  limit?: number;
  imageValidationMode?: WinningImageValidationMode;
  exportMode?: boolean;
}): Promise<{
  items: Array<Omit<SheetWinningProduct, "win_reason" | "ads_spy_url"> & { win_reason?: string | null }>;
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
  stats: {
    total: number;
    vn_count: number;
    th_count: number;
    la_count: number;
    global_count: number;
    landing_count: number;
    messenger_count: number;
    whatsapp_count: number;
  };
  meta: WinningSyncMeta;
}> {
  const visibleSnapshot = await getVisibleSheetWinningProducts({
    imageValidationMode: params.imageValidationMode,
  });
  const snapshot = { meta: visibleSnapshot.meta };
  const allItems = visibleSnapshot.items;

  // Đếm thống kê tổng
  const totalAll = allItems.length;
  const vnCount = allItems.filter((i) => i.market_type === "VN").length;
  const thCount = allItems.filter((i) => i.country_code === "th").length;
  const laCount = allItems.filter((i) => i.country_code === "la").length;
  const globalCount = allItems.filter(isGlobalOtherMarket).length;
  const landingCount = allItems.filter((i) => i.platform_type === "LANDING").length;
  const messengerCount = allItems.filter((i) => i.platform_type === "MESSENGER").length;
  const whatsappCount = allItems.filter((i) => i.platform_type === "WHATSAPP").length;

  let filtered = allItems;

  // 1. Lọc theo Thị trường / Quốc gia
  const marketFilter = (params.market || "ALL").toUpperCase();
  if (marketFilter === "VN") {
    filtered = filtered.filter((i) => i.market_type === "VN");
  } else if (marketFilter === "TH") {
    filtered = filtered.filter((i) => i.country_code === "th");
  } else if (marketFilter === "LA") {
    filtered = filtered.filter((i) => i.country_code === "la");
  } else if (marketFilter === "GLOBAL") {
    filtered = filtered.filter(isGlobalOtherMarket);
  }

  // 2. Lọc theo Dạng chạy / Nền tảng: Landing Page vs Messenger vs WhatsApp
  const platformFilter = (params.platform || "ALL").toUpperCase();
  if (platformFilter === "LANDING") {
    filtered = filtered.filter((i) => i.platform_type === "LANDING");
  } else if (platformFilter === "MESSENGER") {
    filtered = filtered.filter((i) => i.platform_type === "MESSENGER");
  } else if (platformFilter === "WHATSAPP") {
    filtered = filtered.filter((i) => i.platform_type === "WHATSAPP");
  }

  // 3. Tìm kiếm theo Tên Hàng hoặc Tên Page (không phân biệt hoa thường và dấu tiếng Việt)
  if (params.q?.trim()) {
    const searchNormalized = params.q
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    filtered = filtered.filter((i) => {
      const titleNormalized = i.title
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      const pageNormalized = i.page_name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return titleNormalized.includes(searchNormalized) || pageNormalized.includes(searchNormalized);
    });
  }

  // 4. Sắp xếp danh sách (Mặc định: ngày quét mới nhất trước)
  const sort = params.sort || "date_desc";
  const sorted = [...filtered].sort((a, b) => {
    if (sort === "date_desc") {
      const diff = parseScanDate(b.scan_date) - parseScanDate(a.scan_date);
      if (diff !== 0) return diff;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    }
    if (sort === "date_asc") {
      const diff = parseScanDate(a.scan_date) - parseScanDate(b.scan_date);
      if (diff !== 0) return diff;
      return (Number(a.id) || 0) - (Number(b.id) || 0);
    }
    if (sort === "price_desc") {
      const priceB = parsePriceValue(b.price || undefined);
      const priceA = parsePriceValue(a.price || undefined);
      return priceB - priceA;
    }
    if (sort === "price_asc") {
      const priceA = parsePriceValue(a.price || undefined);
      const priceB = parsePriceValue(b.price || undefined);
      if (priceA > 0 && priceB > 0) return priceA - priceB;
      if (priceA > 0 && priceB === 0) return -1;
      if (priceA === 0 && priceB > 0) return 1;
      return 0;
    }
    if (sort === "ads_desc") {
      return (b.ads_running_count || 0) - (a.ads_running_count || 0);
    }
    return 0;
  });

  const total = sorted.length;
  const limit = Math.min(Math.max(Number(params.limit) || 24, 1), params.exportMode ? 500 : 100);
  const pages = Math.ceil(total / limit) || 1;
  const page = Math.min(Math.max(Number(params.page) || 1, 1), pages);
  const startIndex = (page - 1) * limit;
  const paginated = sorted.slice(startIndex, startIndex + limit);

  // Trả về đầy đủ các trường cho card và modal (kèm library_url)
  const basicItems = paginated.map((item) => ({
    id: item.id,
    title: item.title,
    thumbnail: item.thumbnail,
    thumbnail_r2: item.thumbnail_r2 || null,
    thumbnail_candidates: item.thumbnail_candidates,
    image_recovery_status: item.image_recovery_status,
    image_recovery_source: item.image_recovery_source,
    image_recovery_reason: item.image_recovery_reason,
    image_validation_status: item.image_validation_status,
    image_validation_reason: item.image_validation_reason,
    image_validation_checked_at: item.image_validation_checked_at,
    price: item.price,
    ads_running_count: item.ads_running_count,
    duration_days: item.duration_days,
    scan_date: item.scan_date,
    market: item.market,
    market_type: item.market_type,
    country_code: item.country_code,
    country_name: item.country_name,
    country_flag: item.country_flag,
    page_name: item.page_name,
    landing_url: item.landing_url,
    library_url: item.library_url,
    ads_spy_url: item.ads_spy_url,
    image_recovery_ad_id: item.image_recovery_ad_id || null,
    platform_raw: item.platform_raw,
    platform_type: item.platform_type,
    platform_label: item.platform_label,
    ...(params.exportMode ? { win_reason: item.win_reason || null } : {}),
  }));

  const publicItems = basicItems.map(({ image_recovery_ad_id, ads_spy_url, ...item }) => item);

  return {
    items: publicItems,
    pagination: {
      total,
      page,
      limit,
      pages,
    },
    stats: {
      total: totalAll,
      vn_count: vnCount,
      th_count: thCount,
      la_count: laCount,
      global_count: globalCount,
      landing_count: landingCount,
      messenger_count: messengerCount,
      whatsapp_count: whatsappCount,
    },
    meta: snapshot.meta,
  };
}

/**
 * Lấy chi tiết đầy đủ của một sản phẩm (gồm Lý do WIN, Link Library, Ads Spy Tool...)
 * Hỗ trợ đối chiếu cả theo id hoặc titleHint để không bao giờ bị lệch sản phẩm
 */
export async function getWinningProductDetail(idOrSlug: string, titleHint?: string): Promise<SheetWinningProduct | null> {
  const visible = await getVisibleSheetWinningProducts();
  const allItems = visible.items;
  const cleanId = (idOrSlug || "").trim();
  const lowerSlug = cleanId.toLowerCase();
  const cleanTitle = (titleHint || "").trim().toLowerCase();
  const found =
    allItems.find((item) => item.id === cleanId) ||
    (cleanTitle
      ? allItems.find((item) => item.title.toLowerCase() === cleanTitle)
      : undefined) ||
    allItems.find((item) => item.title.toLowerCase() === lowerSlug) ||
    null;
  if (!found || !hasUsableWinningImage(found)) return null;
  const { image_recovery_ad_id, ...publicProduct } = found;
  return publicProduct;
}
