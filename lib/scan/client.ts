import { supabase } from "@/lib/supabase";
import type {
  Criteria,
  Meta,
  Quota,
  ScanApiErrorPayload,
  ScanEnvelope,
  ScanRun,
  ScanRunSummary,
  ScanSet,
  TelegramLinkResponse,
  TelegramStatusResponse,
} from "./types";

export class ScanApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    payload: ScanApiErrorPayload,
    status: number
  ) {
    super(payload.message || payload.code);
    this.name = "ScanApiError";
    this.code = payload.code;
    this.status = status;
    this.details = payload.details;
  }
}

export class TelegramLegacyError extends Error {
  public readonly code: string;
  public readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message || code);
    this.name = "TelegramLegacyError";
    this.code = code;
    this.status = status;
  }
}

const DEFAULT_FETCH_TIMEOUT_MS = 20_000;
// Proxy allows the run trigger up to ~55s; give it a little more so the
// proxy's own 504 wins, but never hang the UI forever on a broad run.
const RUN_FETCH_TIMEOUT_MS = 70_000;

async function authFetch(
  input: string,
  init?: RequestInit,
  timeoutMs: number = DEFAULT_FETCH_TIMEOUT_MS
): Promise<Response> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
      headers: {
        ...(init?.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch (err: unknown) {
    if (controller.signal.aborted) {
      throw new ScanApiError(
        {
          code: "SCAN_BACKEND_TIMEOUT",
          message:
            "Bộ quét phản hồi quá thời gian chờ. Lần quét có thể vẫn đang chạy trên máy chủ — hãy kiểm tra lịch sử trước khi quét lại.",
        },
        504
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function parseScanResponse<T>(res: Response): Promise<{ data: T; status: number }> {
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new ScanApiError(
      {
        code: "SCAN_BACKEND_INVALID_RESPONSE",
        message: "Phản hồi từ máy chủ không hợp lệ.",
      },
      res.status || 502
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    typeof (body as { ok?: unknown }).ok !== "boolean"
  ) {
    throw new ScanApiError(
      {
        code: "SCAN_BACKEND_INVALID_RESPONSE",
        message: "Phản hồi từ máy chủ sai định dạng.",
      },
      res.status || 502
    );
  }

  const envelope = body as ScanEnvelope<T>;
  if (!envelope.ok) {
    const err = envelope.error;
    throw new ScanApiError(
      {
        code: typeof err?.code === "string" ? err.code : "INTERNAL_ERROR",
        message:
          typeof err?.message === "string"
            ? err.message
            : "Đã xảy ra lỗi khi gọi bộ quét.",
        details: err?.details,
      },
      res.status || 500
    );
  }

  return { data: envelope.data, status: res.status };
}

export async function fetchScanMeta(): Promise<Meta> {
  const res = await authFetch("/api/scan/meta");
  const { data } = await parseScanResponse<Meta>(res);
  return data;
}

export async function fetchScanQuota(): Promise<Quota> {
  const res = await authFetch("/api/scan/quota");
  const { data } = await parseScanResponse<Quota>(res);
  return data;
}

export async function fetchScanSets(): Promise<ScanSet[]> {
  const res = await authFetch("/api/scan/sets");
  const { data } = await parseScanResponse<{ sets: ScanSet[] }>(res);
  return Array.isArray(data.sets) ? data.sets : [];
}

export async function fetchScanSet(id: string): Promise<ScanSet> {
  const res = await authFetch(`/api/scan/sets/${encodeURIComponent(id)}`);
  const { data } = await parseScanResponse<{ set: ScanSet }>(res);
  return data.set;
}

export interface CreateScanSetInput {
  name: string;
  criteria: Criteria;
  telegram_enabled?: boolean;
  is_active?: boolean;
}

export async function createScanSet(input: CreateScanSetInput): Promise<ScanSet> {
  const res = await authFetch("/api/scan/sets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const { data } = await parseScanResponse<{ set: ScanSet }>(res);
  return data.set;
}

export interface UpdateScanSetInput {
  name?: string;
  criteria?: Criteria;
  telegram_enabled?: boolean;
  is_active?: boolean;
}

export async function updateScanSet(
  id: string,
  input: UpdateScanSetInput
): Promise<ScanSet> {
  const res = await authFetch(`/api/scan/sets/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const { data } = await parseScanResponse<{ set: ScanSet }>(res);
  return data.set;
}

export async function deleteScanSet(id: string): Promise<{ deleted: true; id: string }> {
  const res = await authFetch(`/api/scan/sets/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  const { data } = await parseScanResponse<{ deleted: true; id: string }>(res);
  return data;
}

export async function runScanSet(
  id: string,
  idempotencyKey: string
): Promise<{ run: ScanRun; status: number }> {
  const res = await authFetch(
    `/api/scan/sets/${encodeURIComponent(id)}/run`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idempotency_key: idempotencyKey }),
    },
    RUN_FETCH_TIMEOUT_MS
  );
  const { data, status } = await parseScanResponse<{ run: ScanRun }>(res);
  return { run: data.run, status };
}

export async function fetchScanRuns(
  setId: string,
  options?: { limit?: number; before?: string | null }
): Promise<{ runs: ScanRunSummary[]; next_before: string | null }> {
  const params = new URLSearchParams();
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.before) params.set("before", options.before);
  const qs = params.toString();
  const res = await authFetch(
    `/api/scan/sets/${encodeURIComponent(setId)}/runs${qs ? `?${qs}` : ""}`
  );
  const { data } = await parseScanResponse<{
    runs: ScanRunSummary[];
    next_before: string | null;
  }>(res);
  return {
    runs: Array.isArray(data.runs) ? data.runs : [],
    next_before: data.next_before ?? null,
  };
}

export async function fetchScanRun(runId: string): Promise<ScanRun> {
  const res = await authFetch(`/api/scan/runs/${encodeURIComponent(runId)}`);
  const { data } = await parseScanResponse<{ run: ScanRun }>(res);
  return data.run;
}

// Legacy Telegram routes (non-envelope responses)
export async function fetchTelegramStatus(): Promise<TelegramStatusResponse> {
  const res = await authFetch("/api/telegram/status");
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    throw new TelegramLegacyError(
      "INVALID_RESPONSE",
      "Không đọc được trạng thái Telegram.",
      res.status || 502
    );
  }
  if (!res.ok) {
    const payload = body as { error?: string; message?: string };
    throw new TelegramLegacyError(
      payload?.error || "TELEGRAM_STATUS_ERROR",
      payload?.message || payload?.error || "Không tải được trạng thái Telegram.",
      res.status
    );
  }
  const data = body as TelegramStatusResponse;
  return {
    connected: Boolean(data.connected),
    telegram_username: data.telegram_username ?? null,
    connected_at: data.connected_at ?? null,
  };
}

export async function createTelegramLink(): Promise<TelegramLinkResponse> {
  const res = await authFetch("/api/telegram/link", {
    method: "POST",
  });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    throw new TelegramLegacyError(
      "INVALID_RESPONSE",
      "Không tạo được liên kết Telegram.",
      res.status || 502
    );
  }
  if (!res.ok) {
    const payload = body as { error?: string; message?: string };
    throw new TelegramLegacyError(
      payload?.error || "TELEGRAM_LINK_ERROR",
      payload?.message || payload?.error || "Không tạo được liên kết Telegram.",
      res.status
    );
  }
  return body as TelegramLinkResponse;
}

export async function disconnectTelegram(): Promise<void> {
  const res = await authFetch("/api/telegram/status", {
    method: "DELETE",
  });
  if (!res.ok) {
    let payload: { error?: string; message?: string } = {};
    try {
      payload = (await res.json()) as { error?: string; message?: string };
    } catch {
      // ignore parse failure
    }
    throw new TelegramLegacyError(
      payload?.error || "TELEGRAM_DISCONNECT_ERROR",
      payload?.message || payload?.error || "Không ngắt được kết nối Telegram.",
      res.status
    );
  }
}

