import { NextRequest, NextResponse } from "next/server";
import { authorizeExport, createExportNdjsonResponse, xlsxResponse } from "@/lib/export-access";
import { AD_EXPORT_COLUMNS, adExportRow, buildXlsx, exportFilename } from "@/lib/export-excel";
import { resolveRouteSortBy } from "@/lib/ads-search-sort";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SEARCH_API_URL = (process.env.SEARCH_API_URL || "http://192.168.0.125:80").replace(/\/+$/, "");
const ALLOWED = [
  "text",
  "filter",
  "country",
  "industry",
  "is_active",
  "page_name",
  "domain",
  "date_from",
  "date_to",
  "estimated_spend",
  "scaling_level",
  "sort_by",
  "sort_order",
  "new_max_days",
];

async function collectAdsForExport(
  base: URLSearchParams,
  auth: { access: { paid: boolean; userId?: string | null }; limit: number },
  signal: AbortSignal,
  onProgress?: (current: number, target: number, percent: number, stage: string) => void
) {
  const ads: any[] = [];
  const seen = new Set<string>();
  const deadline = Date.now() + 50_000;
  const maxPages = Math.ceil(auth.limit / 30);
  let targetTotal = auth.limit;

  onProgress?.(0, targetTotal, 3, "Đang kết nối dữ liệu...");

  for (let page = 1; ads.length < auth.limit && page <= maxPages; page++) {
    if (signal.aborted) {
      throw new Error("Đã hủy xuất Excel.");
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;

    const params = new URLSearchParams(base);
    params.set("page", String(page));

    const timeoutSignal = AbortSignal.timeout(Math.min(15_000, remaining));
    const combinedSignal =
      typeof AbortSignal.any === "function"
        ? AbortSignal.any([signal, timeoutSignal])
        : timeoutSignal;

    const res = await fetch(`${SEARCH_API_URL}/api/ads/search?${params}`, {
      headers: {
        "x-fb-internal-token": process.env.INTERNAL_API_TOKEN || "fb-analyzer-secret-2026",
        ...(auth.access.userId ? { "x-user-id": auth.access.userId } : {}),
      },
      signal: combinedSignal,
      cache: "no-store",
    });

    if (!res.ok) throw new Error(`backend ${res.status}`);

    const data = await res.json();
    const batch = Array.isArray(data?.data) ? data.data : [];

    for (const ad of batch) {
      const id = String(
        ad.ad_archive_id || ad.archive_id || ad.ad_id || ad.id || ad._id || `${page}-${ads.length}`
      );
      if (!seen.has(id)) {
        seen.add(id);
        ads.push(ad);
        if (ads.length >= auth.limit) break;
      }
    }

    const total = Number(data?.pagination?.total);
    if (Number.isFinite(total) && total > 0) {
      targetTotal = Math.min(auth.limit, total);
    }

    const ratio = targetTotal > 0 ? ads.length / targetTotal : 1;
    const percent = Math.min(92, Math.max(5, Math.round(ratio * 90)));
    onProgress?.(ads.length, targetTotal, percent, `Đang tải dữ liệu (${ads.length}/${targetTotal})...`);

    if (!batch.length || (Number.isFinite(total) && ads.length >= total)) break;
  }

  return ads.slice(0, auth.limit);
}

export async function GET(request: NextRequest) {
  const auth = await authorizeExport(request);
  if (auth.error) return auth.error;

  const incoming = request.nextUrl.searchParams;
  const isStream = incoming.get("stream") === "1";
  const base = new URLSearchParams();
  for (const key of ALLOWED) {
    const v = incoming.get(key)?.trim();
    if (v) base.set(key, v.slice(0, key === "text" ? 100 : 200));
  }
  if (base.get("filter") === "new_ads" && !base.has("new_max_days")) {
    base.set("new_max_days", "5");
  }
  base.set("sort_by", resolveRouteSortBy(base));
  base.set("limit", "30");

  const label = base.get("text") || base.get("filter") || base.get("country") || "tat-ca";
  const filename = exportFilename("facebook-ads", label);

  if (isStream) {
    return createExportNdjsonResponse(request.signal, async (emit) => {
      const collected = await collectAdsForExport(
        base,
        auth,
        request.signal,
        (current, total, percent, stage) => {
          emit({ type: "progress", percent, current, total, stage });
        }
      );

      emit({
        type: "progress",
        percent: 96,
        current: collected.length,
        total: collected.length,
        stage: "Đang tạo file Excel...",
      });

      const rows = collected.map((ad) => adExportRow(ad, auth.access.paid));
      const buffer = buildXlsx({ name: "Facebook Ads", columns: AD_EXPORT_COLUMNS, rows });

      emit({
        type: "done",
        filename,
        count: rows.length,
        limit: auth.limit,
        base64: buffer.toString("base64"),
      });
    });
  }

  try {
    const collected = await collectAdsForExport(base, auth, request.signal);
    const rows = collected.map((ad) => adExportRow(ad, auth.access.paid));
    return xlsxResponse(
      buildXlsx({ name: "Facebook Ads", columns: AD_EXPORT_COLUMNS, rows }),
      filename,
      rows.length,
      auth.limit
    );
  } catch (e) {
    console.error("[ExportAds]", e);
    return NextResponse.json(
      { success: false, error: "Không xuất được Excel Ads, thử lại sau hoặc thu hẹp bộ lọc." },
      { status: 502, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
