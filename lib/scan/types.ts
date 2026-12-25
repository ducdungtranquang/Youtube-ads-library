export type Plan = "free" | "unlimited" | "ultra";

export type ScanCountry = "VN" | "TH" | "LA" | "KH" | "ID" | "OTHER";

export type KeywordMode = "any" | "all";

export type ScanStatus = "active" | "paused" | "all";

export type ScanDestination = "messenger" | "landing" | "unknown" | "all";

export type SpendTier = "LOW" | "MEDIUM" | "HIGH" | "VERY HIGH";

export type MediaType = "all" | "image" | "video";

export type SignalFlag = "new_ads" | "weekly_winner" | "ready_to_scale";

export type ScanSortBy =
  | "duplicates"
  | "estimated_spend_usd"
  | "estimated_reach"
  | "score"
  | "trending_score"
  | "scaling_score"
  | "last_seen"
  | "start_date"
  | "duration_days";

export type ScanSortOrder = "desc" | "asc";

export interface Criteria {
  keywords: string[];
  exclude_keywords: string[];
  keyword_mode: KeywordMode;
  countries: ScanCountry[];
  industries: string[];
  min_duplicate: number;
  run_days_min: number | null;
  run_days_max: number | null;
  status: ScanStatus;
  destination: ScanDestination;
  min_spend_usd: number | null;
  min_reach: number | null;
  min_scaling: number | null;
  physical_only: boolean;

  // Extended delta criteria (optional; omit neutral values to preserve old set JSON/version)
  max_duplicate?: number | null;
  last_seen_days_min?: number | null;
  last_seen_days_max?: number | null;
  age_days_min?: number | null;
  age_days_max?: number | null;
  max_spend_usd?: number | null;
  max_reach?: number | null;
  spend_tiers?: SpendTier[];
  min_score?: number | null;
  max_score?: number | null;
  min_trending?: number | null;
  max_trending?: number | null;
  max_scaling?: number | null;
  media_type?: MediaType;
  real_thumbnail_only?: boolean;
  product_only?: boolean;
  signals?: SignalFlag[];
  signals_mode?: "any" | "all";
  explicit_country_only?: boolean;
  exclude_industries?: string[];
  page_names?: string[];
  exclude_page_names?: string[];
  domains?: string[];
  exclude_domains?: string[];
  page_ads_count_min?: number | null;
  page_ads_count_max?: number | null;
  domain_ads_count_min?: number | null;
  domain_ads_count_max?: number | null;
  sort_by?: ScanSortBy;
  sort_order?: ScanSortOrder;
}

export interface ScanSet {
  id: string;
  name: string;
  criteria: Criteria;
  criteria_version: number;
  telegram_enabled: boolean;
  is_active: boolean;
  baseline_version: number;
  created_at: string;
  updated_at: string;
  last_run_at: string | null;
  last_run_status: "running" | "succeeded" | "failed" | null;
}

export interface Limits {
  sets: number;
  manual_runs_per_day: number;
  keywords_per_set: number;
  exclude_keywords_per_set: number;
  results_per_run: number;
  telegram_messages_per_day: number;
  telegram_enabled: boolean;
  candidate_cap: number;
}

export interface Meta {
  plan: Plan;
  limits: Limits;
  enums: {
    countries: string[];
    industries: string[];
    keyword_modes: string[];
    statuses: string[];
    destinations: string[];
    spend_tiers?: string[];
    media_types?: string[];
    signals?: string[];
    sort_by?: string[];
    sort_orders?: string[];
  };
  data: {
    analyzed_at: string | null;
    last_seen_max: string | null;
    // Optional newer backend fields; FE falls back to last_seen_max/analyzed_at.
    data_as_of?: string | null;
    stale?: boolean | null;
  };
}

export interface Quota {
  plan: Plan;
  limits: Limits;
  usage: {
    sets: number;
    manual_runs_today: number;
    telegram_messages_today: number;
  };
  date: string;
}

export type ScanResultState = "baseline" | "new" | "seen" | "renotified";

export type LandingStatus = "alive" | "dead" | "unknown" | "not_checked";

export type MatchedField = "text" | "headline" | "description";

export interface ScanResult {
  product_key: string;
  ad_archive_id: string;
  duplicate_group_key: string | null;
  page_name: string | null;
  text: string | null;
  headline: string | null;
  description: string | null;
  thumbnail_r2: string | null;
  countries: string[];
  industry: string | null;
  duplicate_count: number;
  duration_days: number | null;
  start_date: string | null;
  last_seen: string | null;
  status: "active" | "paused";
  destination: "messenger" | "landing" | "unknown";
  landing_status: LandingStatus;
  landing_url: string | null;
  ad_library_url: string | null;
  estimated_spend_usd: number | null;
  estimated_reach: number | null;
  scaling_score: number | null;
  matched_keywords: string[];
  matched_field: MatchedField;
  matched_snippet: string;
  state: ScanResultState;
  first_seen_at: string;
  last_notified_at: string | null;
  previous_duplicate_count: number | null;

  // Extended optional fields from newer snapshots
  media_type?: "image" | "video" | "unknown" | null;
  estimated_spend_tier?: string | null;
  score?: number | null;
  trending_score?: number | null;
  age_days?: number | null;
  domain?: string | null;
  page_ads_count?: number | null;
  domain_ads_count?: number | null;
  signals?: string[];
  country_inferred?: boolean | null;
}

export interface ScanRunDiagnostics {
  es_total?: number | null;
  candidate_count?: number | null;
  truncated?: boolean | null;
  zero_reason?: string | null;
  reason?: string | null;
  hints?: string[];
  hint?: string | null;
  data_as_of?: string | null;
  stale?: boolean | null;
  [key: string]: unknown;
}

export interface ScanRunError {
  code: string;
  message: string;
}

export interface ScanRun {
  id: string;
  scan_set_id: string;
  trigger: "manual" | "scheduled";
  status: "running" | "succeeded" | "failed";
  criteria_version: number;
  criteria_snapshot: Criteria;
  data_analyzed_at: string | null;
  data_last_seen_max: string | null;
  candidate_count: number;
  result_count: number;
  new_count: number;
  renotified_count: number;
  truncated: boolean;
  // Optional newer backend diagnostics; all rendered only when present.
  data_as_of?: string | null;
  stale?: boolean | null;
  es_total?: number | null;
  zero_reason?: string | null;
  reason_hints?: string[];
  diagnostics?: ScanRunDiagnostics | null;
  error: ScanRunError | null;
  started_at: string;
  finished_at: string | null;
  results: ScanResult[];
}

export type ScanRunSummary = Omit<ScanRun, "results">;

export interface ScanApiErrorPayload {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export type ScanEnvelope<T> =
  | { ok: true; data: T }
  | { ok: false; error: ScanApiErrorPayload };

export interface TelegramStatusResponse {
  connected: boolean;
  telegram_username: string | null;
  connected_at: string | null;
  plan?: string;
  follows_count?: number;
  follows_limit?: number;
}

export interface TelegramLinkResponse {
  deep_link: string;
  expires_in_minutes: number;
}
