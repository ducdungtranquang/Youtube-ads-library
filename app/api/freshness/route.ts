import { NextRequest, NextResponse } from "next/server";
import { serverRateLimiter } from "@/lib/server-rate-limiter";

// Mirror pattern route proxy search (app/api/search/facebook-ads/route.ts):
// backend lấy từ env SEARCH_API_URL, token nội bộ chỉ cầm phía server.
// Khác bản cũ (không cache, timeout 10s): chip độ tươi được gọi ở mọi
// lượt vào trang search nên nay cache trong bộ nhớ 10 phút theo kiểu
// stale-while-revalidate — hết hạn vẫn trả bản cũ ngay và refresh nền
// (single-flight), backend chậm/lỗi không còn chặn chip. Timeout gọi
// backend rút xuống 2.5s vì đây chỉ là metadata trang trí.
const SEARCH_API_URL = (process.env.SEARCH_API_URL || "http://192.168.0.125:80").replace(/\/+$/, "");
const INTERNAL_SECRET_HEADER = "x-fb-internal-token";
const INTERNAL_SECRET_VALUE = process.env.INTERNAL_API_TOKEN || "fb-analyzer-secret-2026";

const FRESHNESS_CACHE_TTL_MS = 10 * 60 * 1000;
const FRESHNESS_BACKEND_TIMEOUT_MS = 2500;
// CDN/browser cũng SWR: tươi 10 phút, sau đó dùng bản cũ tối đa 1 giờ
// trong lúc revalidate nền. Payload không chứa dữ liệu theo user.
const FRESHNESS_CACHE_CONTROL =
  "public, s-maxage=600, stale-while-revalidate=3600";
// Backend chưa deploy endpoint / lỗi -> trả null để chip tự ẩn, không
// hiện lỗi. Bản rỗng chỉ cache ngắn để backend hồi phục là chip hiện lại.
const EMPTY_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=300";
const EMPTY_FRESHNESS = { last_updated_at: null, new_ads_today: null };

type FreshnessPayload = {
  last_updated_at: number | null;
  new_ads_today: number | null;
};

// Cache module-level (theo instance). globalThis để các route bundle
// riêng trong cùng process vẫn chia sẻ một bản.
const globalFreshness = globalThis as unknown as {
  __freshnessCache?: { payload: FreshnessPayload; cachedAt: number } | null;
  __freshnessInFlight?: Promise<FreshnessPayload | null> | null;
};

async function fetchFreshnessFromBackend(): Promise<FreshnessPayload | null> {
  const res = await fetch(`${SEARCH_API_URL}/api/freshness`, {
    method: "GET",
    headers: {
      [INTERNAL_SECRET_HEADER]: INTERNAL_SECRET_VALUE,
    },
    signal: AbortSignal.timeout(FRESHNESS_BACKEND_TIMEOUT_MS),
    cache: "no-store",
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || typeof data !== "object") return null;
  const payload: FreshnessPayload = {
    last_updated_at: typeof data.last_updated_at === "number" ? data.last_updated_at : null,
    new_ads_today: typeof data.new_ads_today === "number" ? data.new_ads_today : null,
  };
  // Cả hai đều null = backend chưa có dữ liệu; coi như chưa cache được
  // để lần gọi sau thử lại thay vì giấu chip suốt 10 phút.
  if (payload.last_updated_at === null && payload.new_ads_today === null) return null;
  return payload;
}

/** Single-flight refresh: nhiều request cùng lúc chỉ gọi backend 1 lần. */
function refreshFreshness(): Promise<FreshnessPayload | null> {
  if (!globalFreshness.__freshnessInFlight) {
    globalFreshness.__freshnessInFlight = fetchFreshnessFromBackend()
      .then((payload) => {
        if (payload) {
          globalFreshness.__freshnessCache = { payload, cachedAt: Date.now() };
        }
        return payload;
      })
      .catch((error: any) => {
        console.warn("Freshness proxy fallback:", error?.message || "Proxy request failed");
        return null;
      })
      .finally(() => {
        globalFreshness.__freshnessInFlight = null;
      });
  }
  return globalFreshness.__freshnessInFlight;
}

export async function GET(request: NextRequest) {
  const rateLimitResult = serverRateLimiter.check(request, {
    prefix: "freshness",
    windowMs: 60 * 1000,
    maxRequests: 30,
  });
  if (!rateLimitResult.allowed) {
    return serverRateLimiter.createTooManyRequestsResponse(rateLimitResult);
  }

  const cached = globalFreshness.__freshnessCache ?? null;
  const isFresh = cached !== null && Date.now() - cached.cachedAt < FRESHNESS_CACHE_TTL_MS;

  let payload: FreshnessPayload;
  let cacheState: "HIT" | "STALE" | "MISS";
  if (isFresh) {
    payload = cached.payload;
    cacheState = "HIT";
  } else if (cached) {
    // Stale-while-revalidate: trả bản cũ ngay, refresh nền cho lần sau.
    // (Trên serverless refresh nền có thể bị cắt sau response; request
    // kế tiếp sẽ kích hoạt lại, bản stale vẫn được phục vụ.)
    payload = cached.payload;
    cacheState = "STALE";
    void refreshFreshness();
  } else {
    payload = (await refreshFreshness()) ?? EMPTY_FRESHNESS;
    cacheState = "MISS";
  }

  const hasData = payload.last_updated_at !== null || payload.new_ads_today !== null;
  const response = NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": hasData ? FRESHNESS_CACHE_CONTROL : EMPTY_CACHE_CONTROL,
      "X-Cache": cacheState,
    },
  });
  return serverRateLimiter.applyHeaders(response, rateLimitResult);
}
