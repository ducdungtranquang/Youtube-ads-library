import { NextRequest, NextResponse } from "next/server";
import { facebookAdsCache } from "@/lib/cache/facebook-ads-cache";
import { serverRateLimiter } from "@/lib/server-rate-limiter";
import { getServerSessionUser } from "@/lib/supabase-server";
import { ACCESS_TOKEN_COOKIE } from "@/lib/personalization";
import { clampSearchPage, resolveRouteSortBy, resolveSearchCacheTtlMs } from "@/lib/ads-search-sort";

const SEARCH_API_URL = (process.env.SEARCH_API_URL || "http://192.168.0.125:80").replace(/\/+$/, "");
const INTERNAL_SECRET_HEADER = "x-fb-internal-token";
const INTERNAL_SECRET_VALUE = process.env.INTERNAL_API_TOKEN || "fb-analyzer-secret-2026";

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URLSearchParams(request.nextUrl.searchParams);

    // 🛡️ Rate limit: Giới hạn tối đa 35 lượt tìm kiếm / phút / IP để chống crawl
    const rateLimitResult = serverRateLimiter.check(request, {
      prefix: "fb-ads-search",
      windowMs: 60 * 1000,
      maxRequests: 35,
    });
    if (!rateLimitResult.allowed) {
      return serverRateLimiter.createTooManyRequestsResponse(rateLimitResult);
    }

    // 🔒 Bắt buộc giới hạn tối đa 30 items / trang (limit <= 30)
    const rawLimit = parseInt(searchParams.get("limit") || "30", 10);
    const safeLimit = Math.min(Math.max(rawLimit || 30, 1), 30);
    searchParams.set("limit", String(safeLimit));

    // 🔒 Chống crawl: Giới hạn số trang duyệt tối đa 333 trang (333 x 30 = 9.990,
    // vẫn trong max_result_window 10.000 của Elasticsearch). Trang vượt trần được
    // kẹp về 333 thay vì âm thầm quay về trang 1; trang không hợp lệ/< 1 về trang 1.
    const rawPage = parseInt(searchParams.get("page") || "1", 10);
    const safePage = clampSearchPage(rawPage);
    searchParams.set("page", String(safePage));

    // 🔒 Giới hạn độ dài từ khóa tối đa 100 ký tự để chống DoS và lỗi regex
    const rawText = searchParams.get("text");
    if (rawText) {
      const safeText = rawText.trim().slice(0, 100);
      if (safeText) {
        searchParams.set("text", safeText);
      } else {
        searchParams.delete("text");
      }
    }

    // 📅 Làm sạch date_from và date_to: Chỉ gửi ISO YYYY-MM-DD hợp lệ, loại bỏ triệt để chuỗi rỗng/null
    const rawDateFrom = searchParams.get("date_from")?.trim();
    if (rawDateFrom && rawDateFrom !== "" && rawDateFrom !== "null" && rawDateFrom !== "undefined") {
      searchParams.set("date_from", rawDateFrom);
    } else {
      searchParams.delete("date_from");
    }

    const rawDateTo = searchParams.get("date_to")?.trim();
    if (rawDateTo && rawDateTo !== "" && rawDateTo !== "null" && rawDateTo !== "undefined") {
      searchParams.set("date_to", rawDateTo);
    } else {
      searchParams.delete("date_to");
    }

    // ⚡ Mở rộng phạm vi Ads mới lên: Chạy <= 5 ngày (khoảng 3 - 5 ngày)
    if (searchParams.get("filter") === "new_ads" && !searchParams.has("new_max_days")) {
      searchParams.set("new_max_days", "5");
    }

    // 🎯 Chuẩn hóa sort_by trước khi tạo cache key (cache key gồm sort_by
    // nên relevance/start_date/trending_score/scaling_score không dùng
    // chung entry): explicit được tôn trọng, score legacy -> relevance;
    // thiếu sort thì có từ khóa (text) -> relevance (thắng preset), không
    // từ khóa + preset weekly_winner/ready_to_scale ->
    // trending_score/scaling_score, còn lại -> start_date như hành vi cũ.
    // (Trước đây thiếu sort + preset bị ép start_date nên preset xếp theo
    // ngày bắt đầu thay vì điểm bứt phá/scaling.)
    searchParams.set("sort_by", resolveRouteSortBy(searchParams));

    // ⚡ Kiểm tra Cache tại tầng Next.js: search thường 10 giờ như cũ,
    // preset neo cohort dữ liệu 30 phút (xem resolveSearchCacheTtlMs) để
    // sau FULL response preset anchor cũ không bị giữ sai quá lâu. Route
    // không biết anchor trước khi gọi backend nên cache key không chứa
    // anchor; TTL ngắn là đánh đổi có chủ ý, chỉ áp cho preset.
    const cacheTtlMs = resolveSearchCacheTtlMs(searchParams);
    const cacheKey = facebookAdsCache.createSearchKey(searchParams);
    const cachedEntry = await facebookAdsCache.get<any>(cacheKey);

    if (cachedEntry) {
      const response = NextResponse.json(
        {
          ...cachedEntry.data,
          cached: true,
          cached_at: cachedEntry.cachedAt,
          expires_at: cachedEntry.expiresAt,
        },
        {
          status: 200,
          headers: {
            "X-Cache": "HIT",
            "X-Cache-Expires-At": new Date(cachedEntry.expiresAt).toISOString(),
          },
        }
      );
      return serverRateLimiter.applyHeaders(response, rateLimitResult);
    }

    // 🌐 Cache MISS -> Chuyển tiếp request sang Backend Search API
    const authHeader = request.headers.get("Authorization");
    const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    const accessToken = bearerToken || request.cookies.get(ACCESS_TOKEN_COOKIE)?.value || null;
    const { user } = await getServerSessionUser(accessToken);

    const queryString = searchParams.toString();
    const targetUrl = `${SEARCH_API_URL}/api/ads/search${queryString ? `?${queryString}` : ""}`;

    const backendHeaders: Record<string, string> = {
      [INTERNAL_SECRET_HEADER]: INTERNAL_SECRET_VALUE,
    };
    if (user?.id) {
      backendHeaders["x-user-id"] = user.id;
    }

    const timeoutMs = Number(process.env.BACKEND_TIMEOUT_MS) || 60000; // 60 giây timeout
    const res = await fetch(targetUrl, {
      method: "GET",
      headers: backendHeaders,
      signal: AbortSignal.timeout(timeoutMs),
    });

    const data = await res.json().catch(() => ({ success: false, error: "Invalid proxy response" }));

    // Chỉ lưu vào Cache khi Backend trả về thành công 200 và success === true
    if (res.status === 200 && data?.success) {
      await facebookAdsCache.set(cacheKey, data, cacheTtlMs);
    }

    // Nếu Backend trả về lỗi (404/500 do từ khóa không tồn tại hoặc lỗi Mongo), fallback an toàn về empty results (total: 0)
    if (!res.ok) {
      const emptyFallback = {
        success: true,
        data: [],
        pagination: { total: 0, page: safePage, limit: safeLimit, pages: 1 },
        message: data?.message || "Không tìm thấy quảng cáo nào phù hợp",
      };
      return NextResponse.json(emptyFallback, { status: 200 });
    }

    const response = NextResponse.json(data, {
      status: res.status,
      headers: {
        "X-Cache": "MISS",
      },
    });
    return serverRateLimiter.applyHeaders(response, rateLimitResult);
  } catch (error: any) {
    const isTimeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    const errorMessage = isTimeout
      ? `Hết thời gian chờ phản hồi từ máy chủ phân tích (> 60s). Vui lòng thử lại với từ khóa ngắn hơn.`
      : `Lỗi kết nối Backend Search: ${error?.message || "Proxy request failed"}`;

    console.warn("Facebook ads proxy fallback on error:", errorMessage);
    // Trả về empty result khi lỗi kết nối để đảm bảo Empty State hiển thị thay vì sập giao diện
    return NextResponse.json(
      {
        success: true,
        data: [],
        pagination: { total: 0, page: 1, limit: 30, pages: 1 },
        error: errorMessage,
        message: errorMessage,
      },
      { status: 200 }
    );
  }
}
