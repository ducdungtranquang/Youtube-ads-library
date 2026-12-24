import { NextRequest, NextResponse } from "next/server";
import { getVisibleSheetWinningProducts } from "@/lib/services/winning-products-sheet";
import { getVisibleChinaWinningProducts } from "@/lib/services/china-winning-products-sheet";
import { getWinningAccess } from "@/lib/winning-products-access";
import { WINNING_PRIVATE_CACHE_HEADERS } from "@/lib/winning-products-policy";

export const dynamic = "force-dynamic";

interface CheckWinItem {
  id: string;
  title?: string;
  product_kind?: "ads" | "china";
  library_url?: string;
}

export async function POST(request: NextRequest) {
  try {
    const access = await getWinningAccess(request);
    if (!access.authenticated) {
      return NextResponse.json(
        { success: false, code: "UNAUTHORIZED", message: "Vui lòng đăng nhập.", statuses: {} },
        { status: 401, headers: WINNING_PRIVATE_CACHE_HEADERS }
      );
    }
    const body = await request.json();
    const items: CheckWinItem[] = (Array.isArray(body?.items) ? body.items : []).slice(0, 100);

    if (items.length === 0) {
      return NextResponse.json(
        { success: true, statuses: {} },
        { headers: WINNING_PRIVATE_CACHE_HEADERS }
      );
    }

    const needAds = items.some((it) => it.product_kind !== "china");
    const needChina = items.some((it) => it.product_kind === "china");

    const [adsList, chinaList] = await Promise.all([
      needAds
        ? getVisibleSheetWinningProducts().then((r) => r.items).catch(() => [])
        : Promise.resolve([]),
      needChina
        ? getVisibleChinaWinningProducts().then((r) => r.items).catch(() => [])
        : Promise.resolve([]),
    ]);

    const activeAdsTitles = new Set(
      adsList.map((p) => (p.title || "").trim().toLowerCase()).filter(Boolean)
    );
    const activeAdsUrls = new Set(
      adsList.map((p) => (p.library_url || "").trim().toLowerCase()).filter(Boolean)
    );
    const activeChinaTitles = new Set(
      chinaList.map((p) => (p.title || "").trim().toLowerCase()).filter(Boolean)
    );

    const statuses: Record<string, "active" | "expired"> = {};

    for (const item of items) {
      if (!item?.id) continue;
      const normTitle = (item.title || "").trim().toLowerCase();
      const normUrl = (item.library_url || "").trim().toLowerCase();

      if (item.product_kind === "china") {
        // Nếu sheet TQ tải lỗi rỗng hoàn toàn thì tránh đánh dấu nhầm toàn bộ hết win
        if (chinaList.length === 0) {
          statuses[item.id] = "active";
        } else {
          statuses[item.id] = activeChinaTitles.has(normTitle) ? "active" : "expired";
        }
      } else {
        if (adsList.length === 0) {
          statuses[item.id] = "active";
        } else {
          const exists =
            (normTitle && activeAdsTitles.has(normTitle)) ||
            (normUrl && activeAdsUrls.has(normUrl));
          statuses[item.id] = exists ? "active" : "expired";
        }
      }
    }

    return NextResponse.json(
      { success: true, statuses },
      { headers: WINNING_PRIVATE_CACHE_HEADERS }
    );
  } catch (error) {
    console.error("[CheckWinStatusAPI] Error:", error);
    return NextResponse.json(
      { success: false, statuses: {} },
      { status: 500, headers: WINNING_PRIVATE_CACHE_HEADERS }
    );
  }
}

