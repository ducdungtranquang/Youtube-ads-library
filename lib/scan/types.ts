export type Plan = "free" | "unlimited" | "ultra";

export type ScanCountry = "VN" | "TH" | "LA" | "KH" | "ID" | "OTHER";

export type KeywordMode = "any" | "all";

export type ScanStatus = "active" | "paused" | "all";

export type ScanDestination = "messenger" | "landing" | "all";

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
  };
  data: {
    analyzed_at: string | null;
    last_seen_max: string | null;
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

