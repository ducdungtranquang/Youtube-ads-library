import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log("ok -", name); };

const form = read("components/scan/scan-set-form.tsx");
const panel = read("components/scan/scan-sets-panel.tsx");
const results = read("components/scan/scan-run-results.tsx");
const card = read("components/scan/scan-result-card.tsx");
const history = read("components/scan/scan-history.tsx");
const types = read("lib/scan/types.ts");
const labels = read("lib/scan/labels.ts");
const client = read("lib/scan/client.ts");
const dict = read("lib/i18n/dictionaries.ts");

check("new set default duplicate >=1, VN/3-15/active/physical kept", () => {
  assert.match(form, /min_duplicate: 1,/);
  assert.doesNotMatch(form, /min_duplicate: 3,/);
  assert.match(form, /countries: \["VN"\]/);
  assert.match(form, /run_days_min: 3,/);
  assert.match(form, /run_days_max: 15,/);
  assert.match(form, /status: "active",/);
  assert.match(form, /physical_only: true,/);
});
check("existing sets unchanged: edit starts from initialSet criteria", () => {
  assert.match(form, /const baseCriteria = initialSet\?\.criteria \?\? createDefaultCriteria\(\)/);
  assert.match(form, /skipCriteriaOnEdit/);
});
check("duplicate labelled same Page + same creative, >=1 recall explained", () => {
  assert.match(dict, /Duplicate tối thiểu \(cùng Page \+ cùng creative\)/);
  assert.match(dict, /Để ≥ 1 để lấy đủ kết quả \(recall cao/);
  assert.match(dict, /bộ cũ giữ nguyên ngưỡng/);
  assert.match(form, /t\.boQuet\.form\.minDupHelper/);
});
check("keyword near-phrase copy: exact first, slop 2, same field", () => {
  assert.match(dict, /Ưu tiên khớp đúng cụm liền nhau/);
  assert.match(dict, /cách nhau tối đa 2 từ/);
  assert.match(dict, /không tính tên Page/);
});
check("stale >48h helper prefers data_as_of, unknown not stale", () => {
  assert.match(labels, /SCAN_STALE_AFTER_MS = 48 \* 60 \* 60 \* 1000/);
  assert.match(labels, /input\.dataAsOf \|\| input\.lastSeenMax \|\| input\.analyzedAt/);
  assert.match(labels, /input\.staleFlag === true/);
  assert.match(types, /data_as_of\?: string \| null/);
});
check("stale warning shown in panel, form and results; active badge caveated", () => {
  assert.match(panel, /metaStaleness\.isStale/);
  assert.match(form, /getScanStaleness/);
  assert.match(results, /staleness\.isStale/);
  assert.match(card, /dataStale/);
  assert.match(card, /staleBadge/);
  assert.match(dict, /chưa chắc ad còn đang chạy thật/);
});
check("zero diagnostics: es_total/candidate/truncated/reason when API provides", () => {
  assert.match(labels, /normalizeScanDiagnostics/);
  assert.match(labels, /d\.es_total/);
  assert.match(results, /diagnostics\.esTotal !== null/);
  assert.match(results, /diagnostics\.candidateCount/);
  assert.match(results, /diagnostics\.zeroReason/);
  assert.match(results, /diagnostics\.hints\.map/);
  assert.match(types, /diagnostics\?: ScanRunDiagnostics \| null/);
});
check("zero results loosen hints + button opens edit (no auto-mutate)", () => {
  assert.match(results, /loosenDupHint/);
  assert.match(results, /loosenDaysHint/);
  assert.match(results, /loosenStatusHint/);
  assert.match(results, /onLoosen/);
  assert.match(panel, /handleLoosenSelectedSet/);
  assert.match(panel, /mode: "edit", targetSet: selectedSet/);
});
check("0 new distinguished from 0 results", () => {
  assert.match(results, /run\.new_count === 0/);
  assert.match(dict, /Có kết quả, nhưng 0 ad mới/);
  assert.match(dict, /khác với 0 kết quả/);
});
check("broad run: client timeout, no infinite hang", () => {
  assert.match(client, /RUN_FETCH_TIMEOUT_MS = 70_000/);
  assert.match(client, /DEFAULT_FETCH_TIMEOUT_MS = 20_000/);
  assert.match(client, /SCAN_BACKEND_TIMEOUT/);
  assert.match(client, /AbortController/);
});
check("no double-submit: synchronous guard + poll timeout keeps disabled", () => {
  assert.match(panel, /runTriggerInFlightRef/);
  assert.match(panel, /if \(runningSetId === set\.id \|\| runTriggerInFlightRef\.current\) return/);
  const timeoutBlock = panel.slice(panel.indexOf("MAX_POLL_ATTEMPTS"));
  assert.doesNotMatch(timeoutBlock.slice(0, 400), /setRunningSetId\(null\)/);
});
check("pending check-again re-checks same run, never starts new", () => {
  assert.match(panel, /handleCheckRunAgain/);
  assert.match(panel, /fetchScanRun\(runId\)/);
  assert.match(results, /onCheckAgain/);
  assert.match(dict, /Đừng bấm Quét ngay lần nữa/);
});
check("INTERNAL_ERROR retry keeps idempotency key", () => {
  assert.match(panel, /err\.code !== "INTERNAL_ERROR"/);
  assert.match(panel, /activeRunError\.code === "INTERNAL_ERROR"/);
});
check("truncated labelled partial in results + history", () => {
  assert.match(results, /partialBadge/);
  assert.match(history, /partialBadge/);
  assert.match(dict, /Kết quả một phần/);
  assert.match(dict, /kết quả một phần \(truncated\)/);
});
check("failed run retry guidance mentions quota", () => {
  assert.match(results, /failedRetryHint/);
  assert.match(results, /onRetryRun/);
  assert.match(dict, /tính vào lượt Quét ngay hôm nay/);
});
check("zh dictionary carries the new keys too", () => {
  assert.match(dict, /数据已超过 48 小时未更新/);
  assert.match(dict, /有结果，但新增为 0/);
  assert.match(dict, /部分结果/);
});

console.log(`\n${passed} checks passed`);
