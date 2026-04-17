create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content jsonb,
  preferences jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.routines enable row level security;

create policy "Users can read own routines"
  on public.routines for select
  using (auth.uid() = user_id);

create policy "Users can insert own routines"
  on public.routines for insert
  with check (auth.uid() = user_id);

create policy "Users can update own routines"
  on public.routines for update
  using (auth.uid() = user_id);
