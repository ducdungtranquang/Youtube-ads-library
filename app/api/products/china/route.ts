import { NextRequest, NextResponse } from "next/server";
import {
  getChinaWinningProductsList,
} from "@/lib/services/china-winning-products-sheet";
import { ChinaProductSortOption } from "@/types/winning-product";
import { authorizeWinningRefresh, getWinningAccess } from "@/lib/winning-products-access";
import { syncMaterializedWinningCatalog } from "@/lib/services/winning-catalog-sync";
import {
  redactChinaProductForTeaser,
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
      const sync = await syncMaterializedWinningCatalog("china", { force: true });
      if (sync.status === "failed") throw new Error(sync.error || "catalog sync failed");
    }

    const authStartedAt = Date.now();
    const access = await getWinningAccess(request);
    authMs = Date.now() - authStartedAt;
    const q = searchParams.get("q") || searchParams.get("text") || "";
    const rawVnStatus = (searchParams.get("vnStatus") || "ALL").toUpperCase();
    const vnStatus = ["ALL", "NOT_IN_VN", "IN_VN"].includes(rawVnStatus)
      ? (rawVnStatus as "ALL" | "NOT_IN_VN" | "IN_VN")
      : "ALL";
    const rawSort = searchParams.get("sort") || "sales_desc";
    const sort: ChinaProductSortOption = [
      "sales_desc",
      "repurchase_desc",
      "price_asc",
      "price_desc",
      "date_desc",
    ].includes(rawSort)
      ? (rawSort as ChinaProductSortOption)
      : "sales_desc";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "24", 10);

    const catalogStartedAt = Date.now();
    const result = access.paid
      ? await getChinaWinningProductsList({
          q,
          vnStatus,
          sort,
          page: isNaN(page) ? 1 : page,
          limit: isNaN(limit) ? 24 : limit,
        })
      : await getChinaWinningProductsList({ page: 1, limit: WINNING_TEASER_LIMIT });
    catalogMs = Date.now() - catalogStartedAt;

    const data = access.paid
      ? result.items
      : result.items.slice(0, WINNING_TEASER_LIMIT).map((item) => redactChinaProductForTeaser(item));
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
    console.error("[ChinaWinningProductsAPI] Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Không thể tải danh sách sản phẩm Win Trung Quốc. Vui lòng thử lại sau.",
        data: [],
        pagination: { total: 0, page: 1, limit: 24, pages: 1 },
      },
      { status: 500, headers: WINNING_PRIVATE_CACHE_HEADERS }
    );
  }
}
