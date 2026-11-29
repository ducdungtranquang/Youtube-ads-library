import { NextRequest, NextResponse } from "next/server";
import {
  clearChinaWinningProductsCache,
  getAllChinaWinningProducts,
  getChinaWinningProductsList,
} from "@/lib/services/china-winning-products-sheet";
import { ChinaProductSortOption } from "@/types/winning-product";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const isRefresh =
      searchParams.get("refresh") === "1" ||
      searchParams.get("refresh") === "true" ||
      searchParams.get("clear") === "1" ||
      searchParams.get("clear") === "true";

    if (isRefresh) {
      clearChinaWinningProductsCache();
      await getAllChinaWinningProducts({ forceRefresh: true });
    }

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

    const result = await getChinaWinningProductsList({
      q,
      vnStatus,
      sort,
      page: isNaN(page) ? 1 : page,
      limit: isNaN(limit) ? 24 : limit,
    });

    return NextResponse.json(
      {
        success: true,
        data: result.items,
        pagination: result.pagination,
        stats: result.stats,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=0, s-maxage=900, stale-while-revalidate=1800",
        },
      }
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
      { status: 500 }
    );
  }
}

