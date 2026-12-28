import { NextRequest, NextResponse } from "next/server";
import { verifyAdminFromRequest } from "@/lib/admin-auth";
import { buildXlsx, exportFilename, type ExportCellValue, type ExportColumn } from "@/lib/export-excel";
import { xlsxResponse } from "@/lib/export-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface AdminExportBody {
  kind?: "users" | "keywords" | "payments";
  label?: string;
  rows?: ExportCellValue[][];
}

const COLUMNS_BY_KIND: Record<"users" | "keywords" | "payments", { sheet: string; columns: ExportColumn[] }> = {
  users: {
    sheet: "Khach hang",
    columns: [
      { header: "Email", width: 30 },
      { header: "Họ tên", width: 24 },
      { header: "Nguồn", width: 12 },
      { header: "Mã GT", width: 14 },
      { header: "Gói", width: 16 },
      { header: "Trạng thái", width: 20 },
      { header: "Ngày hết hạn", width: 16 },
      { header: "Còn lại (ngày)", width: 15 },
      { header: "Truy cập gần nhất", width: 20 },
      { header: "Tổng lượt search", width: 16 },
      { header: "Search hôm nay", width: 15 },
      { header: "Tổng thanh toán (VNĐ)", width: 22 },
      { header: "Số đơn", width: 10 },
      { header: "Ngày đăng ký", width: 16 },
    ],
  },
  keywords: {
    sheet: "Tu khoa hay search",
    columns: [
      { header: "STT", width: 8 },
      { header: "Từ khóa", width: 32 },
      { header: "Từ khóa chuẩn hóa", width: 32 },
      { header: "Lượt tìm", width: 12 },
      { header: "Số user tìm", width: 14 },
      { header: "Quốc gia", width: 20 },
      { header: "KQ trung bình", width: 16 },
      { header: "Tìm gần nhất", width: 20 },
    ],
  },
  payments: {
    sheet: "Giao dich",
    columns: [
      { header: "Mã đơn", width: 18 },
      { header: "Email", width: 30 },
      { header: "Gói", width: 14 },
      { header: "Số tiền (VNĐ)", width: 18 },
      { header: "Trạng thái", width: 14 },
      { header: "Mã GT", width: 14 },
      { header: "Ngày thanh toán", width: 20 },
      { header: "Ngày tạo", width: 20 },
    ],
  },
};

export async function POST(request: NextRequest) {
  const auth = await verifyAdminFromRequest(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: auth.error || "Forbidden" },
      { status: auth.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const body = (await request.json()) as AdminExportBody;
    const kind = body.kind;
    if (!kind || !(kind in COLUMNS_BY_KIND)) {
      return NextResponse.json({ error: "Loại export không hợp lệ." }, { status: 400 });
    }

    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 5000) : [];
    const spec = COLUMNS_BY_KIND[kind];
    const buffer = buildXlsx({
      name: spec.sheet,
      columns: spec.columns,
      rows,
    });
    const filename = exportFilename(`admin-${kind}`, body.label || "tat-ca");
    return xlsxResponse(buffer, filename, rows.length, rows.length);
  } catch (err) {
    console.error("[AdminExportAPI] Error:", err);
    return NextResponse.json({ error: "Không thể xuất file Excel." }, { status: 500 });
  }
}

