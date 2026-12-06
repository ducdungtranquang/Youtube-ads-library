import { NextRequest } from "next/server";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { ACCESS_TOKEN_COOKIE } from "./personalization";
import { getServerSessionUser } from "./supabase-server";
import { isAdminSubscriptionEnd } from "./search-quota";

export { isAdminSubscriptionEnd };

export function getSupabaseAdminClient(): SupabaseClient | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) return null;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function verifyAdminFromRequest(request: NextRequest): Promise<{
  authorized: boolean;
  status: 200 | 401 | 403 | 500;
  error?: string;
  userId?: string;
  email?: string | null;
  supabaseAdmin?: SupabaseClient;
}> {
  const supabaseAdmin = getSupabaseAdminClient();
  if (!supabaseAdmin) {
    return {
      authorized: false,
      status: 500,
      error: "Supabase admin client chưa được cấu hình",
    };
  }

  const authHeader = request.headers.get("Authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const accessToken = bearerToken || request.cookies.get(ACCESS_TOKEN_COOKIE)?.value || null;

  if (!accessToken) {
    return {
      authorized: false,
      status: 401,
      error: "Vui lòng đăng nhập để truy cập trang quản trị",
    };
  }

  const { user } = await getServerSessionUser(accessToken);
  if (!user) {
    return {
      authorized: false,
      status: 401,
      error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn",
    };
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from("user_profiles")
    .select("id, subscription_end")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return {
      authorized: false,
      status: 500,
      error: "Không thể kiểm tra quyền quản trị",
    };
  }

  if (!isAdminSubscriptionEnd(profile?.subscription_end)) {
    return {
      authorized: false,
      status: 403,
      error: "Tài khoản không có quyền truy cập trang Admin (yêu cầu gói đến năm 2099)",
    };
  }

  return {
    authorized: true,
    status: 200,
    userId: user.id,
    email: user.email ?? null,
    supabaseAdmin,
  };
}
