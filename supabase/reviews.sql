-- Huwayda Line: public product reviews with administrator moderation
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  author text not null check (char_length(trim(author)) between 1 and 60),
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(trim(comment)) between 3 and 1200),
  status text not null default 'pending' check (status in ('pending','approved')),
  created_at timestamptz not null default now()
);
create index if not exists reviews_product_status_created_idx
  on public.reviews(product_id, status, created_at desc);
alter table public.reviews enable row level security;

drop policy if exists "Public can view approved reviews" on public.reviews;
create policy "Public can view approved reviews"
  on public.reviews for select
  using (status = 'approved');

drop policy if exists "Public can submit pending reviews" on public.reviews;
create policy "Public can submit pending reviews"
  on public.reviews for insert to anon, authenticated
  with check (
    status = 'pending'
    and char_length(trim(author)) between 1 and 60
    and char_length(trim(comment)) between 3 and 1200
    and rating between 1 and 5
  );

drop policy if exists "Admin can manage reviews" on public.reviews;
create policy "Admin can manage reviews"
  on public.reviews for all to authenticated
  using (true) with check (true);
