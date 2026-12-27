import { NextRequest, NextResponse } from "next/server";
import { authorizeExport, xlsxResponse } from "@/lib/export-access";
import { buildXlsx, chinaExportRow, CHINA_EXPORT_COLUMNS, exportFilename, winningExportRow, WINNING_EXPORT_COLUMNS } from "@/lib/export-excel";
import { getWinningProductsList } from "@/lib/services/winning-products-sheet";
import { getChinaWinningProductsList } from "@/lib/services/china-winning-products-sheet";
export const dynamic = "force-dynamic"; export const maxDuration = 60;
export async function GET(request: NextRequest) {
  const auth = await authorizeExport(request); if (auth.error) return auth.error;
  const p = request.nextUrl.searchParams; const type = p.get("type") === "china" ? "china" : "main"; const q = (p.get("q") || "").slice(0, 100);
  try {
    if (type === "china") {
      const vnStatus = ["ALL", "NOT_IN_VN", "IN_VN"].includes(p.get("vnStatus") || "") ? p.get("vnStatus") as any : "ALL";
      const sort = ["sales_desc", "repurchase_desc", "price_asc", "price_desc", "date_desc"].includes(p.get("sort") || "") ? p.get("sort") as any : "sales_desc";
      const result = await getChinaWinningProductsList({ q, vnStatus, sort, page: 1, limit: auth.limit, exportMode: true });
      const rows = result.items.slice(0, auth.limit).map(x => chinaExportRow(x, auth.access.paid));
      return xlsxResponse(buildXlsx({ name: "Winning China", columns: CHINA_EXPORT_COLUMNS, rows }), exportFilename("winning-china", q || vnStatus), rows.length, auth.limit);
    }
    const market = ["ALL", "VN", "TH", "LA", "GLOBAL"].includes(p.get("market") || "") ? p.get("market") as any : "ALL";
    const platform = ["ALL", "LANDING", "MESSENGER", "WHATSAPP"].includes(p.get("platform") || "") ? p.get("platform") as any : "ALL";
    const sort = ["date_desc", "date_asc", "price_desc", "price_asc", "ads_desc"].includes(p.get("sort") || "") ? p.get("sort") as any : "date_desc";
    const result = await getWinningProductsList({ q, market, platform, sort, page: 1, limit: auth.limit, exportMode: true });
    const rows = result.items.slice(0, auth.limit).map(x => winningExportRow(x, auth.access.paid));
    return xlsxResponse(buildXlsx({ name: "Winning Products", columns: WINNING_EXPORT_COLUMNS, rows }), exportFilename("winning-products", q || market), rows.length, auth.limit);
  } catch (e) { console.error("[ExportWinning]", e); return NextResponse.json({ success: false, error: "Không xuất được Excel Winning Products, thử lại sau." }, { status: 500, headers: { "Cache-Control": "private, no-store" } }); }
}
