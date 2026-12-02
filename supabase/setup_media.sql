-- Huwayda Line / IGNITE storefront shared state + media storage
-- Run this once in Supabase Dashboard > SQL Editor.

create table if not exists public.storefront_state (
  id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.storefront_state enable row level security;

drop policy if exists "Public can read storefront state" on public.storefront_state;
create policy "Public can read storefront state"
  on public.storefront_state
  for select
  to anon, authenticated
  using (id = 'main');

drop policy if exists "Authenticated admins manage storefront state" on public.storefront_state;
create policy "Authenticated admins manage storefront state"
  on public.storefront_state
  for all
  to authenticated
  using (id = 'main')
  with check (id = 'main');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'huwayda-media',
  'huwayda-media',
  true,
  52428800,
  array[
    'image/jpeg','image/png','image/webp','image/gif','image/avif',
    'video/mp4','video/webm','video/quicktime','video/ogg'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view Huwayda media" on storage.objects;
create policy "Public can view Huwayda media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'huwayda-media');

drop policy if exists "Authenticated admins upload Huwayda media" on storage.objects;
create policy "Authenticated admins upload Huwayda media"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'huwayda-media');

drop policy if exists "Authenticated admins update Huwayda media" on storage.objects;
create policy "Authenticated admins update Huwayda media"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'huwayda-media')
  with check (bucket_id = 'huwayda-media');

drop policy if exists "Authenticated admins delete Huwayda media" on storage.objects;
create policy "Authenticated admins delete Huwayda media"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'huwayda-media');
