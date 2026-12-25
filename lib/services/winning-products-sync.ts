import { createHash } from "crypto";

export interface CsvRow {
  /** 1-based row number in the original sheet, including blank rows. */
  rowNumber: number;
  cells: string[];
  blank: boolean;
}

export interface SyncRejectedRow {
  row: number;
  reasons: string[];
}

export interface WinningSyncDiagnostics {
  source_rows: number;
  accepted_rows: number;
  rejected_rows: number;
  blank_rows: number;
  missing_thumbnail_rows: number;
  rejection_reasons: Record<string, number>;
  rejected_sample: SyncRejectedRow[];
  warnings: string[];
}

/** Why a materialized catalog read fell back. Coarse codes only — never raw
 *  Supabase errors/messages, so this is safe to expose in API meta. */
export type MaterializedReadError =
  | "timeout"
  | "no_snapshot"
  | "supabase_error"
  | "no_admin_client"
  | "disabled"
  | "invalid_payload";

export interface WinningSyncMeta {
  synced_at: string | null;
  source_hash: string | null;
  stale: boolean;
  refresh_error: string | null;
  diagnostics: WinningSyncDiagnostics;
  image_recovery?: {
    attempted: number;
    recovered: number;
    failed: number;
    reasons: Record<string, number>;
  };
  image_validation?: {
    mode: "cached" | "bounded" | "refresh";
    urls_total: number;
    urls_cached: number;
    urls_attempted: number;
    urls_valid: number;
    urls_dead: number;
    urls_unknown: number;
    products_valid: number;
    products_dead: number;
    products_unknown: number;
    products_no_candidate: number;
    background_scheduled: boolean;
    reasons: Record<string, number>;
  };
  materialized?: {
    version: number | null;
    generated_at: string | null;
    source_hash: string | null;
    stale: boolean;
    fallback: boolean;
    /** Set only when fallback=true because the materialized read failed. */
    read_error?: MaterializedReadError | null;
  };
  image_filter?: {
    hidden_no_image: number;
    total_before_image_filter: number;
    total_visible: number;
    reasons: Record<string, number>;
  };
}

export function emptyDiagnostics(): WinningSyncDiagnostics {
  return {
    source_rows: 0,
    accepted_rows: 0,
    rejected_rows: 0,
    blank_rows: 0,
    missing_thumbnail_rows: 0,
    rejection_reasons: {},
    rejected_sample: [],
    warnings: [],
  };
}

export function recordRejected(
  diagnostics: WinningSyncDiagnostics,
  row: number,
  reasons: string[]
): void {
  diagnostics.rejected_rows += 1;
  for (const reason of reasons) {
    diagnostics.rejection_reasons[reason] = (diagnostics.rejection_reasons[reason] || 0) + 1;
  }
  if (diagnostics.rejected_sample.length < 20) {
    diagnostics.rejected_sample.push({ row, reasons });
  }
}

/** RFC4180-style CSV parser that preserves original sheet row numbers and blank rows. */
export function parseCSVRows(text: string): CsvRow[] {
  const rows: CsvRow[] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let insideQuotes = false;
  let rowNumber = 1;

  const pushRow = () => {
    currentRow.push(currentCell.trim());
    rows.push({
      rowNumber,
      cells: currentRow,
      blank: currentRow.every((cell) => cell.length === 0),
    });
    rowNumber += 1;
    currentRow = [];
    currentCell = "";
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];
    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentCell += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === "," && !insideQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if ((char === "\r" || char === "\n") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") i++;
      pushRow();
    } else {
      currentCell += char;
    }
  }

  if (currentCell || currentRow.length > 0) pushRow();
  return rows;
}

export function decodeXmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function columnLetter(index: number): string {
  let n = Math.max(0, Math.floor(index)) + 1;
  let letters = "";
  while (n > 0) {
    const remainder = (n - 1) % 26;
    letters = String.fromCharCode(65 + remainder) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

export function sourceHash(parts: Array<string | Buffer>): string {
  const hash = createHash("sha256");
  for (const part of parts) hash.update(part);
  return hash.digest("hex");
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 15_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Google Sheets fetch timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function validateSheetConfig(id: string, gid: string): { id: string; gid: string } {
  const cleanId = id.trim();
  const cleanGid = gid.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(cleanId)) throw new Error("Invalid Google Sheet ID configuration");
  if (!/^\d+$/.test(cleanGid)) throw new Error("Invalid Google Sheet gid configuration");
  return { id: cleanId, gid: cleanGid };
}
