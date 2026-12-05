-- Adds the 'ready' state used by the Huwayda Line order dashboard.
-- Applied to Supabase project gncspfvtskehsofsoity.

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('pending','ready','shipped','deferred','cancelled'));
