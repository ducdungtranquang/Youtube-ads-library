import { NextRequest, NextResponse } from "next/server";
import { authorizeExport, createExportNdjsonResponse, xlsxResponse } from "@/lib/export-access";
import {
  buildXlsx,
  chinaExportRow,
  CHINA_EXPORT_COLUMNS,
  exportFilename,
  winningExportRow,
  WINNING_EXPORT_COLUMNS,
} from "@/lib/export-excel";
import { getWinningProductsList } from "@/lib/services/winning-products-sheet";
import { getChinaWinningProductsList } from "@/lib/services/china-winning-products-sheet";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function buildWinningWorkbook(
  request: NextRequest,
  auth: { access: { paid: boolean }; limit: number },
  onProgress?: (percent: number, current: number, total: number, stage: string) => void
) {
  const p = request.nextUrl.searchParams;
  const type = p.get("type") === "china" ? "china" : "main";
  const q = (p.get("q") || "").slice(0, 100);

  onProgress?.(15, 0, auth.limit, "Đang đọc dữ liệu sản phẩm...");

  if (type === "china") {
    const vnStatus = ["ALL", "NOT_IN_VN", "IN_VN"].includes(p.get("vnStatus") || "")
      ? (p.get("vnStatus") as any)
      : "ALL";
    const sort = ["sales_desc", "repurchase_desc", "price_asc", "price_desc", "date_desc"].includes(
      p.get("sort") || ""
    )
      ? (p.get("sort") as any)
      : "sales_desc";
    const result = await getChinaWinningProductsList({
      q,
      vnStatus,
      sort,
      page: 1,
      limit: auth.limit,
      exportMode: true,
    });
    const slice = result.items.slice(0, auth.limit);
    onProgress?.(75, slice.length, slice.length, "Đang tạo file Excel...");
    const rows = slice.map((x) => chinaExportRow(x, auth.access.paid));
    return {
      buffer: buildXlsx({ name: "Winning China", columns: CHINA_EXPORT_COLUMNS, rows }),
      filename: exportFilename("winning-china", q || vnStatus),
      count: rows.length,
    };
  }

  const market = ["ALL", "VN", "TH", "LA", "GLOBAL"].includes(p.get("market") || "")
    ? (p.get("market") as any)
    : "ALL";
  const platform = ["ALL", "LANDING", "MESSENGER", "WHATSAPP"].includes(p.get("platform") || "")
    ? (p.get("platform") as any)
    : "ALL";
  const sort = ["date_desc", "date_asc", "price_desc", "price_asc", "ads_desc"].includes(
    p.get("sort") || ""
  )
    ? (p.get("sort") as any)
    : "date_desc";

  const result = await getWinningProductsList({
    q,
    market,
    platform,
    sort,
    page: 1,
    limit: auth.limit,
    exportMode: true,
  });
  const slice = result.items.slice(0, auth.limit);
  onProgress?.(75, slice.length, slice.length, "Đang tạo file Excel...");
  const rows = slice.map((x) => winningExportRow(x, auth.access.paid));
  return {
    buffer: buildXlsx({ name: "Winning Products", columns: WINNING_EXPORT_COLUMNS, rows }),
    filename: exportFilename("winning-products", q || market),
    count: rows.length,
  };
}

export async function GET(request: NextRequest) {
  const auth = await authorizeExport(request);
  if (auth.error) return auth.error;

  const isStream = request.nextUrl.searchParams.get("stream") === "1";

  if (isStream) {
    return createExportNdjsonResponse(request.signal, async (emit) => {
      const { buffer, filename, count } = await buildWinningWorkbook(
        request,
        auth,
        (percent, current, total, stage) => {
          emit({ type: "progress", percent, current, total, stage });
        }
      );

      emit({
        type: "done",
        filename,
        count,
        limit: auth.limit,
        base64: buffer.toString("base64"),
      });
    });
  }

  try {
    const { buffer, filename, count } = await buildWinningWorkbook(request, auth);
    return xlsxResponse(buffer, filename, count, auth.limit);
  } catch (e) {
    console.error("[ExportWinning]", e);
    return NextResponse.json(
      { success: false, error: "Không xuất được Excel Winning Products, thử lại sau." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
