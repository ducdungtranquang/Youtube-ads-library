import { createHash, randomUUID } from "crypto";
import { getSupabaseAdminClient } from "../admin-auth";
import type { WinningSyncMeta } from "./winning-products-sync";

export type WinningCatalogKind = "main" | "china";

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

const MEMO_TTL_MS = 60_000;
const memo = new Map<WinningCatalogKind, { at: number; value: MaterializedWinningCatalog | null }>();
const inflight = new Map<WinningCatalogKind, Promise<MaterializedWinningCatalog | null>>();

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

/** Read current snapshot only. One indexed current-pointer join via RPC-free queries. */
export async function readMaterializedWinningCatalog<T = any>(
  catalog: WinningCatalogKind,
  options?: { timeoutMs?: number; bypassMemo?: boolean }
): Promise<MaterializedWinningCatalog<T> | null> {
  if (!winningCatalogMaterializedEnabled()) return null;
  const cached = memo.get(catalog);
  if (!options?.bypassMemo && cached && Date.now() - cached.at < MEMO_TTL_MS) {
    return cached.value as MaterializedWinningCatalog<T> | null;
  }
  const pending = inflight.get(catalog);
  if (pending && !options?.bypassMemo) return pending as Promise<MaterializedWinningCatalog<T> | null>;

  const promise = (async () => {
    const admin = getSupabaseAdminClient();
    if (!admin) return null;
    const timeoutMs = options?.timeoutMs ?? 900;
    const currentRes: any = await withTimeout(
      Promise.resolve(
        admin
          .from("winning_catalog_current")
          .select("snapshot_id,version,source_hash,updated_at")
          .eq("catalog", catalog)
          .maybeSingle()
      ),
      timeoutMs
    );
    if (currentRes.error || !currentRes.data?.snapshot_id) return null;
    const snapRes: any = await withTimeout(
      Promise.resolve(
        admin
          .from("winning_catalog_snapshots")
          .select("version,source_hash,generated_at,payload,stats,meta")
          .eq("id", currentRes.data.snapshot_id)
          .maybeSingle()
      ),
      timeoutMs
    );
    if (snapRes.error || !snapRes.data) return null;
    const payload = snapRes.data.payload || {};
    const items = Array.isArray(payload) ? payload : payload.items;
    if (!Array.isArray(items)) return null;
    const generatedAt = snapRes.data.generated_at || currentRes.data.updated_at;
    const ageMs = Date.now() - new Date(generatedAt).getTime();
    const meta: WinningSyncMeta = {
      ...(snapRes.data.meta || {}),
      stale: ageMs > 20 * 60 * 1000,
      materialized: {
        version: Number(snapRes.data.version),
        generated_at: generatedAt,
        source_hash: snapRes.data.source_hash,
        stale: ageMs > 20 * 60 * 1000,
        fallback: false,
      },
    };
    return {
      catalog,
      version: Number(snapRes.data.version),
      source_hash: snapRes.data.source_hash,
      generated_at: generatedAt,
      items,
      stats: snapRes.data.stats || {},
      meta,
    } as MaterializedWinningCatalog<T>;
  })()
    .catch(() => null)
    .then((value) => {
      memo.set(catalog, { at: Date.now(), value });
      return value;
    })
    .finally(() => {
      if (inflight.get(catalog) === promise) inflight.delete(catalog);
    });
  inflight.set(catalog, promise);
  return promise as Promise<MaterializedWinningCatalog<T> | null>;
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
