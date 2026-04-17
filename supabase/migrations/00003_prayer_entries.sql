create table if not exists public.prayer_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  type text,
  created_at timestamptz default now()
);

alter table public.prayer_entries enable row level security;

create policy "Users can read own prayer_entries"
  on public.prayer_entries for select
  using (auth.uid() = user_id);

create policy "Users can insert own prayer_entries"
  on public.prayer_entries for insert
  with check (auth.uid() = user_id);

create policy "Users can update own prayer_entries"
  on public.prayer_entries for update
  using (auth.uid() = user_id);

create policy "Users can delete own prayer_entries"
  on public.prayer_entries for delete
  using (auth.uid() = user_id);
