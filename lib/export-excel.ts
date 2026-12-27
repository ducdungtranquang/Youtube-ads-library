import { Buffer } from "buffer";
export type ExportCellValue = string | number | boolean | null | undefined;
export interface ExportColumn { header: string; width?: number; hyperlink?: boolean }
export interface ExportSheet { name: string; columns: ExportColumn[]; rows: ExportCellValue[][] }

export function sanitizeExportCell(value: ExportCellValue): ExportCellValue {
  if (typeof value !== "string") return value;
  const clean = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, 32000);
  return /^[\s]*[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
}
export function safeExportUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try { const u = new URL(value.trim()); return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null; } catch { return null; }
}
export function exportLimitForPlan(paid: boolean) { return paid ? 1000 : 20; }
export function exportDailyLimitForPlan(paid: boolean) { return paid ? 20 : 2; }
export function exportFilename(prefix: string, filterLabel?: string | null, now = new Date()) {
  const slug = String(filterLabel || "tat-ca").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "tat-ca";
  const d = now.toISOString().slice(0, 10);
  return `${prefix}-${slug}-${d}.xlsx`;
}

function esc(s: string) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;"); }
function colName(n: number) { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf: Buffer) { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function zip(files: Array<{ name: string; data: Buffer }>) {
  const chunks: Buffer[] = []; const central: Buffer[] = []; let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name); const crc = crc32(f.data);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x800, 6); local.writeUInt16LE(0, 8); local.writeUInt32LE(crc, 14); local.writeUInt32LE(f.data.length, 18); local.writeUInt32LE(f.data.length, 22); local.writeUInt16LE(name.length, 26);
    chunks.push(local, name, f.data);
    const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x800, 8); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(f.data.length, 20); cen.writeUInt32LE(f.data.length, 24); cen.writeUInt16LE(name.length, 28); cen.writeUInt32LE(offset, 42);
    central.push(cen, name); offset += 30 + name.length + f.data.length;
  }
  const centralBuf = Buffer.concat(central); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(centralBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, centralBuf, end]);
}

export function buildXlsx(sheet: ExportSheet): Buffer {
  const rows = [sheet.columns.map(c => c.header), ...sheet.rows];
  const links: Array<{ ref: string; url: string; id: string }> = [];
  const rowXml = rows.map((row, ri) => {
    const cells = sheet.columns.map((col, ci) => {
      const raw = sanitizeExportCell(row[ci]); const ref = `${colName(ci + 1)}${ri + 1}`; const style = ri === 0 ? 1 : 2;
      if (raw == null || raw === "") return `<c r="${ref}" s="${style}"/>`;
      if (typeof raw === "number" && Number.isFinite(raw)) return `<c r="${ref}" s="${style}"><v>${raw}</v></c>`;
      const text = String(raw);
      if (ri > 0 && col.hyperlink) { const url = safeExportUrl(text); if (url) { const id = `rId${links.length + 1}`; links.push({ ref, url, id }); return `<c r="${ref}" s="3" t="inlineStr"><is><t xml:space="preserve">${esc(text)}</t></is></c>`; } }
      return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(text)}</t></is></c>`;
    }).join("");
    return `<row r="${ri + 1}"${ri === 0 ? ' ht="28" customHeight="1"' : ""}>${cells}</row>`;
  }).join("");
  const last = `${colName(sheet.columns.length)}${Math.max(1, rows.length)}`;
  const cols = sheet.columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || 18}" customWidth="1"/>`).join("");
  const hyperlinks = links.length ? `<hyperlinks>${links.map(l => `<hyperlink ref="${l.ref}" r:id="${l.id}"/>`).join("")}</hyperlinks>` : "";
  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${rowXml}</sheetData><autoFilter ref="A1:${last}"/>${hyperlinks}</worksheet>`;
  const rels = links.length ? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${links.map(l => `<Relationship Id="${l.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(l.url)}" TargetMode="External"/>`).join("")}</Relationships>` : null;
  const files = [
    { name: "[Content_Types].xml", data: Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`) },
    { name: "_rels/.rels", data: Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`) },
    { name: "xl/workbook.xml", data: Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(sheet.name.slice(0, 31) || "Export")}" sheetId="1" r:id="rId1"/></sheets></workbook>`) },
    { name: "xl/_rels/workbook.xml.rels", data: Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`) },
    { name: "xl/styles.xml", data: Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font><font><u/><color rgb="FF0563C1"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4F46E5"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`) },
    { name: "xl/worksheets/sheet1.xml", data: Buffer.from(sheetXml) },
  ];
  if (rels) files.push({ name: "xl/worksheets/_rels/sheet1.xml.rels", data: Buffer.from(rels) });
  return zip(files);
}

const first = (...vals: any[]) => vals.find(v => v !== undefined && v !== null && v !== "");
function dateText(v: any) { if (!v) return ""; const n = Number(v); const d = Number.isFinite(n) && n > 0 ? new Date(n < 1e12 ? n * 1000 : n) : new Date(v); return Number.isNaN(d.getTime()) ? String(v) : d.toISOString().slice(0, 10); }
export function adExportRow(ad: any, paid: boolean): ExportCellValue[] {
  const thumb = safeExportUrl(first(ad.thumbnail_r2, ad.images?.[0]?.resized_image_url, ad.images?.[0]?.original_image_url, ad.videos?.[0]?.thumbnail_url));
  const landing = paid ? safeExportUrl(first(ad.link, ad.link_url, ad.snapshot?.link_url)) : null;
  const id = first(ad.ad_archive_id, ad.archive_id, ad.ad_id, ad.id, ad._id);
  const library = paid ? safeExportUrl(first(ad.ad_library_url, id ? `https://www.facebook.com/ads/library/?id=${id}` : null)) : null;
  return [thumb, first(ad.page_name, ""), first(ad.headline, ""), first(ad.text, ad.description, ""), first(ad.country, ad.country_code, ad.target_country, ""), first(ad.industry, ""), dateText(first(ad.start_date, ad.startDate, ad.created_at)), dateText(first(ad.last_seen, ad.lastSeen)), first(ad.duplicates_count, ad.clones_count, ""), first(ad.score, ad.quality_score, ""), first(ad.trending_score, ad.filter_signals?.trending_score, ""), first(ad.scaling_score, ad.filter_signals?.scaling_score, ""), first(ad.estimated_spend_usd, ""), first(ad.estimated_reach, ""), landing, library, "", ""];
}
export const AD_EXPORT_COLUMNS: ExportColumn[] = [
  { header: "Ảnh thumbnail", width: 34, hyperlink: true }, { header: "Fanpage", width: 24 }, { header: "Headline", width: 34 }, { header: "Nội dung ad", width: 60 }, { header: "Quốc gia", width: 14 }, { header: "Ngành", width: 18 }, { header: "Ngày bắt đầu", width: 14 }, { header: "Last seen", width: 14 }, { header: "Duplicates", width: 12 }, { header: "Score", width: 10 }, { header: "Trending", width: 11 }, { header: "Scaling", width: 11 }, { header: "Spend ước tính (USD)", width: 18 }, { header: "Reach ước tính", width: 16 }, { header: "Landing", width: 38, hyperlink: true }, { header: "Ads Library", width: 38, hyperlink: true }, { header: "Ghi chú", width: 24 }, { header: "Trạng thái test", width: 18 },
];
export function winningExportRow(p: any, paid: boolean): ExportCellValue[] {
  return [safeExportUrl(first(p.thumbnail_r2, p.thumbnail, p.thumbnail_candidates?.[0])), p.title || "", first(p.market, p.country_name, p.market_type, ""), first(p.price, ""), first(p.ads_running_count, p.total_ads, ""), first(p.duration_days, ""), first(p.scan_date, ""), first(p.page_name, ""), first(p.platform_label, p.platform_raw, ""), paid ? safeExportUrl(p.landing_url) : null, paid ? safeExportUrl(p.library_url) : null, paid ? first(p.win_reason, "") : "", "", ""];
}
export const WINNING_EXPORT_COLUMNS: ExportColumn[] = [
  { header: "Ảnh sản phẩm", width: 34, hyperlink: true }, { header: "Tên sản phẩm", width: 42 }, { header: "Thị trường", width: 18 }, { header: "Giá", width: 16 }, { header: "Số ads chạy", width: 13 }, { header: "Số ngày chạy", width: 14 }, { header: "Ngày quét", width: 14 }, { header: "Fanpage", width: 24 }, { header: "Dạng chạy", width: 16 }, { header: "Landing", width: 38, hyperlink: true }, { header: "Ads Library", width: 38, hyperlink: true }, { header: "Lý do win", width: 42 }, { header: "Ghi chú", width: 24 }, { header: "Trạng thái test", width: 18 },
];
export function chinaExportRow(p: any, paid: boolean): ExportCellValue[] {
  return [safeExportUrl(first(p.thumbnail_r2, p.thumbnail, p.thumbnail_candidates?.[0])), p.title || "", first(p.sales_volume_cn, p.sales_count, ""), first(p.repurchase_rate, ""), first(p.sold_in_vn_label, ""), first(p.price_cn, ""), first(p.estimated_import_price, ""), first(p.estimated_vn_price, ""), first(p.scan_date, ""), paid ? safeExportUrl(p.source_1688) : null, "", ""];
}
export const CHINA_EXPORT_COLUMNS: ExportColumn[] = [
  { header: "Ảnh sản phẩm", width: 34, hyperlink: true }, { header: "Tên sản phẩm", width: 42 }, { header: "Doanh số Trung Quốc", width: 20 }, { header: "Mua lại", width: 14 }, { header: "Đã bán ở VN", width: 16 }, { header: "Giá Trung Quốc", width: 18 }, { header: "Giá nhập ước tính", width: 20 }, { header: "Giá VN ước tính", width: 20 }, { header: "Ngày quét", width: 14 }, { header: "Nguồn 1688", width: 42, hyperlink: true }, { header: "Ghi chú", width: 24 }, { header: "Trạng thái test", width: 18 },
];
