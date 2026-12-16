import { NextRequest, NextResponse } from "next/server";
import { getServerSessionUser } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const STRIPPED_BODY_KEYS = ["userId", "user_id", "plan", "chat_id"] as const;

type AllowedMethod = "GET" | "POST" | "PATCH" | "DELETE";

interface RouteMatch {
  pattern: string;
  upstreamPath: string;
  allowQuery: boolean;
  allowBody: boolean;
  isRunTrigger: boolean;
}

function jsonError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    }
  );
}

function matchAllowlist(method: AllowedMethod, segments: string[]): RouteMatch | null {
  const [s0, s1, s2] = segments;

  if (segments.length === 1) {
    if (s0 === "meta" && method === "GET") {
      return { pattern: "meta", upstreamPath: "/api/scan/meta", allowQuery: false, allowBody: false, isRunTrigger: false };
    }
    if (s0 === "quota" && method === "GET") {
      return { pattern: "quota", upstreamPath: "/api/scan/quota", allowQuery: false, allowBody: false, isRunTrigger: false };
    }
    if (s0 === "sets" && (method === "GET" || method === "POST")) {
      return { pattern: "sets", upstreamPath: "/api/scan/sets", allowQuery: false, allowBody: method === "POST", isRunTrigger: false };
    }
    return null;
  }

  if (segments.length === 2) {
    if (s0 === "sets" && ID_PATTERN.test(s1) && (method === "GET" || method === "PATCH" || method === "DELETE")) {
      return {
        pattern: "sets/:id",
        upstreamPath: `/api/scan/sets/${encodeURIComponent(s1)}`,
        allowQuery: false,
        allowBody: method === "PATCH",
        isRunTrigger: false,
      };
    }
    if (s0 === "runs" && ID_PATTERN.test(s1) && method === "GET") {
      return {
        pattern: "runs/:id",
        upstreamPath: `/api/scan/runs/${encodeURIComponent(s1)}`,
        allowQuery: false,
        allowBody: false,
        isRunTrigger: false,
      };
    }
    return null;
  }

  if (segments.length === 3 && s0 === "sets" && ID_PATTERN.test(s1)) {
    if (s2 === "run" && method === "POST") {
      return {
        pattern: "sets/:id/run",
        upstreamPath: `/api/scan/sets/${encodeURIComponent(s1)}/run`,
        allowQuery: false,
        allowBody: true,
        isRunTrigger: true,
      };
    }
    if (s2 === "runs" && method === "GET") {
      return {
        pattern: "sets/:id/runs",
        upstreamPath: `/api/scan/sets/${encodeURIComponent(s1)}/runs`,
        allowQuery: true,
        allowBody: false,
        isRunTrigger: false,
      };
    }
  }

  return null;
}

function getBearerToken(request: NextRequest): string | null {
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token || null;
}

function getTimeoutMs(isRunTrigger: boolean): number {
  const raw = process.env.SCAN_BACKEND_TIMEOUT_MS;
  if (raw) {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return isRunTrigger ? 55_000 : 15_000;
}

async function handleScanProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
  method: AllowedMethod
): Promise<NextResponse> {
  const startedAt = Date.now();
  const { path } = await context.params;
  const segments = Array.isArray(path) ? path : [];

  const matched = matchAllowlist(method, segments);
  if (!matched) {
    console.info(`[scan-bff] ${method} unknown 404 ${Date.now() - startedAt}ms`);
    return jsonError(404, "SCAN_ROUTE_NOT_FOUND", "Không tìm thấy endpoint bộ quét.");
  }

  const token = getBearerToken(request);
  if (!token) {
    console.info(`[scan-bff] ${method} ${matched.pattern} 401 ${Date.now() - startedAt}ms`);
    return jsonError(401, "UNAUTHORIZED", "Vui lòng đăng nhập để sử dụng bộ quét.");
  }

  const { user } = await getServerSessionUser(token);
  if (!user?.id) {
    console.info(`[scan-bff] ${method} ${matched.pattern} 401 ${Date.now() - startedAt}ms`);
    return jsonError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
  }

  const missingEnv: string[] = [];
  const baseUrl = process.env.SEARCH_API_URL?.trim();
  const internalToken = process.env.INTERNAL_API_TOKEN?.trim();
  if (!baseUrl) missingEnv.push("SEARCH_API_URL");
  if (!internalToken) missingEnv.push("INTERNAL_API_TOKEN");

  if (missingEnv.length > 0) {
    console.error(`[scan-bff] missing env: ${missingEnv.join(", ")}`);
    return jsonError(500, "SCAN_NOT_CONFIGURED", "Dịch vụ bộ quét chưa được cấu hình.");
  }

  let bodyString: string | undefined;
  if (matched.allowBody) {
    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredSize = Number.parseInt(contentLengthHeader, 10);
      if (Number.isFinite(declaredSize) && declaredSize > MAX_BODY_BYTES) {
        console.info(`[scan-bff] ${method} ${matched.pattern} 413 ${Date.now() - startedAt}ms`);
        return jsonError(413, "PAYLOAD_TOO_LARGE", "Dữ liệu gửi lên vượt quá giới hạn 64KB.");
      }
    }

    let rawText: string;
    try {
      rawText = await request.text();
    } catch {
      return jsonError(400, "VALIDATION_ERROR", "Không đọc được nội dung yêu cầu.");
    }

    if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
      console.info(`[scan-bff] ${method} ${matched.pattern} 413 ${Date.now() - startedAt}ms`);
      return jsonError(413, "PAYLOAD_TOO_LARGE", "Dữ liệu gửi lên vượt quá giới hạn 64KB.");
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return jsonError(400, "VALIDATION_ERROR", "Nội dung yêu cầu phải là JSON hợp lệ.");
    }

    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return jsonError(400, "VALIDATION_ERROR", "Nội dung yêu cầu phải là đối tượng JSON.");
    }

    const sanitized: Record<string, unknown> = { ...(parsed as Record<string, unknown>) };
    for (const key of STRIPPED_BODY_KEYS) {
      delete sanitized[key];
    }
    bodyString = JSON.stringify(sanitized);
  }

  const normalizedBase = baseUrl!.replace(/\/+$/, "");
  let upstreamUrl = `${normalizedBase}${matched.upstreamPath}`;
  if (matched.allowQuery) {
    const forwardedQuery = new URLSearchParams();
    const limit = request.nextUrl.searchParams.get("limit");
    const before = request.nextUrl.searchParams.get("before");
    if (limit !== null) forwardedQuery.set("limit", limit);
    if (before !== null) forwardedQuery.set("before", before);
    const qs = forwardedQuery.toString();
    if (qs) upstreamUrl = `${upstreamUrl}?${qs}`;
  }

  const headers: Record<string, string> = {
    "x-fb-internal-token": internalToken!,
    "x-scan-user-id": user.id,
  };
  if (bodyString !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method,
      headers,
      body: bodyString,
      cache: "no-store",
      signal: AbortSignal.timeout(getTimeoutMs(matched.isRunTrigger)),
    });

    let upstreamBody: unknown;
    try {
      upstreamBody = await upstreamRes.json();
    } catch {
      console.info(`[scan-bff] ${method} ${matched.pattern} 502 ${Date.now() - startedAt}ms`);
      return jsonError(502, "SCAN_BACKEND_INVALID_RESPONSE", "Máy chủ bộ quét trả về dữ liệu không hợp lệ.");
    }

    if (
      typeof upstreamBody !== "object" ||
      upstreamBody === null ||
      typeof (upstreamBody as { ok?: unknown }).ok !== "boolean"
    ) {
      console.info(`[scan-bff] ${method} ${matched.pattern} 502 ${Date.now() - startedAt}ms`);
      return jsonError(502, "SCAN_BACKEND_INVALID_RESPONSE", "Máy chủ bộ quét trả về sai định dạng.");
    }

    console.info(`[scan-bff] ${method} ${matched.pattern} ${upstreamRes.status} ${Date.now() - startedAt}ms`);
    return NextResponse.json(upstreamBody, {
      status: upstreamRes.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err: unknown) {
    const errName = err instanceof Error ? err.name : "";
    if (errName === "TimeoutError" || errName === "AbortError") {
      console.info(`[scan-bff] ${method} ${matched.pattern} 504 ${Date.now() - startedAt}ms`);
      return jsonError(504, "SCAN_BACKEND_TIMEOUT", "Máy chủ bộ quét phản hồi quá thời gian chờ.");
    }
    console.info(`[scan-bff] ${method} ${matched.pattern} 502 ${Date.now() - startedAt}ms`);
    return jsonError(502, "SCAN_BACKEND_UNAVAILABLE", "Không thể kết nối tới máy chủ bộ quét.");
  }
}

export function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  return handleScanProxy(request, context, "GET");
}

export function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  return handleScanProxy(request, context, "POST");
}

export function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  return handleScanProxy(request, context, "PATCH");
}

export function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  return handleScanProxy(request, context, "DELETE");
}

