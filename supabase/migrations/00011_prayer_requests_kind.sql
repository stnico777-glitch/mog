alter table if exists public.prayer_requests
  add column if not exists kind text not null default 'prayer';

create index if not exists idx_prayer_requests_kind_created_at
  on public.prayer_requests(kind, created_at desc);

