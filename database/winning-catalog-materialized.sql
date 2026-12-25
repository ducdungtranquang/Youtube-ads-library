-- Winning Products materialized catalog (run once in Supabase SQL Editor).
-- Service-role only: snapshots contain paid links/reasons and must never be
-- readable by anon/authenticated clients. API routes redact by plan.

create extension if not exists pgcrypto;

create table if not exists public.winning_catalog_snapshots (
  id uuid primary key default gen_random_uuid(),
  catalog text not null check (catalog in ('main', 'china')),
  version bigint generated always as identity,
  source_hash text not null,
  generated_at timestamptz not null default now(),
  item_count integer not null default 0,
  payload jsonb not null,
  stats jsonb not null default '{}'::jsonb,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_winning_catalog_snapshots_catalog_version
  on public.winning_catalog_snapshots (catalog, version desc);
create index if not exists idx_winning_catalog_snapshots_source
  on public.winning_catalog_snapshots (catalog, source_hash, generated_at desc);

create table if not exists public.winning_catalog_current (
  catalog text primary key check (catalog in ('main', 'china')),
  snapshot_id uuid not null references public.winning_catalog_snapshots(id),
  version bigint not null,
  source_hash text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.winning_image_validation_cache (
  url_hash text primary key,
  url text not null,
  status text not null check (status in ('valid', 'dead', 'unknown')),
  reason text not null,
  checked_at timestamptz not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index if not exists idx_winning_image_validation_expires
  on public.winning_image_validation_cache (expires_at);

create table if not exists public.winning_image_recovery_cache (
  cache_key text primary key,
  product_id text,
  ad_id text,
  candidates jsonb not null default '[]'::jsonb,
  source text,
  reason text,
  checked_at timestamptz not null,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index if not exists idx_winning_image_recovery_expires
  on public.winning_image_recovery_cache (expires_at);

create table if not exists public.winning_catalog_sync_locks (
  catalog text primary key check (catalog in ('main', 'china')),
  lock_token uuid,
  locked_until timestamptz,
  last_started_at timestamptz,
  last_finished_at timestamptz,
  last_error text,
  updated_at timestamptz not null default now()
);

create or replace function public.publish_winning_catalog_snapshot(
  p_catalog text,
  p_source_hash text,
  p_generated_at timestamptz,
  p_item_count integer,
  p_payload jsonb,
  p_stats jsonb,
  p_meta jsonb
) returns table (snapshot_id uuid, version bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_version bigint;
begin
  insert into public.winning_catalog_snapshots
    (catalog, source_hash, generated_at, item_count, payload, stats, meta)
  values
    (p_catalog, p_source_hash, p_generated_at, p_item_count, p_payload, p_stats, p_meta)
  returning id, winning_catalog_snapshots.version into v_id, v_version;

  insert into public.winning_catalog_current
    (catalog, snapshot_id, version, source_hash, updated_at)
  values (p_catalog, v_id, v_version, p_source_hash, now())
  on conflict (catalog) do update
    set snapshot_id = excluded.snapshot_id,
        version = excluded.version,
        source_hash = excluded.source_hash,
        updated_at = excluded.updated_at
    where public.winning_catalog_current.version < excluded.version;

  return query select v_id, v_version;
end;
$$;

create or replace function public.claim_winning_catalog_sync(
  p_catalog text,
  p_lock_token uuid,
  p_lease_seconds integer default 600
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claimed boolean := false;
begin
  insert into public.winning_catalog_sync_locks
    (catalog, lock_token, locked_until, last_started_at, last_error, updated_at)
  values
    (p_catalog, p_lock_token, now() + make_interval(secs => p_lease_seconds), now(), null, now())
  on conflict (catalog) do update
    set lock_token = excluded.lock_token,
        locked_until = excluded.locked_until,
        last_started_at = excluded.last_started_at,
        last_error = null,
        updated_at = excluded.updated_at
    where public.winning_catalog_sync_locks.locked_until is null
       or public.winning_catalog_sync_locks.locked_until < now()
  returning true into v_claimed;
  return coalesce(v_claimed, false);
end;
$$;

create or replace function public.release_winning_catalog_sync(
  p_catalog text,
  p_lock_token uuid,
  p_error text default null
) returns void
language sql
security definer
set search_path = public
as $$
  update public.winning_catalog_sync_locks
     set locked_until = null,
         lock_token = null,
         last_finished_at = now(),
         last_error = p_error,
         updated_at = now()
   where catalog = p_catalog and lock_token = p_lock_token;
$$;

alter table public.winning_catalog_snapshots enable row level security;
alter table public.winning_catalog_current enable row level security;
alter table public.winning_image_validation_cache enable row level security;
alter table public.winning_image_recovery_cache enable row level security;
alter table public.winning_catalog_sync_locks enable row level security;

revoke all on public.winning_catalog_snapshots from anon, authenticated, public;
revoke all on public.winning_catalog_current from anon, authenticated, public;
revoke all on public.winning_image_validation_cache from anon, authenticated, public;
revoke all on public.winning_image_recovery_cache from anon, authenticated, public;
revoke all on public.winning_catalog_sync_locks from anon, authenticated, public;
grant all on public.winning_catalog_snapshots to service_role;
grant all on public.winning_catalog_current to service_role;
grant all on public.winning_image_validation_cache to service_role;
grant all on public.winning_image_recovery_cache to service_role;
grant all on public.winning_catalog_sync_locks to service_role;

revoke all on function public.publish_winning_catalog_snapshot(text,text,timestamptz,integer,jsonb,jsonb,jsonb) from anon, authenticated, public;
revoke all on function public.claim_winning_catalog_sync(text,uuid,integer) from anon, authenticated, public;
revoke all on function public.release_winning_catalog_sync(text,uuid,text) from anon, authenticated, public;
grant execute on function public.publish_winning_catalog_snapshot(text,text,timestamptz,integer,jsonb,jsonb,jsonb) to service_role;
grant execute on function public.claim_winning_catalog_sync(text,uuid,integer) to service_role;
grant execute on function public.release_winning_catalog_sync(text,uuid,text) to service_role;
