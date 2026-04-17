create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  caption text,
  description text,
  image_url text,
  likes integer default 0,
  created_at timestamptz default now()
);

alter table public.posts enable row level security;

create policy "Anyone authenticated can read posts"
  on public.posts for select
  to authenticated
  using (true);

create policy "Users can insert own posts"
  on public.posts for insert
  with check (auth.uid() = user_id);

create policy "Users can update own posts"
  on public.posts for update
  using (auth.uid() = user_id);

create policy "Users can delete own posts"
  on public.posts for delete
  using (auth.uid() = user_id);
