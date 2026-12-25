import { createHash, randomUUID } from "crypto";
import { getSupabaseAdminClient } from "../admin-auth";
import type { MaterializedReadError, WinningSyncMeta } from "./winning-products-sync";

export type { MaterializedReadError };

export type WinningCatalogKind = "main" | "china";

export interface MaterializedReadResult<T = any> {
  catalog: MaterializedWinningCatalog<T> | null;
  /** Null on success; coarse failure code otherwise (safe for API meta). */
  read_error: MaterializedReadError | null;
}

export interface MaterializedWinningCatalog<T = any> {
  catalog: WinningCatalogKind;
  version: number;
  source_hash: string;
  generated_at: string;
  items: T[];
  stats: Record<string, number>;
  meta: WinningSyncMeta;
}

export interface PersistentValidationEntry {
  url: string;
  url_hash: string;
  status: "valid" | "dead" | "unknown";
  reason: string;
  checked_at: string;
  expires_at: string;
}

export interface PersistentRecoveryEntry {
  cache_key: string;
  product_id?: string | null;
  ad_id?: string | null;
  candidates: string[];
  source: string | null;
  reason: string | null;
  checked_at: string;
  expires_at: string;
}

export const MATERIALIZED_MEMO_TTL_MS = 60_000;
/** Failed reads memoize only briefly so a transient timeout/error
 *  self-heals on a near-future request instead of pinning fallback. */
export const MATERIALIZED_NULL_MEMO_TTL_MS = 5_000;
/** One overall budget for the single joined read. Fallback rebuild costs
 *  ~3-7s, so waiting up to 3s for the snapshot is still a clear win;
 *  the old 2x900ms sequential budget timed out under cold/slow Supabase. */
export const MATERIALIZED_READ_TIMEOUT_MS = 3_000;

export function materializedMemoTtlMs(value: MaterializedWinningCatalog | null): number {
  return value ? MATERIALIZED_MEMO_TTL_MS : MATERIALIZED_NULL_MEMO_TTL_MS;
}

const memo = new Map<
  WinningCatalogKind,
  { at: number; value: MaterializedWinningCatalog | null; read_error: MaterializedReadError | null }
>();
const inflight = new Map<WinningCatalogKind, Promise<MaterializedReadResult>>();

export function winningCatalogMaterializedEnabled(): boolean {
  return process.env.WINNING_CATALOG_MATERIALIZED !== "0";
}

export function winningImageUrlHash(url: string): string {
  return createHash("sha256").update(url).digest("hex");
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("materialized_catalog_timeout")), ms)
    ),
  ]);
}

/** PostgREST embedded join on winning_catalog_current.snapshot_id ->
 *  winning_catalog_snapshots(id). One round-trip instead of two sequential
 *  queries each racing its own timeout. */
export const MATERIALIZED_CURRENT_SELECT =
  "catalog,version,source_hash,updated_at,snapshot:winning_catalog_snapshots!snapshot_id(version,source_hash,generated_at,payload,stats,meta)";

/** Parse one joined current+snapshot row. PostgREST returns the embedded
 *  to-one relation as an object, but tolerate an array shape defensively. */
export function parseMaterializedJoinRow<T = any>(
  catalog: WinningCatalogKind,
  row: any,
  nowMs: number = Date.now()
): MaterializedReadResult<T> {
  if (!row) return { catalog: null, read_error: "no_snapshot" };
  const snap = Array.isArray(row.snapshot) ? row.snapshot[0] : row.snapshot;
  if (!snap) return { catalog: null, read_error: "no_snapshot" };
  const payload = snap.payload || {};
  const items = Array.isArray(payload) ? payload : payload.items;
  if (!Array.isArray(items)) return { catalog: null, read_error: "invalid_payload" };
  const generatedAt = snap.generated_at || row.updated_at;
  const ageMs = nowMs - new Date(generatedAt).getTime();
  const stale = ageMs > 20 * 60 * 1000;
  const meta: WinningSyncMeta = {
    ...(snap.meta || {}),
    stale,
    materialized: {
      version: Number(snap.version ?? row.version),
      generated_at: generatedAt,
      source_hash: snap.source_hash ?? row.source_hash,
      stale,
      fallback: false,
      read_error: null,
    },
  };
  return {
    catalog: {
      catalog,
      version: Number(snap.version ?? row.version),
      source_hash: snap.source_hash ?? row.source_hash,
      generated_at: generatedAt,
      items,
      stats: snap.stats || {},
      meta,
    } as MaterializedWinningCatalog<T>,
    read_error: null,
  };
}

export interface ReadMaterializedOptions {
  timeoutMs?: number;
  bypassMemo?: boolean;
  /** Test seam only; production always uses the service-role client. */
  adminClient?: any;
  now?: () => number;
}

/** Read current snapshot only, with the failure reason surfaced. */
export async function readMaterializedWinningCatalogWithReason<T = any>(
  catalog: WinningCatalogKind,
  options?: ReadMaterializedOptions
): Promise<MaterializedReadResult<T>> {
  if (!winningCatalogMaterializedEnabled()) {
    return { catalog: null, read_error: "disabled" };
  }
  const now = options?.now || Date.now;
  const cached = memo.get(catalog);
  if (
    !options?.bypassMemo &&
    cached &&
    now() - cached.at < materializedMemoTtlMs(cached.value)
  ) {
    return {
      catalog: cached.value as MaterializedWinningCatalog<T> | null,
      read_error: cached.read_error,
    };
  }
  const pending = inflight.get(catalog);
  if (pending && !options?.bypassMemo) {
    return pending as Promise<MaterializedReadResult<T>>;
  }

  const promise: Promise<MaterializedReadResult> = (async (): Promise<MaterializedReadResult> => {
    const admin =
      options && "adminClient" in options ? options.adminClient : getSupabaseAdminClient();
    if (!admin) return { catalog: null, read_error: "no_admin_client" };
    const timeoutMs = options?.timeoutMs ?? MATERIALIZED_READ_TIMEOUT_MS;
    const res: any = await withTimeout(
      Promise.resolve(
        admin
          .from("winning_catalog_current")
          .select(MATERIALIZED_CURRENT_SELECT)
          .eq("catalog", catalog)
          .maybeSingle()
      ),
      timeoutMs
    );
    if (res?.error) return { catalog: null, read_error: "supabase_error" };
    return parseMaterializedJoinRow(catalog, res?.data, now());
  })()
    .catch((err: any): MaterializedReadResult => ({
      catalog: null,
      read_error:
        err?.message === "materialized_catalog_timeout" ? "timeout" : "supabase_error",
    }))
    .then((result) => {
      memo.set(catalog, { at: now(), value: result.catalog, read_error: result.read_error });
      return result;
    })
    .finally(() => {
      if (inflight.get(catalog) === promise) inflight.delete(catalog);
    });
  inflight.set(catalog, promise);
  return promise as Promise<MaterializedReadResult<T>>;
}

export async function readMaterializedWinningCatalog<T = any>(
  catalog: WinningCatalogKind,
  options?: ReadMaterializedOptions
): Promise<MaterializedWinningCatalog<T> | null> {
  return (await readMaterializedWinningCatalogWithReason<T>(catalog, options)).catalog;
}

export async function publishMaterializedWinningCatalog<T>(input: {
  catalog: WinningCatalogKind;
  sourceHash: string;
  generatedAt?: string;
  items: T[];
  stats: Record<string, number>;
  meta: WinningSyncMeta;
}): Promise<{ version: number; generated_at: string }> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY chưa cấu hình cho materialized catalog");
  const generatedAt = input.generatedAt || new Date().toISOString();
  const { data, error }: any = await admin.rpc("publish_winning_catalog_snapshot", {
    p_catalog: input.catalog,
    p_source_hash: input.sourceHash,
    p_generated_at: generatedAt,
    p_item_count: input.items.length,
    p_payload: { items: input.items },
    p_stats: input.stats,
    p_meta: input.meta,
  });
  if (error) throw new Error(`publish materialized catalog failed: ${error.message}`);
  const row = Array.isArray(data) ? data[0] : data;
  memo.delete(input.catalog);
  return { version: Number(row?.version || 0), generated_at: generatedAt };
}

export async function claimWinningCatalogSync(
  catalog: WinningCatalogKind,
  leaseSeconds = 600
): Promise<string | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;
  const token = randomUUID();
  const { data, error }: any = await admin.rpc("claim_winning_catalog_sync", {
    p_catalog: catalog,
    p_lock_token: token,
    p_lease_seconds: leaseSeconds,
  });
  if (error) throw new Error(`claim catalog sync failed: ${error.message}`);
  return data === true ? token : null;
}

export async function releaseWinningCatalogSync(
  catalog: WinningCatalogKind,
  token: string,
  error?: string | null
): Promise<void> {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  await admin.rpc("release_winning_catalog_sync", {
    p_catalog: catalog,
    p_lock_token: token,
    p_error: error || null,
  });
}

async function upsertChunks(table: string, rows: any[], onConflict: string): Promise<void> {
  if (!rows.length) return;
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  for (let i = 0; i < rows.length; i += 500) {
    const { error }: any = await admin
      .from(table)
      .upsert(rows.slice(i, i + 500), { onConflict });
    if (error) throw new Error(`${table} upsert failed: ${error.message}`);
  }
}

export async function loadPersistentValidation(
  urls: string[]
): Promise<PersistentValidationEntry[]> {
  const admin = getSupabaseAdminClient();
  if (!admin || !urls.length) return [];
  const hashes = [...new Set(urls.map(winningImageUrlHash))];
  const out: PersistentValidationEntry[] = [];
  for (let i = 0; i < hashes.length; i += 500) {
    const { data, error }: any = await admin
      .from("winning_image_validation_cache")
      .select("url,url_hash,status,reason,checked_at,expires_at")
      .in("url_hash", hashes.slice(i, i + 500))
      .gt("expires_at", new Date().toISOString());
    if (error) return out;
    out.push(...(data || []));
  }
  return out;
}

export async function savePersistentValidation(
  entries: PersistentValidationEntry[]
): Promise<void> {
  await upsertChunks(
    "winning_image_validation_cache",
    entries.map((e) => ({ ...e, updated_at: new Date().toISOString() })),
    "url_hash"
  );
}

export async function loadPersistentRecovery(
  keys: string[]
): Promise<PersistentRecoveryEntry[]> {
  const admin = getSupabaseAdminClient();
  if (!admin || !keys.length) return [];
  const unique = [...new Set(keys)];
  const out: PersistentRecoveryEntry[] = [];
  for (let i = 0; i < unique.length; i += 500) {
    const { data, error }: any = await admin
      .from("winning_image_recovery_cache")
      .select("cache_key,product_id,ad_id,candidates,source,reason,checked_at,expires_at")
      .in("cache_key", unique.slice(i, i + 500))
      .gt("expires_at", new Date().toISOString());
    if (error) return out;
    out.push(...(data || []));
  }
  return out;
}

export async function savePersistentRecovery(
  entries: PersistentRecoveryEntry[]
): Promise<void> {
  await upsertChunks(
    "winning_image_recovery_cache",
    entries.map((e) => ({ ...e, updated_at: new Date().toISOString() })),
    "cache_key"
  );
}

export function clearMaterializedCatalogMemoForTests(): void {
  memo.clear();
  inflight.clear();
}
