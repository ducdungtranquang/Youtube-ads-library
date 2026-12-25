import { NextRequest, NextResponse } from "next/server";
import { authorizeWinningRefresh } from "@/lib/winning-products-access";
import { syncAllMaterializedWinningCatalogs, syncMaterializedWinningCatalog } from "@/lib/services/winning-catalog-sync";
import { WINNING_PRIVATE_CACHE_HEADERS } from "@/lib/winning-products-policy";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function cronAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const auth = request.headers.get("authorization") || "";
  return auth === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  const started = Date.now();
  if (!cronAuthorized(request)) {
    const admin = await authorizeWinningRefresh(request);
    if (!admin.authorized) {
      return NextResponse.json(
        { success: false, error: "unauthorized" },
        { status: 403, headers: WINNING_PRIVATE_CACHE_HEADERS }
      );
    }
  }
  const catalog = request.nextUrl.searchParams.get("catalog");
  const force = ["1", "true"].includes(request.nextUrl.searchParams.get("force") || "");
  const results =
    catalog === "main" || catalog === "china"
      ? [await syncMaterializedWinningCatalog(catalog, { force })]
      : await syncAllMaterializedWinningCatalogs({ force });
  const failed = results.some((r) => r.status === "failed");
  return NextResponse.json(
    { success: !failed, results, duration_ms: Date.now() - started },
    {
      status: failed ? 500 : 200,
      headers: {
        ...WINNING_PRIVATE_CACHE_HEADERS,
        "Server-Timing": `catalog_sync;dur=${Date.now() - started}`,
      },
    }
  );
}
