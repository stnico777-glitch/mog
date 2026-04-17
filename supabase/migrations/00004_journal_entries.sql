create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  mood text,
  prompt_id text,
  prompt_text text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.journal_entries enable row level security;

create policy "Users can read own journal_entries"
  on public.journal_entries for select
  using (auth.uid() = user_id);

create policy "Users can insert own journal_entries"
  on public.journal_entries for insert
  with check (auth.uid() = user_id);

create policy "Users can update own journal_entries"
  on public.journal_entries for update
  using (auth.uid() = user_id);

create policy "Users can delete own journal_entries"
  on public.journal_entries for delete
  using (auth.uid() = user_id);
