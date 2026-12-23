import { NextRequest, NextResponse } from "next/server";
import {
  getWinningProductDetail,
  getWinningProductsList,
} from "@/lib/services/winning-products-sheet";
import { getWinningAccess } from "@/lib/winning-products-access";
import {
  redactWinningProductForTeaser,
  WINNING_PRIVATE_CACHE_HEADERS,
} from "@/lib/winning-products-policy";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{
    domain: string;
  }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { domain } = await params;
    const url = request.nextUrl || new URL(request.url);
    const queryId = url.searchParams.get("id");
    const queryProductKey = url.searchParams.get("product_key");
    const queryTitle = url.searchParams.get("title");

    let rawTarget = queryId?.trim() || queryProductKey?.trim() || domain?.trim();
    if (!rawTarget) {
      return NextResponse.json(
        { success: false, message: "Missing product identifier (id or domain)." },
        { status: 400, headers: WINNING_PRIVATE_CACHE_HEADERS }
      );
    }

    try {
      rawTarget = decodeURIComponent(rawTarget).trim();
    } catch {}

    const [access, product] = await Promise.all([
      getWinningAccess(request),
      getWinningProductDetail(rawTarget, queryTitle || undefined),
    ]);

    if (!product) {
      return NextResponse.json(
        { success: false, message: `Không tìm thấy thông tin sản phẩm: ${rawTarget}` },
        { status: 404, headers: WINNING_PRIVATE_CACHE_HEADERS }
      );
    }

    if (!access.paid) {
      const teaser = await getWinningProductsList({ page: 1, limit: 1 });
      if (teaser.items[0]?.id !== product.id) {
        return NextResponse.json(
          {
            success: false,
            code: "UPGRADE_REQUIRED",
            message: "Chi tiết sản phẩm này dành cho gói Unlimited/Ultra.",
          },
          { status: 403, headers: WINNING_PRIVATE_CACHE_HEADERS }
        );
      }
      return NextResponse.json(
        {
          success: true,
          data: redactWinningProductForTeaser(product),
          access: { plan: access.plan, paid: false, teaser: true },
        },
        { status: 200, headers: WINNING_PRIVATE_CACHE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: product,
        access: { plan: access.plan, paid: true, teaser: false },
      },
      { status: 200, headers: WINNING_PRIVATE_CACHE_HEADERS }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi tải chi tiết sản phẩm";
    console.error("[WinningProductDetailAPI] Error:", error);
    return NextResponse.json(
      { success: false, message, error: message },
      { status: 500, headers: WINNING_PRIVATE_CACHE_HEADERS }
    );
  }
}
