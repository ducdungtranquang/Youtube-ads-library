import {
  claimWinningCatalogSync,
  loadPersistentRecovery,
  loadPersistentValidation,
  publishMaterializedWinningCatalog,
  readMaterializedWinningCatalog,
  releaseWinningCatalogSync,
  savePersistentRecovery,
  savePersistentValidation,
  type WinningCatalogKind,
} from "./winning-catalog-store";
import {
  exportWinningImageValidationCache,
  primeWinningImageValidationCache,
} from "./winning-image-validation";
import {
  exportWinningImageRecoveryCache,
  parseAdArchiveId,
  primeWinningImageRecoveryCache,
  winningImageRecoveryCacheKey,
} from "./winning-image-recovery";
import {
  getVisibleSheetWinningProducts,
  getWinningProductsSnapshot,
} from "./winning-products-sheet";
import {
  getChinaWinningProductsSnapshot,
  getVisibleChinaWinningProducts,
} from "./china-winning-products-sheet";

function candidateUrls(items: any[]): string[] {
  return [
    ...new Set(
      items.flatMap((item) =>
        [
          ...(item.thumbnail_candidates || []),
          item.thumbnail,
          item.thumbnail_r2,
        ].filter(Boolean)
      )
    ),
  ];
}

function recoveryKeys(items: any[]): string[] {
  return items.map((item) => {
    const adId =
      parseAdArchiveId(item.image_recovery_ad_id) ||
      parseAdArchiveId(item.library_url, item.ads_spy_url);
    return winningImageRecoveryCacheKey(item, adId);
  });
}

function mainStats(items: any[]): Record<string, number> {
  return {
    total: items.length,
    vn_count: items.filter((i) => i.market_type === "VN").length,
    th_count: items.filter((i) => i.country_code === "th").length,
    la_count: items.filter((i) => i.country_code === "la").length,
    global_count: items.filter((i) => i.market_type === "GLOBAL").length,
    landing_count: items.filter((i) => i.platform_type === "LANDING").length,
    messenger_count: items.filter((i) => i.platform_type === "MESSENGER").length,
    whatsapp_count: items.filter((i) => i.platform_type === "WHATSAPP").length,
  };
}

function chinaStats(items: any[]): Record<string, number> {
  return {
    total: items.length,
    not_in_vn_count: items.filter((p) => p.sold_in_vn === false).length,
    in_vn_count: items.filter((p) => p.sold_in_vn === true).length,
    in_vn_low_count: items.filter((p) => p.sold_in_vn_level === "low").length,
    unknown_vn_count: items.filter((p) => p.sold_in_vn === null).length,
    high_repurchase_count: items.filter((p) => p.repurchase_percent >= 40).length,
  };
}

export interface WinningCatalogSyncResult {
  catalog: WinningCatalogKind;
  status: "published" | "unchanged" | "locked" | "failed";
  version?: number;
  source_hash?: string | null;
  item_count?: number;
  duration_ms: number;
  phases_ms: Record<string, number>;
  error?: string;
}

/**
 * Materialize one catalog outside user requests. Persistent validation and
 * recovery caches are primed first, so unchanged rows/URLs do not repeat
 * network work; only expired/new entries are checked during refresh mode.
 */
export async function syncMaterializedWinningCatalog(
  catalog: WinningCatalogKind,
  options?: { force?: boolean }
): Promise<WinningCatalogSyncResult> {
  const started = Date.now();
  const phases: Record<string, number> = {};
  const mark = (name: string, from: number) => {
    phases[name] = Date.now() - from;
    return Date.now();
  };
  let lockToken: string | null = null;
  try {
    lockToken = await claimWinningCatalogSync(catalog, 600);
    if (!lockToken) {
      return { catalog, status: "locked", duration_ms: Date.now() - started, phases_ms: phases };
    }

    let t = Date.now();
    const raw =
      catalog === "main"
        ? await getWinningProductsSnapshot({ forceRefresh: true })
        : await getChinaWinningProductsSnapshot({ forceRefresh: true });
    t = mark("sheet", t);
    const sourceHash = raw.meta.source_hash || "unknown";

    const existing = await readMaterializedWinningCatalog(catalog, { bypassMemo: true });
    if (!options?.force && existing?.source_hash === sourceHash) {
      // Still refresh generated_at/version periodically? No: unchanged source
      // means visible catalog is identical except validation expiry. Cron
      // force is available; normal cron republishes at least daily via age.
      const ageMs = Date.now() - new Date(existing.generated_at).getTime();
      if (ageMs < 6 * 60 * 60 * 1000) {
        return {
          catalog,
          status: "unchanged",
          version: existing.version,
          source_hash: sourceHash,
          item_count: existing.items.length,
          duration_ms: Date.now() - started,
          phases_ms: phases,
        };
      }
    }

    const urls = candidateUrls(raw.items as any[]);
    const [validationEntries, recoveryEntries] = await Promise.all([
      loadPersistentValidation(urls),
      loadPersistentRecovery(recoveryKeys(raw.items as any[])),
    ]);
    primeWinningImageValidationCache(validationEntries);
    primeWinningImageRecoveryCache(recoveryEntries);
    t = mark("persistent_cache_load", t);

    const visible =
      catalog === "main"
        ? await getVisibleSheetWinningProducts({
            forceRefresh: false,
            imageValidationMode: "refresh",
            bypassMaterialized: true,
          })
        : await getVisibleChinaWinningProducts({
            forceRefresh: false,
            imageValidationMode: "refresh",
            bypassMaterialized: true,
          });
    t = mark("validation_recovery", t);

    const allUrls = candidateUrls([...(raw.items as any[]), ...(visible.items as any[])]);
    await Promise.all([
      savePersistentValidation(exportWinningImageValidationCache(allUrls)),
      savePersistentRecovery(exportWinningImageRecoveryCache(raw.items as any[])),
    ]);
    t = mark("persistent_cache_save", t);

    const stats = catalog === "main" ? mainStats(visible.items) : chinaStats(visible.items);
    const published = await publishMaterializedWinningCatalog({
      catalog,
      sourceHash,
      items: visible.items,
      stats,
      meta: visible.meta,
    });
    mark("publish", t);
    return {
      catalog,
      status: "published",
      version: published.version,
      source_hash: sourceHash,
      item_count: visible.items.length,
      duration_ms: Date.now() - started,
      phases_ms: phases,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (lockToken) await releaseWinningCatalogSync(catalog, lockToken, message).catch(() => undefined);
    lockToken = null;
    return {
      catalog,
      status: "failed",
      duration_ms: Date.now() - started,
      phases_ms: phases,
      error: message,
    };
  } finally {
    if (lockToken) await releaseWinningCatalogSync(catalog, lockToken).catch(() => undefined);
  }
}

export async function syncAllMaterializedWinningCatalogs(options?: {
  force?: boolean;
}): Promise<WinningCatalogSyncResult[]> {
  // Sequential: validation/recovery network work should not stampede backend.
  const main = await syncMaterializedWinningCatalog("main", options);
  const china = await syncMaterializedWinningCatalog("china", options);
  return [main, china];
}
