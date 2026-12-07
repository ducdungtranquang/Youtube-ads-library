-- Thêm cột theo dõi trạng thái hoạt động gần nhất (Last Seen) cho Admin
alter table public.user_profiles
  add column if not exists last_seen_at timestamptz,
  add column if not exists last_seen_path text;

create index if not exists idx_user_profiles_last_seen
  on public.user_profiles (last_seen_at desc);

