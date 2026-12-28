import { NextRequest, NextResponse } from "next/server";
import { isSearchPrewarmAuthorized, runSearchPrewarm } from "@/lib/search-prewarm";

// Vercel Cron 16:05 UTC (23:05 Asia/Saigon, ngay sau analyzer FULL
// 23:00) — xem vercel.json. Response chỉ gồm số đếm, không lộ query
// hay dữ liệu ads.
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(request: NextRequest) {
  if (!isSearchPrewarmAuthorized(request.headers)) {
    return NextResponse.json(
      { success: false, error: "unauthorized" },
      { status: 403, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const result = await runSearchPrewarm();
  return NextResponse.json(
    {
      success: result.failed === 0,
      total: result.total,
      warmed: result.warmed,
      failed: result.failed,
      duration_ms: result.durationMs,
    },
    {
      status: result.failed === 0 ? 200 : 502,
      headers: { "Cache-Control": "private, no-store" },
    }
  );
}
