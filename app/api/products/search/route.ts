import { NextRequest, NextResponse } from "next/server";
import {
  getWinningProductsList,
} from "@/lib/services/winning-products-sheet";
import { WinningProductSortOption } from "@/types/winning-product";
import { authorizeWinningRefresh, getWinningAccess } from "@/lib/winning-products-access";
import { syncMaterializedWinningCatalog } from "@/lib/services/winning-catalog-sync";
import {
  redactWinningProductForTeaser,
  WINNING_TEASER_LIMIT,
  WINNING_PRIVATE_CACHE_HEADERS,
} from "@/lib/winning-products-policy";

export const dynamic = "force-dynamic";

function isRefreshRequest(params: URLSearchParams): boolean {
  return ["refresh", "clear"].some((key) => ["1", "true"].includes(params.get(key) || ""));
}

export async function GET(request: NextRequest) {
  const requestStartedAt = Date.now();
  let authMs = 0;
  let catalogMs = 0;
  try {
    const searchParams = request.nextUrl.searchParams;
    if (isRefreshRequest(searchParams)) {
      const auth = await authorizeWinningRefresh(request);
      if (!auth.authorized) {
        return NextResponse.json(
          { success: false, message: auth.error, error: auth.error, data: [] },
          {
            status: auth.status,
            headers: {
              ...WINNING_PRIVATE_CACHE_HEADERS,
              ...(auth.retryAfterSeconds
                ? { "Retry-After": String(auth.retryAfterSeconds) }
                : {}),
            },
          }
        );
      }
      // Single-flight force refresh; stale cache is preserved on failure.
      // Admin refresh also waits for full image validation so the next
      // list/pagination/teaser are exact, not client-hidden approximations.
      const sync = await syncMaterializedWinningCatalog("main", { force: true });
      if (sync.status === "failed") throw new Error(sync.error || "catalog sync failed");
    }

    const authStartedAt = Date.now();
    const access = await getWinningAccess(request);
    authMs = Date.now() - authStartedAt;
    const q = searchParams.get("q") || searchParams.get("text") || "";
    const rawMarket = searchParams.get("market") || searchParams.get("country") || "ALL";
    const market = rawMarket.toUpperCase() as "ALL" | "VN" | "TH" | "LA" | "GLOBAL";
    const rawPlatform = searchParams.get("platform") || "ALL";
    const platform = rawPlatform.toUpperCase() as "ALL" | "LANDING" | "MESSENGER" | "WHATSAPP";
    const rawSort = searchParams.get("sort") || "date_desc";
    const sort: WinningProductSortOption = [
      "date_desc",
      "date_asc",
      "price_desc",
      "price_asc",
      "ads_desc",
    ].includes(rawSort)
      ? (rawSort as WinningProductSortOption)
      : "date_desc";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "24", 10);

    // Free/unauthenticated: a fixed deterministic teaser slice. Query/filter/page
    // parameters are ignored so the catalog cannot be enumerated one item at a time.
    const catalogStartedAt = Date.now();
    const result = access.paid
      ? await getWinningProductsList({
          q,
          market: ["ALL", "VN", "TH", "LA", "GLOBAL"].includes(market) ? market : "ALL",
          platform: ["ALL", "LANDING", "MESSENGER", "WHATSAPP"].includes(platform)
            ? platform
            : "ALL",
          sort,
          page: isNaN(page) ? 1 : page,
          limit: isNaN(limit) ? 24 : limit,
        })
      : await getWinningProductsList({ page: 1, limit: WINNING_TEASER_LIMIT });
    catalogMs = Date.now() - catalogStartedAt;

    const data = access.paid
      ? result.items
      : result.items.slice(0, WINNING_TEASER_LIMIT).map((item) => redactWinningProductForTeaser(item));
    const pagination = access.paid
      ? result.pagination
      : { total: result.stats.total, page: 1, limit: WINNING_TEASER_LIMIT, pages: 1 };

    return NextResponse.json(
      {
        success: true,
        data,
        pagination,
        stats: result.stats,
        access: { plan: access.plan, paid: access.paid, teaser: !access.paid, teaser_limit: access.paid ? null : WINNING_TEASER_LIMIT },
        meta: result.meta,
      },
      { status: 200, headers: { ...WINNING_PRIVATE_CACHE_HEADERS, "Server-Timing": `auth;dur=${authMs}, catalog;dur=${catalogMs}, total;dur=${Date.now() - requestStartedAt}` } }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Lỗi tải danh sách Winning Products từ Google Sheets";
    console.error("[WinningProductsSearchAPI] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message,
        error: message,
        data: [],
        pagination: { total: 0, page: 1, limit: 24, pages: 1 },
      },
      { status: 500, headers: WINNING_PRIVATE_CACHE_HEADERS }
    );
  }
}
