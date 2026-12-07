import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/admin-auth";
import { ACCESS_TOKEN_COOKIE } from "@/lib/personalization";
import { getServerSessionUser } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const supabaseAdmin = getSupabaseAdminClient();
    if (!supabaseAdmin) {
      return NextResponse.json({ ok: false }, { status: 200 });
    }

    const authHeader = request.headers.get("Authorization");
    const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    const accessToken = bearerToken || request.cookies.get(ACCESS_TOKEN_COOKIE)?.value || null;
    if (!accessToken) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }

    const { user } = await getServerSessionUser(accessToken);
    if (!user) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }

    let path: string | null = null;
    try {
      const body = await request.json();
      if (typeof body?.path === "string" && body.path.trim()) {
        path = body.path.trim().slice(0, 120);
      }
    } catch {
      // ignore empty body
    }

    const nowIso = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("user_profiles")
      .update({
        last_seen_at: nowIso,
        last_seen_path: path,
        updated_at: nowIso,
      })
      .eq("id", user.id);

    if (error) {
      // Fallback silently if last_seen_at / last_seen_path columns haven't been migrated yet
      const errMsg = `${error.code || ""} ${error.message || ""}`.toLowerCase();
      if (
        error.code === "42703" ||
        error.code === "PGRST204" ||
        errMsg.includes("column") ||
        errMsg.includes("schema cache")
      ) {
        return NextResponse.json({ ok: true, migrated: false });
      }
    }

    return NextResponse.json({ ok: true, lastSeenAt: nowIso });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

