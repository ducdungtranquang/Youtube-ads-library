import { NextRequest, NextResponse } from "next/server";
import { getWinningAccess } from "@/lib/winning-products-access";
import { FixedWindowRateLimiter } from "@/lib/winning-products-policy";
import { exportDailyLimitForPlan, exportLimitForPlan } from "@/lib/export-excel";

const minuteLimiter = new FixedWindowRateLimiter(2, 60_000);
const dailyFree = new FixedWindowRateLimiter(exportDailyLimitForPlan(false), 24 * 60 * 60_000);
const dailyPaid = new FixedWindowRateLimiter(exportDailyLimitForPlan(true), 24 * 60 * 60_000);

export async function authorizeExport(request: NextRequest) {
  const access = await getWinningAccess(request);
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const identity = access.userId || `ip:${ip}`;
  const minute = minuteLimiter.check(identity);
  if (!minute.allowed) return { access, limit: exportLimitForPlan(access.paid), error: NextResponse.json({ success: false, error: "Xuất Excel quá nhanh, thử lại sau ít phút." }, { status: 429, headers: { "Retry-After": String(minute.retryAfterSeconds), "Cache-Control": "private, no-store" } }) };
  const daily = (access.paid ? dailyPaid : dailyFree).check(identity);
  if (!daily.allowed) return { access, limit: exportLimitForPlan(access.paid), error: NextResponse.json({ success: false, error: access.paid ? "Đã đạt giới hạn 20 lượt xuất Excel/ngày." : "Free chỉ xuất 3 lượt/ngày, mỗi lượt tối đa 20 dòng. Nâng cấp Unlimited để xuất 500 dòng/lượt." }, { status: 429, headers: { "Retry-After": String(daily.retryAfterSeconds), "Cache-Control": "private, no-store" } }) };
  return { access, limit: exportLimitForPlan(access.paid), error: null };
}

export function xlsxResponse(buffer: Buffer, filename: string, count: number, limit: number) {
  return new NextResponse(new Uint8Array(buffer), { status: 200, headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Export-Count": String(count), "X-Export-Limit": String(limit),
  }});
}
