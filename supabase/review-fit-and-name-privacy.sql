-- Optional fit measurements and explicit full-name display consent for product reviews.
alter table public.reviews
  add column if not exists height numeric(5,2),
  add column if not exists weight numeric(5,2),
  add column if not exists show_full_name boolean not null default false;

alter table public.reviews
  drop constraint if exists reviews_height_range_check,
  add constraint reviews_height_range_check check (height is null or height between 50 and 250),
  drop constraint if exists reviews_weight_range_check,
  add constraint reviews_weight_range_check check (weight is null or weight between 20 and 250);

comment on column public.reviews.height is 'Optional reviewer height in centimeters';
comment on column public.reviews.weight is 'Optional reviewer weight in kilograms';
comment on column public.reviews.show_full_name is 'Explicit consent to display the reviewer full name publicly';