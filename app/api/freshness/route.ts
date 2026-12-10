import { NextRequest, NextResponse } from "next/server";
import { serverRateLimiter } from "@/lib/server-rate-limiter";

// Mirror pattern route proxy search (app/api/search/facebook-ads/route.ts):
// backend lấy từ env SEARCH_API_URL, token nội bộ chỉ cầm phía server,
// KHÔNG cache (độ tươi phải luôn mới — khác route search cache 10 giờ).
const SEARCH_API_URL = (process.env.SEARCH_API_URL || "http://192.168.0.125:80").replace(/\/+$/, "");
const INTERNAL_SECRET_HEADER = "x-fb-internal-token";
const INTERNAL_SECRET_VALUE = process.env.INTERNAL_API_TOKEN || "fb-analyzer-secret-2026";

// Backend chưa deploy endpoint / lỗi -> trả null để chip tự ẩn, không hiện lỗi.
const EMPTY_FRESHNESS = { last_updated_at: null, new_ads_today: null };

export async function GET(request: NextRequest) {
  try {
    const rateLimitResult = serverRateLimiter.check(request, {
      prefix: "freshness",
      windowMs: 60 * 1000,
      maxRequests: 30,
    });
    if (!rateLimitResult.allowed) {
      return serverRateLimiter.createTooManyRequestsResponse(rateLimitResult);
    }

    const timeoutMs = Number(process.env.BACKEND_TIMEOUT_MS) || 10000;
    const res = await fetch(`${SEARCH_API_URL}/api/freshness`, {
      method: "GET",
      headers: {
        [INTERNAL_SECRET_HEADER]: INTERNAL_SECRET_VALUE,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    const data = await res.json().catch(() => null);
    const payload =
      res.ok && data && typeof data === "object"
        ? {
            last_updated_at: typeof data.last_updated_at === "number" ? data.last_updated_at : null,
            new_ads_today: typeof data.new_ads_today === "number" ? data.new_ads_today : null,
          }
        : EMPTY_FRESHNESS;

    const response = NextResponse.json(payload, { status: 200 });
    return serverRateLimiter.applyHeaders(response, rateLimitResult);
  } catch (error: any) {
    console.warn("Freshness proxy fallback:", error?.message || "Proxy request failed");
    return NextResponse.json(EMPTY_FRESHNESS, { status: 200 });
  }
}
