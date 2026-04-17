insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

create policy "Authenticated users can upload to post-images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'post-images');

create policy "Public read for post-images"
  on storage.objects for select
  to public
  using (bucket_id = 'post-images');

create policy "Users can update own objects in post-images"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'post-images' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can delete own objects in post-images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'post-images' and auth.uid()::text = (storage.foldername(name))[1]);
