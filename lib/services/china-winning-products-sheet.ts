import { inflateRawSync } from "zlib";
import {
  ChinaProductSortOption,
  ChinaWinningProduct,
} from "../../types/winning-product";
import { parsePriceValue, parseScanDate } from "./winning-products-sheet";
import { parseSoldInVn, placeholderToNull, safeHttpUrl } from "../winning-products-policy";
import {
  filterWinningProductsWithImages,
  winningImageCandidates,
} from "../winning-product-image";
import {
  applyWinningImageValidation,
  mergeWinningImageValidationSummaries,
  type WinningImageValidationMode,
} from "./winning-image-validation";
import { recoverWinningProductImages } from "./winning-image-recovery";
import { readMaterializedWinningCatalogWithReason } from "./winning-catalog-store";
import {
  columnLetter,
  decodeXmlEntities,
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

interface ChinaCacheStore {
  items: ChinaWinningProduct[];
  lastFetchedAt: number;
  sourceHash: string | null;
  diagnostics: WinningSyncMeta["diagnostics"];
  refreshError: string | null;
  inflight: Promise<ChinaWinningProductsSnapshot> | null;
}

export interface ChinaWinningProductsSnapshot {
  items: ChinaWinningProduct[];
  meta: WinningSyncMeta;
}

const globalForChinaCache = globalThis as unknown as {
  __chinaWinningProductsCacheV2?: ChinaCacheStore;
};

const cache: ChinaCacheStore =
  globalForChinaCache.__chinaWinningProductsCacheV2 ||
  (globalForChinaCache.__chinaWinningProductsCacheV2 = {
    items: [],
    lastFetchedAt: 0,
    sourceHash: null,
    diagnostics: emptyDiagnostics(),
    refreshError: null,
    inflight: null,
  });

const CACHE_TTL_MS = 15 * 60 * 1000;

function sheetConfig() {
  return validateSheetConfig(
    process.env.CHINA_WINNING_PRODUCTS_SHEET_ID ||
      "1Cu0CzFxBUR-x7b_WTRtz-vLxxhVkn4jl0_gC9hA5Z94",
    process.env.CHINA_WINNING_PRODUCTS_SHEET_GID || "0"
  );
}

function sheetUrls() {
  const { id, gid } = sheetConfig();
  return {
    gid,
    csv: `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`,
    xlsx: `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx&gid=${gid}`,
  };
}

function parseSalesCount(raw?: string): number {
  if (!raw) return 0;
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return 0;
  const val = parseInt(digits, 10);
  return isNaN(val) ? 0 : val;
}

function parseRepurchasePercent(raw?: string): number {
  if (!raw) return 0;
  const normalized = raw.replace(",", ".").replace("%", "").trim();
  const val = parseFloat(normalized);
  return isNaN(val) ? 0 : val;
}

function extractSourceUrl(raw?: string): string | null {
  if (!raw) return null;
  const match = raw.match(/https?:\/\/[^\s|]+/i);
  return safeHttpUrl(match?.[0]?.replace(/[),.;]+$/, ""));
}

function extractZipEntry(buf: Buffer, targetName: string): string | null {
  const centralDirSig = Buffer.from([0x50, 0x4b, 0x01, 0x02]);
  let offset = buf.indexOf(centralDirSig);

  while (offset !== -1) {
    if (offset + 46 > buf.length) break;
    const compressionMethod = buf.readUInt16LE(offset + 10);
    const compressedSize = buf.readUInt32LE(offset + 20);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localHeaderOffset = buf.readUInt32LE(offset + 42);
    const fileName = buf.toString("utf8", offset + 46, offset + 46 + nameLen);
    if (fileName === targetName) {
      const lfhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const lfhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
      const slice = buf.subarray(dataStart, dataStart + compressedSize);
      return compressionMethod === 8
        ? inflateRawSync(slice).toString("utf8")
        : slice.toString("utf8");
    }
    offset = buf.indexOf(centralDirSig, offset + 46 + nameLen + extraLen + commentLen);
  }
  return null;
}

function attr(xml: string, name: string): string | null {
  const match = xml.match(new RegExp(`${name}="([^"]*)"`));
  return match ? decodeXmlEntities(match[1]) : null;
}

/** Resolve worksheet XML by Google gid (= XLSX sheetId), not by assuming sheet1.xml. */
export function resolveWorksheetPath(
  workbookXml: string,
  workbookRelsXml: string,
  gid: string
): { path: string; fallback: boolean } {
  const relTargets = new Map<string, string>();
  for (const match of workbookRelsXml.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = attr(match[0], "Id");
    const target = attr(match[0], "Target");
    if (id && target) relTargets.set(id, target.replace(/^\//, ""));
  }

  const sheets = [...workbookXml.matchAll(/<sheet\b[^>]*>/g)].map((match) => ({
    sheetId: attr(match[0], "sheetId"),
    relId: attr(match[0], "r:id"),
  }));
  const selected = sheets.find((sheet) => sheet.sheetId === gid) || sheets[0];
  const target = selected?.relId ? relTargets.get(selected.relId) : null;
  if (!target) return { path: "xl/worksheets/sheet1.xml", fallback: true };
  return {
    path: target.startsWith("xl/") ? target : `xl/${target}`,
    // Google XLSX export with gid contains only the selected sheet and
    // renumbers sheetId, so a single-sheet workbook is not a fallback.
    fallback: sheets.length > 1 && selected?.sheetId !== gid,
  };
}

export function extractImageFormulaMapFromXml(
  xml: string,
  colLetter: string
): Map<number, string> {
  const map = new Map<number, string>();
  // Match one complete cell at a time. The previous lazy regex could start
  // at the header cell and consume the first product row, and it could not
  // expand array formulas at all.
  const cellRegex = new RegExp(
    `<c r="${colLetter}(\\d+)"[^>]*(?<!/)>([\\s\\S]*?)</c>`,
    "g"
  );
  for (const cell of xml.matchAll(cellRegex)) {
    const rowNum = parseInt(cell[1], 10);
    const body = cell[2];
    const formula = body.match(/<f\b([^>]*)>([\s\S]*?)<\/f>/);
    if (!formula || isNaN(rowNum)) continue;

    const urls = [...formula[2].matchAll(/IMAGE\((?:&quot;|")([\s\S]*?)(?:&quot;|")(?:,|\))/g)]
      .map((match) => safeHttpUrl(decodeXmlEntities(match[1]).trim()))
      .filter((url): url is string => Boolean(url));
    if (urls.length === 0) continue;

    // Google Sheets exports a filled range such as
    // E503:E552 = VSTACK(IMAGE(...), IMAGE(...), ...) as ONE array formula
    // in E503; E504:E552 are empty cells. Expand it row-by-row. This was
    // hiding 50 China thumbnails.
    const ref = attr(formula[1], "ref");
    const refMatch = ref?.match(new RegExp(`^${colLetter}(\\d+):${colLetter}(\\d+)$`));
    if (refMatch) {
      const startRow = parseInt(refMatch[1], 10);
      const endRow = parseInt(refMatch[2], 10);
      urls.forEach((url, index) => {
        const targetRow = startRow + index;
        if (targetRow <= endRow) map.set(targetRow, url);
      });
    } else {
      map.set(rowNum, urls[0]);
    }
  }
  return map;
}

async function fetchImageFormulaMap(
  xlsxInput: string | Promise<Buffer | null>,
  gid: string,
  colLetter: string,
  diagnostics: WinningSyncMeta["diagnostics"]
): Promise<{ map: Map<number, string>; xlsx: Buffer | null }> {
  try {
    let xlsx: Buffer | null;
    if (typeof xlsxInput === "string") {
      const res = await fetchWithTimeout(xlsxInput, {
        headers: { "User-Agent": "AdsSpyTool/1.0" },
      });
      if (!res.ok) {
        diagnostics.warnings.push(`xlsx_http_${res.status}`);
        return { map: new Map(), xlsx: null };
      }
      xlsx = Buffer.from(await res.arrayBuffer());
    } else {
      xlsx = await xlsxInput;
      if (!xlsx) return { map: new Map(), xlsx: null };
    }
    const workbookXml = extractZipEntry(xlsx, "xl/workbook.xml") || "";
    const relsXml = extractZipEntry(xlsx, "xl/_rels/workbook.xml.rels") || "";
    const worksheet = resolveWorksheetPath(workbookXml, relsXml, gid);
    if (worksheet.fallback) diagnostics.warnings.push("xlsx_worksheet_gid_fallback");
    const xml = extractZipEntry(xlsx, worksheet.path);
    if (!xml) {
      diagnostics.warnings.push("xlsx_worksheet_missing");
      return { map: new Map(), xlsx };
    }
    return { map: extractImageFormulaMapFromXml(xml, colLetter), xlsx };
  } catch (error) {
    diagnostics.warnings.push(
      `xlsx_image_extract_failed:${error instanceof Error ? error.message : String(error)}`
    );
    return { map: new Map(), xlsx: null };
  }
}

function snapshotFromCache(stale: boolean): ChinaWinningProductsSnapshot {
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

async function fetchAndParseChinaSheet(): Promise<ChinaWinningProductsSnapshot> {
  const urls = sheetUrls();
  const xlsxPromise = fetchWithTimeout(urls.xlsx, {
    headers: { "User-Agent": "AdsSpyTool/1.0" },
  })
    .then(async (res) => (res.ok ? Buffer.from(await res.arrayBuffer()) : null))
    .catch(() => null);
  const response = await fetchWithTimeout(urls.csv, {
    headers: { "User-Agent": "AdsSpyTool/1.0" },
  });
  if (!response.ok) {
    throw new Error(`Không thể tải dữ liệu sản phẩm (${response.status})`);
  }

  const csvText = await response.text();
  const rows = parseCSVRows(csvText);
  const headerRow = rows.find((row) => !row.blank);
  const diagnostics = emptyDiagnostics();
  if (!headerRow) {
    diagnostics.warnings.push("empty_sheet");
    cache.items = [];
    cache.lastFetchedAt = Date.now();
    cache.sourceHash = sourceHash([csvText]);
    cache.diagnostics = diagnostics;
    cache.refreshError = null;
    return snapshotFromCache(false);
  }

  const headers = headerRow.cells.map((h) => h.toLowerCase().trim());
  const findCol = (keywords: string[]) =>
    headers.findIndex((h) => keywords.some((kw) => h.includes(kw)));

  const idxTitle = findCol(["tên hàng", "ten hang"]);
  const idxSales = findCol(["lượt bán", "luot ban"]);
  const idxRepurchase = findCol(["mua lại", "mua lai"]);
  const idxSoldInVn = findCol(["vnam", "việt nam", "tình trạng bán"]);
  const idxThumb = findCol(["ảnh sản phẩm", "anh san pham", "ảnh", "anh"]);
  const idxPriceCn = findCol(["giá sản phẩm tại tq", "gia san pham tai tq"]);
  const idxImportPrice = findCol(["giá nhập", "gia nhap"]);
  const idxVnPrice = findCol(["giá bán tại vn", "gia ban tai vn"]);
  const idxScanDate = findCol(["ngày quét", "ngay quet"]);
  const idxLaunchTime = findCol(["thời điểm bắt đầu", "thoi diem bat dau"]);
  const idxSource = findCol(["nguồn trên 1688", "nguon tren 1688", "nguồn", "nguon"]);

  const thumbColIndex = idxThumb >= 0 ? idxThumb : 4;
  const { map: imageFormulaMap, xlsx } = await fetchImageFormulaMap(
    xlsxPromise,
    urls.gid,
    columnLetter(thumbColIndex),
    diagnostics
  );

  const products: ChinaWinningProduct[] = [];
  for (const csvRow of rows) {
    if (csvRow.rowNumber <= headerRow.rowNumber) continue;
    if (csvRow.blank) {
      diagnostics.blank_rows += 1;
      continue;
    }
    diagnostics.source_rows += 1;
    const row = csvRow.cells;
    const title = (idxTitle >= 0 ? row[idxTitle] : row[0] || "").trim();
    if (!title) {
      recordRejected(diagnostics, csvRow.rowNumber, ["missing_title"]);
      continue;
    }

    const salesVolumeCn = placeholderToNull(idxSales >= 0 ? row[idxSales] : row[1]) || "Chưa rõ";
    const repurchaseRate =
      placeholderToNull(idxRepurchase >= 0 ? row[idxRepurchase] : row[2]) || "Chưa rõ";
    const sold = parseSoldInVn(idxSoldInVn >= 0 ? row[idxSoldInVn] : row[3]);
    const csvThumb = safeHttpUrl(idxThumb >= 0 ? row[idxThumb] : row[4]);
    // Map by original sheet row number: blank rows before this row cannot shift the image.
    const thumbnailCandidates = winningImageCandidates(
      csvThumb,
      imageFormulaMap.get(csvRow.rowNumber)
    );
    const thumbnail = thumbnailCandidates[0] || null;
    if (!thumbnail) diagnostics.missing_thumbnail_rows += 1;

    products.push({
      id: `cn-${csvRow.rowNumber}`,
      title,
      sales_volume_cn: salesVolumeCn,
      sales_count: parseSalesCount(salesVolumeCn),
      repurchase_rate: repurchaseRate,
      repurchase_percent: parseRepurchasePercent(repurchaseRate),
      sold_in_vn: sold.sold_in_vn,
      sold_in_vn_label: sold.sold_in_vn_label,
      sold_in_vn_level: sold.sold_in_vn_level,
      thumbnail,
      thumbnail_candidates: thumbnailCandidates,
      price_cn: placeholderToNull(idxPriceCn >= 0 ? row[idxPriceCn] : row[5]) || "Chưa rõ",
      estimated_import_price:
        placeholderToNull(idxImportPrice >= 0 ? row[idxImportPrice] : row[6]) || "Chưa rõ",
      estimated_vn_price:
        placeholderToNull(idxVnPrice >= 0 ? row[idxVnPrice] : row[7]) || "Chưa rõ",
      scan_date: (idxScanDate >= 0 ? row[idxScanDate] : row[8] || "").trim(),
      launch_time:
        placeholderToNull(idxLaunchTime >= 0 ? row[idxLaunchTime] : row[9]) || "Chưa rõ",
      source_1688: extractSourceUrl(idxSource >= 0 ? row[idxSource] : row[10]),
    });
  }

  diagnostics.accepted_rows = products.length;
  cache.items = products;
  cache.lastFetchedAt = Date.now();
  cache.sourceHash = sourceHash(xlsx ? [csvText, xlsx] : [csvText]);
  cache.diagnostics = diagnostics;
  cache.refreshError = null;
  void applyWinningImageValidation(products, {
    mode: "cached",
    backgroundKey: `china:${cache.sourceHash || products.length}`,
  }).catch(() => undefined);
  return snapshotFromCache(false);
}

function refreshSingleFlight(): Promise<ChinaWinningProductsSnapshot> {
  if (cache.inflight) return cache.inflight;
  const promise = fetchAndParseChinaSheet()
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      cache.refreshError = message;
      console.error("[ChinaWinningProducts] Refresh failed:", error);
      if (cache.items.length > 0) return snapshotFromCache(true);
      throw error;
    })
    .finally(() => {
      if (cache.inflight === promise) cache.inflight = null;
    });
  cache.inflight = promise;
  return promise;
}

export async function getChinaWinningProductsSnapshot(options?: {
  forceRefresh?: boolean;
}): Promise<ChinaWinningProductsSnapshot> {
  const expired = Date.now() - cache.lastFetchedAt > CACHE_TTL_MS;
  if (options?.forceRefresh) return refreshSingleFlight();
  if (cache.items.length > 0 && !expired) return snapshotFromCache(false);
  if (cache.items.length > 0 && expired) {
    void refreshSingleFlight().catch(() => undefined);
    return snapshotFromCache(true);
  }
  return refreshSingleFlight();
}

export async function getAllChinaWinningProducts(options?: {
  forceRefresh?: boolean;
}): Promise<ChinaWinningProduct[]> {
  return (await getChinaWinningProductsSnapshot(options)).items;
}

/** Mark expired only; stale items remain as fallback if the next refresh fails. */
export function clearChinaWinningProductsCache() {
  cache.lastFetchedAt = 0;
}

export async function getVisibleChinaWinningProducts(options?: {
  forceRefresh?: boolean;
  imageValidationMode?: WinningImageValidationMode;
  bypassMaterialized?: boolean;
}): Promise<ChinaWinningProductsSnapshot> {
  let materializedReadError: MaterializedReadError | null = null;
  if (!options?.forceRefresh && !options?.bypassMaterialized) {
    const read = await readMaterializedWinningCatalogWithReason<any>("china");
    materializedReadError = read.read_error;
    if (read.catalog) {
      return { items: read.catalog.items.map((item: any) => ({ ...item })), meta: read.catalog.meta };
    }
  }
  const snapshot = await getChinaWinningProductsSnapshot(options);
  const mode = options?.imageValidationMode || (options?.forceRefresh ? "refresh" : "cached");
  const boundedFallback = !options?.forceRefresh && !options?.bypassMaterialized;
  const validated = await applyWinningImageValidation(
    snapshot.items.map((item) => ({ ...item })),
    { mode, backgroundKey: `china:${snapshot.meta.source_hash || snapshot.items.length}` }
  );
  // China has no ad ID/page; recovery falls back to strict title matching
  // against backend ads. Unrecovered dead/no-image rows are hidden below.
  const recovered = await recoverWinningProductImages(validated.items, boundedFallback ? { maxTargets: 8, timeoutMs: 700 } : undefined);
  const recoveredValidated = await applyWinningImageValidation(recovered.items, {
    mode: mode === "cached" ? "bounded" : mode,
    budgetMs: boundedFallback ? 700 : undefined,
    scheduleBackground: boundedFallback ? false : undefined,
    maxUrls: 128,
    validateItem: (item) => item.image_recovery_status === "recovered",
    backgroundKey: `china-recovered:${snapshot.meta.source_hash || snapshot.items.length}`,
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

export async function getChinaWinningProductsList(params: {
  q?: string;
  vnStatus?: "ALL" | "NOT_IN_VN" | "IN_VN";
  sort?: ChinaProductSortOption;
  page?: number;
  limit?: number;
  imageValidationMode?: WinningImageValidationMode;
  exportMode?: boolean;
}) {
  const snapshot = await getVisibleChinaWinningProducts({
    imageValidationMode: params.imageValidationMode,
  });
  const allProducts = snapshot.items;
  const q = (params.q || "").trim().toLowerCase();
  const vnStatus = params.vnStatus || "ALL";
  const sort = params.sort || "sales_desc";
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(params.exportMode ? 500 : 60, Math.max(1, params.limit || 24));

  const stats = {
    total: allProducts.length,
    not_in_vn_count: allProducts.filter((p) => p.sold_in_vn === false).length,
    in_vn_count: allProducts.filter((p) => p.sold_in_vn === true).length,
    in_vn_low_count: allProducts.filter((p) => p.sold_in_vn_level === "low").length,
    unknown_vn_count: allProducts.filter((p) => p.sold_in_vn === null).length,
    high_repurchase_count: allProducts.filter((p) => p.repurchase_percent >= 40).length,
  };

  let filtered = allProducts;
  if (vnStatus === "NOT_IN_VN") {
    filtered = filtered.filter((p) => p.sold_in_vn === false);
  } else if (vnStatus === "IN_VN") {
    filtered = filtered.filter((p) => p.sold_in_vn === true);
  }

  if (q) {
    filtered = filtered.filter(
      (p) => p.title.toLowerCase().includes(q) || p.launch_time.toLowerCase().includes(q)
    );
  }

  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case "sales_desc":
        return b.sales_count - a.sales_count;
      case "repurchase_desc":
        return b.repurchase_percent - a.repurchase_percent || b.sales_count - a.sales_count;
      case "price_asc":
        return parsePriceValue(a.estimated_vn_price) - parsePriceValue(b.estimated_vn_price);
      case "price_desc":
        return parsePriceValue(b.estimated_vn_price) - parsePriceValue(a.estimated_vn_price);
      case "date_desc":
        return parseScanDate(b.scan_date) - parseScanDate(a.scan_date);
      default:
        return b.sales_count - a.sales_count;
    }
  });

  const total = sorted.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, pages);
  const startIndex = (safePage - 1) * limit;
  const items = sorted.slice(startIndex, startIndex + limit);

  return {
    items,
    pagination: { total, page: safePage, limit, pages },
    stats,
    meta: snapshot.meta,
  };
}
