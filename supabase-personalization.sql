create table public.user_searches (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade, -- null = khách
  keyword text not null,
  keyword_norm text not null,   -- lowercase, trim, gộp khoảng trắng
  country text,                 -- 'vn'|'th'|'kh'|'la'|'other'|null
  industry text,
  result_total int,
  created_at timestamptz default now() not null
);
create index idx_user_searches_user_time on public.user_searches (user_id, created_at desc);
create index idx_user_searches_kw_time on public.user_searches (keyword_norm, created_at desc);
alter table public.user_searches enable row level security;
create policy "users read own searches" on public.user_searches for select using (auth.uid() = user_id);
-- Không có policy insert cho anon/authenticated: backend ghi bằng service_role.

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  markets text[] not null default '{}',      -- 'vn','th','kh','la','other'
  industries text[] not null default '{}',   -- value đúng như bộ lọc ngành đang dùng
  budget_range text,  -- 'under_10m'|'10_50m'|'50_200m'|'200m_1b'|'over_1b'|'none'
  use_case text,      -- 'find_winning'|'spy_competitor'|'research'|'other'
  onboarded_at timestamptz,
  onboarding_skipped_at timestamptz,
  updated_at timestamptz default now() not null
);
alter table public.user_preferences enable row level security;
create policy "users manage own preferences" on public.user_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace view public.keyword_demand_7d as
select keyword_norm, coalesce(country,'all') as country, count(*) as searches,
  count(distinct user_id) as distinct_users, round(avg(result_total)) as avg_results,
  max(created_at) as last_searched_at
from public.user_searches
where created_at >= now() - interval '7 days' and keyword_norm <> ''
group by keyword_norm, coalesce(country,'all')
order by distinct_users desc, searches desc;

