-- Huwayda Line storefront editor and stories migration
create table if not exists public.site_settings (
 id text primary key,
 value jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
drop policy if exists "Public can read storefront settings" on public.site_settings;
create policy "Public can read storefront settings" on public.site_settings for select using (id = 'storefront');
drop policy if exists "Admin can manage storefront settings" on public.site_settings;
create policy "Admin can manage storefront settings" on public.site_settings for all to authenticated using (true) with check (true);

create table if not exists public.stories (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 media_url text not null,
 media_type text not null default 'image' check (media_type in ('image','video')),
 featured boolean not null default false,
 active boolean not null default true,
 expires_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists stories_active_created_idx on public.stories(active, created_at desc);
alter table public.stories enable row level security;
drop policy if exists "Public can view active stories" on public.stories;
create policy "Public can view active stories" on public.stories for select using (active = true and (featured = true or expires_at is null or expires_at > now()));
drop policy if exists "Admin can manage stories" on public.stories;
create policy "Admin can manage stories" on public.stories for all to authenticated using (true) with check (true);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('story-media','story-media',true,36700160,array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
on conflict (id) do update set public=true,file_size_limit=36700160,allowed_mime_types=array['image/jpeg','image/png','image/webp','video/mp4','video/webm'];
drop policy if exists "Public can view story media" on storage.objects;
create policy "Public can view story media" on storage.objects for select using(bucket_id='story-media');
drop policy if exists "Admin can upload story media" on storage.objects;
create policy "Admin can upload story media" on storage.objects for insert to authenticated with check(bucket_id='story-media');
drop policy if exists "Admin can delete story media" on storage.objects;
create policy "Admin can delete story media" on storage.objects for delete to authenticated using(bucket_id='story-media');
