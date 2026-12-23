import type { NextRequest } from "next/server";
import { ACCESS_TOKEN_COOKIE } from "@/lib/personalization";
import { getServerSessionUser } from "@/lib/supabase-server";
import { getSupabaseAdminClient, verifyAdminFromRequest } from "@/lib/admin-auth";
import { isAdminSubscriptionEnd, isSubscriptionExpired } from "@/lib/search-quota";
import {
  FixedWindowRateLimiter,
  isPaidWinningPlan,
  normalizeWinningAccessPlan,
  timingSafeTokenEqual,
  type WinningAccessPlan,
} from "@/lib/winning-products-policy";

export interface WinningAccess {
  plan: WinningAccessPlan;
  paid: boolean;
  userId: string | null;
  authenticated: boolean;
}

const FREE_ACCESS: WinningAccess = {
  plan: "free",
  paid: false,
  userId: null,
  authenticated: false,
};

function accessTokenFromRequest(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  return bearer || request.cookies.get(ACCESS_TOKEN_COOKIE)?.value || null;
}

async function readProfilePlan(
  userId: string,
  authenticatedSupabase: Awaited<ReturnType<typeof getServerSessionUser>>["supabase"]
): Promise<WinningAccessPlan> {
  const admin = getSupabaseAdminClient();
  const client = admin || authenticatedSupabase;
  if (!client) return "free";

  const { data, error } = await client
    .from("user_profiles")
    .select("subscription_plan, subscription_status, subscription_end")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) return "free";
  if (isAdminSubscriptionEnd(data.subscription_end)) return "ultra";
  const plan = normalizeWinningAccessPlan(data.subscription_plan || data.subscription_status);
  if (plan !== "free" && isSubscriptionExpired(data.subscription_end)) return "free";
  return plan;
}

/**
 * Server-side Winning Products entitlement. The browser quota state is never
 * trusted: the Supabase access token is verified and the plan is read from
 * user_profiles (service-role when configured, otherwise the user's RLS client).
 */
export async function getWinningAccess(request: NextRequest): Promise<WinningAccess> {
  const token = accessTokenFromRequest(request);
  if (!token) return FREE_ACCESS;
  const { user, supabase } = await getServerSessionUser(token);
  if (!user) return FREE_ACCESS;
  const plan = await readProfilePlan(user.id, supabase);
  return {
    plan,
    paid: isPaidWinningPlan(plan),
    userId: user.id,
    authenticated: true,
  };
}

const refreshAttemptLimiter = new FixedWindowRateLimiter(10, 60_000);
const refreshAuthorizedLimiter = new FixedWindowRateLimiter(3, 60_000);

function requestIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function authorizeWinningRefresh(request: NextRequest): Promise<{
  authorized: boolean;
  status: 200 | 401 | 403 | 429 | 503;
  error?: string;
  retryAfterSeconds?: number;
}> {
  const ip = requestIp(request);
  const attempt = refreshAttemptLimiter.check(`attempt:${ip}`);
  if (!attempt.allowed) {
    return {
      authorized: false,
      status: 429,
      error: "Quá nhiều yêu cầu refresh, vui lòng thử lại sau.",
      retryAfterSeconds: attempt.retryAfterSeconds,
    };
  }

  const expectedToken =
    process.env.WINNING_PRODUCTS_REFRESH_TOKEN?.trim() ||
    process.env.INTERNAL_API_TOKEN?.trim() ||
    null;
  const providedToken =
    request.headers.get("x-winning-refresh-token") ||
    request.headers.get("x-fb-internal-token");

  let authorized = timingSafeTokenEqual(providedToken, expectedToken);
  let identity = authorized ? "internal-token" : ip;

  if (!authorized) {
    const admin = await verifyAdminFromRequest(request);
    if (admin.authorized) {
      authorized = true;
      identity = admin.userId || ip;
    } else if (!expectedToken && admin.status === 500) {
      return {
        authorized: false,
        status: 503,
        error: "Refresh chưa được cấu hình WINNING_PRODUCTS_REFRESH_TOKEN/INTERNAL_API_TOKEN hoặc Supabase admin.",
      };
    }
  }

  if (!authorized) {
    return {
      authorized: false,
      status: 403,
      error: "Refresh Winning Products chỉ dành cho admin hoặc internal token.",
    };
  }

  const limited = refreshAuthorizedLimiter.check(`refresh:${identity}`);
  if (!limited.allowed) {
    return {
      authorized: false,
      status: 429,
      error: "Refresh đang bị giới hạn tần suất, vui lòng thử lại sau.",
      retryAfterSeconds: limited.retryAfterSeconds,
    };
  }

  return { authorized: true, status: 200 };
}
