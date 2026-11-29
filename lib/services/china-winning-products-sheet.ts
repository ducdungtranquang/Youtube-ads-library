import { inflateRawSync } from "zlib";
import {
  ChinaProductSortOption,
  ChinaWinningProduct,
} from "@/types/winning-product";
import {
  parseCSV,
  parsePriceValue,
  parseScanDate,
} from "./winning-products-sheet";

const CHINA_SHEET_ID =
  process.env.CHINA_WINNING_PRODUCTS_SHEET_ID ||
  "1Cu0CzFxBUR-x7b_WTRtz-vLxxhVkn4jl0_gC9hA5Z94";
const CHINA_SHEET_GID = process.env.CHINA_WINNING_PRODUCTS_SHEET_GID || "0";
const CHINA_SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${CHINA_SHEET_ID}/export?format=csv&gid=${CHINA_SHEET_GID}`;
const CHINA_SHEET_XLSX_URL = `https://docs.google.com/spreadsheets/d/${CHINA_SHEET_ID}/export?format=xlsx&gid=${CHINA_SHEET_GID}`;

interface ChinaCacheStore {
  items: ChinaWinningProduct[];
  lastFetchedAt: number;
  isFetching: boolean;
}

const globalForChinaCache = globalThis as unknown as {
  __chinaWinningProductsCache?: ChinaCacheStore;
};

if (!globalForChinaCache.__chinaWinningProductsCache) {
  globalForChinaCache.__chinaWinningProductsCache = {
    items: [],
    lastFetchedAt: 0,
    isFetching: false,
  };
}

const cache = globalForChinaCache.__chinaWinningProductsCache;
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 phút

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

function sanitizeSource1688(raw?: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "1688";
  if (trimmed.toLowerCase().includes("selected goods")) {
    return "1688 Selected Goods";
  }
  if (trimmed.toLowerCase().includes("global.1688") || trimmed.toLowerCase().includes("air.1688")) {
    return "1688 Global / Air";
  }
  return trimmed;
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

    offset = buf.indexOf(
      centralDirSig,
      offset + 46 + nameLen + extraLen + commentLen
    );
  }
  return null;
}

async function fetchImageFormulaMap(colLetter: string): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  try {
    const res = await fetch(CHINA_SHEET_XLSX_URL, {
      cache: "no-store",
      headers: { "User-Agent": "AdsSpyTool/1.0" },
    });
    if (!res.ok) return map;

    const arrayBuf = await res.arrayBuffer();
    const xml = extractZipEntry(Buffer.from(arrayBuf), "xl/worksheets/sheet1.xml");
    if (!xml) return map;

    const regex = new RegExp(
      `<c r="${colLetter}(\\d+)"[^>]*>.*?<f>IMAGE\\(&quot;([^&]+)&quot;.*?\\)</f>`,
      "gs"
    );
    for (const match of xml.matchAll(regex)) {
      const rowNum = parseInt(match[1], 10);
      const rawUrl = match[2].replace(/&amp;/g, "&").trim();
      if (!isNaN(rowNum) && rawUrl.startsWith("http")) {
        map.set(rowNum, rawUrl);
      }
    }
  } catch (err) {
    console.warn("[ChinaWinningProducts] Could not extract xlsx image formulas:", err);
  }
  return map;
}

async function fetchAndParseChinaSheet(): Promise<ChinaWinningProduct[]> {
  const response = await fetch(CHINA_SHEET_CSV_URL, {
    cache: "no-store",
    headers: {
      "User-Agent": "AdsSpyTool/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`Không thể tải dữ liệu sản phẩm (${response.status})`);
  }

  const csvText = await response.text();
  const rows = parseCSV(csvText);

  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const findCol = (keywords: string[]) =>
    headers.findIndex((h) => keywords.some((kw) => h.includes(kw)));

  const idxTitle = findCol(["tên hàng", "ten hang"]);
  const idxSales = findCol(["lượt bán", "luot ban"]);
  const idxRepurchase = findCol(["mua lại", "mua lai"]);
  const idxSoldInVn = findCol(["vnam", "việt nam", "tình trạng bán"]);
  const idxThumb = findCol(["ảnh", "anh"]);
  const idxPriceCn = findCol(["giá sản phẩm tại tq", "gia san pham tai tq"]);
  const idxImportPrice = findCol(["giá nhập", "gia nhap"]);
  const idxVnPrice = findCol(["giá bán tại vn", "gia ban tai vn"]);
  const idxScanDate = findCol(["ngày quét", "ngay quet"]);
  const idxLaunchTime = findCol(["thời điểm bắt đầu", "thoi diem bat dau"]);

  const thumbColIndex = idxThumb >= 0 ? idxThumb : 4;
  const thumbColLetter = String.fromCharCode(65 + thumbColIndex);
  const imageFormulaMap = await fetchImageFormulaMap(thumbColLetter);

  const products: ChinaWinningProduct[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const title = (idxTitle >= 0 ? row[idxTitle] : row[0] || "").trim();
    if (!title) continue;

    const salesVolumeCn = (idxSales >= 0 ? row[idxSales] : row[1] || "").trim() || "Chưa rõ";
    const repurchaseRate = (idxRepurchase >= 0 ? row[idxRepurchase] : row[2] || "").trim() || "Chưa rõ";
    const soldInVnRaw = (idxSoldInVn >= 0 ? row[idxSoldInVn] : row[3] || "").trim().toLowerCase();
    const soldInVn = soldInVnRaw === "có" || soldInVnRaw === "co" || soldInVnRaw === "yes";
    const csvThumb = (idxThumb >= 0 ? row[idxThumb] : row[4] || "").trim();
    const thumbnail = csvThumb.startsWith("http")
      ? csvThumb
      : imageFormulaMap.get(i + 1) || "";
    if (!thumbnail) continue;
    const priceCn = (idxPriceCn >= 0 ? row[idxPriceCn] : row[5] || "").trim() || "Chưa rõ";
    const estimatedImportPrice = (idxImportPrice >= 0 ? row[idxImportPrice] : row[6] || "").trim() || "Chưa rõ";
    const estimatedVnPrice = (idxVnPrice >= 0 ? row[idxVnPrice] : row[7] || "").trim() || "Chưa rõ";
    const scanDate = (idxScanDate >= 0 ? row[idxScanDate] : row[8] || "").trim();
    const launchTime = (idxLaunchTime >= 0 ? row[idxLaunchTime] : row[9] || "").trim() || "Chưa rõ";

    products.push({
      id: `cn-${i}`,
      title,
      sales_volume_cn: salesVolumeCn,
      sales_count: parseSalesCount(salesVolumeCn),
      repurchase_rate: repurchaseRate,
      repurchase_percent: parseRepurchasePercent(repurchaseRate),
      sold_in_vn: soldInVn,
      sold_in_vn_label: soldInVn ? "Có" : "Không",
      thumbnail,
      price_cn: priceCn,
      estimated_import_price: estimatedImportPrice,
      estimated_vn_price: estimatedVnPrice,
      scan_date: scanDate,
      launch_time: launchTime,
      source_1688: "",
    });
  }

  return products;
}

export async function getAllChinaWinningProducts(options?: {
  forceRefresh?: boolean;
}): Promise<ChinaWinningProduct[]> {
  const now = Date.now();
  const isFresh = cache.items.length > 0 && now - cache.lastFetchedAt < CACHE_TTL_MS;

  if (!options?.forceRefresh && isFresh) {
    return cache.items;
  }

  if (!options?.forceRefresh && cache.items.length > 0) {
    if (!cache.isFetching) {
      cache.isFetching = true;
      fetchAndParseChinaSheet()
        .then((items) => {
          if (items.length > 0) {
            cache.items = items;
            cache.lastFetchedAt = Date.now();
          }
        })
        .catch((err) => {
          console.error("[ChinaWinningProducts] Background refresh error:", err);
        })
        .finally(() => {
          cache.isFetching = false;
        });
    }
    return cache.items;
  }

  cache.isFetching = true;
  try {
    const items = await fetchAndParseChinaSheet();
    cache.items = items;
    cache.lastFetchedAt = Date.now();
    return items;
  } finally {
    cache.isFetching = false;
  }
}

export function clearChinaWinningProductsCache() {
  cache.items = [];
  cache.lastFetchedAt = 0;
}

export async function getChinaWinningProductsList(params: {
  q?: string;
  vnStatus?: "ALL" | "NOT_IN_VN" | "IN_VN";
  sort?: ChinaProductSortOption;
  page?: number;
  limit?: number;
}) {
  const allProducts = await getAllChinaWinningProducts();
  const q = (params.q || "").trim().toLowerCase();
  const vnStatus = params.vnStatus || "ALL";
  const sort = params.sort || "sales_desc";
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(60, Math.max(1, params.limit || 24));

  const stats = {
    total: allProducts.length,
    not_in_vn_count: allProducts.filter((p) => !p.sold_in_vn).length,
    in_vn_count: allProducts.filter((p) => p.sold_in_vn).length,
    high_repurchase_count: allProducts.filter((p) => p.repurchase_percent >= 40).length,
  };

  let filtered = allProducts;

  if (vnStatus === "NOT_IN_VN") {
    filtered = filtered.filter((p) => !p.sold_in_vn);
  } else if (vnStatus === "IN_VN") {
    filtered = filtered.filter((p) => p.sold_in_vn);
  }

  if (q) {
    filtered = filtered.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.launch_time.toLowerCase().includes(q)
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
    pagination: {
      total,
      page: safePage,
      limit,
      pages,
    },
    stats,
  };
}

