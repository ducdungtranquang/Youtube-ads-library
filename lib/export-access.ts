import { NextRequest, NextResponse } from "next/server";
import { getWinningAccess } from "@/lib/winning-products-access";
import { FixedWindowRateLimiter } from "@/lib/winning-products-policy";
import { exportDailyLimitForPlan, exportLimitForPlan } from "@/lib/export-excel";

const minuteLimiter = new FixedWindowRateLimiter(2, 60_000);
const dailyFree = new FixedWindowRateLimiter(exportDailyLimitForPlan(false), 24 * 60 * 60_000);
const dailyPaid = new FixedWindowRateLimiter(exportDailyLimitForPlan(true), 24 * 60 * 60_000);

export function parseRequestedExportLimit(request: NextRequest, maxLimit: number): number {
  const raw = request.nextUrl.searchParams.get("limit");
  if (!raw) return maxLimit;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return maxLimit;
  return Math.min(maxLimit, Math.max(1, Math.floor(parsed)));
}

export async function getExportPolicy(request: NextRequest) {
  const access = await getWinningAccess(request);
  const maxLimit = exportLimitForPlan(access.paid);
  const dailyLimit = exportDailyLimitForPlan(access.paid);
  return { access, maxLimit, dailyLimit };
}

export async function authorizeExport(request: NextRequest) {
  const { access, maxLimit } = await getExportPolicy(request);
  const limit = parseRequestedExportLimit(request, maxLimit);
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const identity = access.userId || `ip:${ip}`;

  const minute = minuteLimiter.check(identity);
  if (!minute.allowed) {
    return {
      access,
      limit,
      maxLimit,
      error: NextResponse.json(
        { success: false, error: "Xuất Excel quá nhanh, thử lại sau ít phút." },
        {
          status: 429,
          headers: {
            "Retry-After": String(minute.retryAfterSeconds),
            "Cache-Control": "private, no-store",
          },
        }
      ),
    };
  }

  const daily = (access.paid ? dailyPaid : dailyFree).check(identity);
  if (!daily.allowed) {
    return {
      access,
      limit,
      maxLimit,
      error: NextResponse.json(
        {
          success: false,
          error: access.paid
            ? "Đã đạt giới hạn 20 lượt xuất Excel/ngày."
            : "Free chỉ xuất tối đa 2 lượt/ngày, mỗi lượt tối đa 20 dòng. Nâng cấp Unlimited để xuất tối đa 1.000 dòng/lượt.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(daily.retryAfterSeconds),
            "Cache-Control": "private, no-store",
          },
        }
      ),
    };
  }

  return { access, limit, maxLimit, error: null };
}

export function xlsxResponse(buffer: Buffer, filename: string, count: number, limit: number) {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Export-Count": String(count),
      "X-Export-Limit": String(limit),
    },
  });
}

export type ExportStreamEvent =
  | { type: "progress"; percent: number; current: number; total: number; stage: string }
  | { type: "done"; filename: string; count: number; limit: number; base64: string }
  | { type: "error"; error: string };

export function createExportNdjsonResponse(
  signal: AbortSignal,
  runner: (emit: (event: ExportStreamEvent) => void) => Promise<void>
) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const emit = (event: ExportStreamEvent) => {
        if (closed || signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          closed = true;
        }
      };

      try {
        await runner(emit);
      } catch (err) {
        emit({
          type: "error",
          error: err instanceof Error ? err.message : "Không xuất được Excel, thử lại sau.",
        });
      } finally {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {}
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
