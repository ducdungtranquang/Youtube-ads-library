-- Optional, idempotent: lease/heartbeat uses search_cache.updated_at.
-- Run in Supabase SQL Editor only if updated_at/search_type/result_data
-- columns are missing (live schema may already have them; code assumes them).
alter table public.search_cache add column if not exists updated_at timestamptz not null default now();
alter table public.search_cache add column if not exists search_type text;
alter table public.search_cache add column if not exists result_data jsonb;
create index if not exists idx_search_cache_pending_lease
  on public.search_cache (status, search_type, updated_at);
