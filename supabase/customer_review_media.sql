-- Customer review media and homepage reel curation for Huwayda Line
alter table public.reviews
  drop constraint if exists reviews_product_id_fkey,
  drop constraint if exists reviews_comment_check,
  drop constraint if exists reviews_status_check;
alter table public.reviews
  alter column product_id type text using product_id::text,
  alter column comment set default '';
alter table public.reviews
  add column if not exists media jsonb not null default '[]'::jsonb,
  add column if not exists featured_home boolean not null default false;
alter table public.reviews
  add constraint reviews_comment_check check (char_length(trim(coalesce(comment,''))) between 0 and 1200),
  add constraint reviews_status_check check (status in ('pending','approved','rejected')),
  add constraint reviews_media_max_three_check check (jsonb_typeof(media) = 'array' and jsonb_array_length(media) <= 3);
create index if not exists reviews_homepage_idx on public.reviews(featured_home, created_at desc)
  where status = 'approved' and featured_home = true;
drop policy if exists "Public can view approved reviews" on public.reviews;
create policy "Public can view approved reviews" on public.reviews for select to anon, authenticated using (status = 'approved');
drop policy if exists "Public can submit pending reviews" on public.reviews;
create policy "Public can submit pending reviews" on public.reviews for insert to anon, authenticated
  with check (status = 'pending' and featured_home = false and char_length(trim(author)) between 1 and 60
    and char_length(trim(coalesce(comment,''))) between 0 and 1200 and rating between 1 and 5
    and jsonb_typeof(media) = 'array' and jsonb_array_length(media) <= 3);
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('customer-reviews','customer-reviews',true,20971520,array['image/jpeg','image/png','image/webp','video/mp4'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Public can upload customer review media" on storage.objects;
create policy "Public can upload customer review media" on storage.objects for insert to anon, authenticated
  with check (bucket_id='customer-reviews' and (storage.foldername(name))[1]='reviews');
drop policy if exists "Public can view customer review media" on storage.objects;
create policy "Public can view customer review media" on storage.objects for select to anon, authenticated using (bucket_id='customer-reviews');
drop policy if exists "Authenticated admins can delete customer review media" on storage.objects;
create policy "Authenticated admins can delete customer review media" on storage.objects for delete to authenticated using (bucket_id='customer-reviews');
insert into public.reviews (product_id,author,rating,comment,status,created_at)
select item->>'productId',item->>'author',greatest(1,least(5,coalesce((item->>'rating')::integer,5))),
       coalesce(item->>'comment',''),
       case when item->>'status' in ('approved','pending') then item->>'status' else 'pending' end,
       coalesce((item->>'date')::date::timestamptz,now())
from public.storefront_state s cross join lateral jsonb_array_elements(coalesce(s.state->'reviews','[]'::jsonb)) item
where s.id='main' and not exists (select 1 from public.reviews r where r.product_id=item->>'productId'
  and r.author=item->>'author' and r.comment=coalesce(item->>'comment',''));
grant select,insert on public.reviews to anon;
grant select,insert,update,delete on public.reviews to authenticated;
