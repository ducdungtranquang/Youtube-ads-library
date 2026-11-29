import { NextRequest, NextResponse } from "next/server";
import { getAllSheetWinningProducts } from "@/lib/services/winning-products-sheet";
import { getAllChinaWinningProducts } from "@/lib/services/china-winning-products-sheet";

interface CheckWinItem {
  id: string;
  title?: string;
  product_kind?: "ads" | "china";
  library_url?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const items: CheckWinItem[] = Array.isArray(body?.items) ? body.items : [];

    if (items.length === 0) {
      return NextResponse.json({ success: true, statuses: {} });
    }

    const needAds = items.some((it) => it.product_kind !== "china");
    const needChina = items.some((it) => it.product_kind === "china");

    const [adsList, chinaList] = await Promise.all([
      needAds ? getAllSheetWinningProducts().catch(() => []) : Promise.resolve([]),
      needChina ? getAllChinaWinningProducts().catch(() => []) : Promise.resolve([]),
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

    return NextResponse.json({ success: true, statuses });
  } catch (error) {
    console.error("[CheckWinStatusAPI] Error:", error);
    return NextResponse.json(
      { success: false, statuses: {} },
      { status: 500 }
    );
  }
}

