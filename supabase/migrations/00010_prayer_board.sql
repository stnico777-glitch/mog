create table if not exists public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  requester_first_name text not null,
  title text not null,
  details text,
  category text,
  is_answered boolean not null default false,
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.prayer_request_prayers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (request_id, user_id)
);

create table if not exists public.prayer_request_comments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  commenter_first_name text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_prayer_requests (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (request_id, user_id)
);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_first_name text,
  type text not null,
  title text not null,
  body text not null,
  entity_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_prayer_requests_created_at on public.prayer_requests(created_at desc);
create index if not exists idx_prayer_requests_answered on public.prayer_requests(is_answered);
create index if not exists idx_prayer_request_prayers_request_id on public.prayer_request_prayers(request_id);
create index if not exists idx_prayer_request_comments_request_id on public.prayer_request_comments(request_id, created_at desc);
create index if not exists idx_saved_prayer_requests_user_id on public.saved_prayer_requests(user_id, created_at desc);
create index if not exists idx_user_notifications_user_id on public.user_notifications(user_id, is_read, created_at desc);

alter table public.prayer_requests enable row level security;
alter table public.prayer_request_prayers enable row level security;
alter table public.prayer_request_comments enable row level security;
alter table public.saved_prayer_requests enable row level security;
alter table public.user_notifications enable row level security;

create policy "Authenticated users can read prayer_requests"
  on public.prayer_requests for select
  using (auth.uid() is not null);

create policy "Users can insert own prayer_requests"
  on public.prayer_requests for insert
  with check (auth.uid() = user_id);

create policy "Users can update own prayer_requests"
  on public.prayer_requests for update
  using (auth.uid() = user_id);

create policy "Authenticated users can read prayer_request_prayers"
  on public.prayer_request_prayers for select
  using (auth.uid() is not null);

create policy "Users can insert own prayer_request_prayers"
  on public.prayer_request_prayers for insert
  with check (auth.uid() = user_id);

create policy "Authenticated users can read prayer_request_comments"
  on public.prayer_request_comments for select
  using (auth.uid() is not null);

create policy "Users can insert own prayer_request_comments"
  on public.prayer_request_comments for insert
  with check (auth.uid() = user_id);

create policy "Users can read own saved_prayer_requests"
  on public.saved_prayer_requests for select
  using (auth.uid() = user_id);

create policy "Users can insert own saved_prayer_requests"
  on public.saved_prayer_requests for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own saved_prayer_requests"
  on public.saved_prayer_requests for delete
  using (auth.uid() = user_id);

create policy "Users can read own user_notifications"
  on public.user_notifications for select
  using (auth.uid() = user_id);

create policy "Authenticated users can insert user_notifications"
  on public.user_notifications for insert
  with check (auth.uid() is not null);

create policy "Users can update own user_notifications"
  on public.user_notifications for update
  using (auth.uid() = user_id);
