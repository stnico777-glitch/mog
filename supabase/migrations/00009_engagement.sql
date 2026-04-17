create table if not exists public.daily_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  progress_date date not null,
  prayer_completed boolean not null default false,
  scripture_completed boolean not null default false,
  journal_completed boolean not null default false,
  workout_completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, progress_date)
);

create table if not exists public.app_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_name text not null,
  event_date date not null default now()::date,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_daily_progress_user_date on public.daily_progress(user_id, progress_date desc);
create index if not exists idx_app_events_user_created on public.app_events(user_id, created_at desc);
create index if not exists idx_app_events_name_date on public.app_events(event_name, event_date desc);

alter table public.daily_progress enable row level security;
alter table public.app_events enable row level security;

create policy "Users can read own daily_progress"
  on public.daily_progress for select
  using (auth.uid() = user_id);

create policy "Users can insert own daily_progress"
  on public.daily_progress for insert
  with check (auth.uid() = user_id);

create policy "Users can update own daily_progress"
  on public.daily_progress for update
  using (auth.uid() = user_id);

create policy "Users can read own app_events"
  on public.app_events for select
  using (auth.uid() = user_id);

create policy "Users can insert own app_events"
  on public.app_events for insert
  with check (auth.uid() = user_id);
