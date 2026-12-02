-- Huwayda Line: inventory, orders, and sales analytics
-- Run once in Supabase SQL Editor after the existing schema.sql and editor.sql.

alter table public.products
  add column if not exists variants jsonb not null default '[]'::jsonb,
  add column if not exists track_inventory boolean not null default true;
-- Existing catalog items have no per-size quantities yet; keep them sellable without stock tracking.
update public.products set track_inventory=false where variants='[]'::jsonb;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  alternate_phone text default '',
  address text not null,
  total numeric(12,2) not null default 0,
  status text not null default 'pending'
    check (status in ('pending','confirmed','received','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_code text not null,
  product_name text not null,
  category text not null,
  size text not null default '',
  quantity integer not null check (quantity > 0),
  unit_price numeric(10,2) not null,
  line_total numeric(12,2) not null
);
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);
create index if not exists order_items_order_idx on public.order_items(order_id);
create index if not exists order_items_product_idx on public.order_items(product_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
drop policy if exists "Admin can read orders" on public.orders;
create policy "Admin can read orders" on public.orders for select to authenticated using (true);
drop policy if exists "Admin can update orders" on public.orders;
create policy "Admin can update orders" on public.orders for update to authenticated using (true) with check (true);
drop policy if exists "Admin can read order items" on public.order_items;
create policy "Admin can read order items" on public.order_items for select to authenticated using (true);

-- Public checkout creates a pending order, but never changes inventory.
create or replace function public.create_store_order(
  p_customer_name text,
  p_phone text,
  p_alternate_phone text,
  p_address text,
  p_items jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_size text;
  v_total numeric(12,2) := 0;
begin
  if coalesce(trim(p_customer_name),'') = '' or coalesce(trim(p_phone),'') = ''
     or coalesce(trim(p_address),'') = '' or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'بيانات الطلب غير مكتملة';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := greatest(1, coalesce((v_item->>'quantity')::integer,1));
    v_size := coalesce(v_item->>'size','');
    select * into v_product from public.products
      where id = (v_item->>'product_id')::uuid and active = true;
    if not found then raise exception 'أحد المنتجات لم يعد متاحاً'; end if;
    if v_product.track_inventory then
      if not exists (
        select 1 from jsonb_array_elements(v_product.variants) x
        where x->>'size' = v_size and coalesce((x->>'stock')::integer,0) >= v_qty
      ) then raise exception 'المخزون غير كافٍ للمقاس %', v_size; end if;
    end if;
    v_total := v_total + v_product.price * v_qty;
  end loop;

  insert into public.orders(customer_name,phone,alternate_phone,address,total)
  values(trim(p_customer_name),trim(p_phone),coalesce(trim(p_alternate_phone),''),trim(p_address),v_total)
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := greatest(1, coalesce((v_item->>'quantity')::integer,1));
    v_size := coalesce(v_item->>'size','');
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid;
    insert into public.order_items(order_id,product_id,product_code,product_name,category,size,quantity,unit_price,line_total)
    values(v_order_id,v_product.id,v_product.code,v_product.name,v_product.category,v_size,v_qty,v_product.price,v_product.price*v_qty);
  end loop;
  return v_order_id;
end;
$$;
revoke all on function public.create_store_order(text,text,text,text,jsonb) from public;
grant execute on function public.create_store_order(text,text,text,text,jsonb) to anon, authenticated;

-- Only the signed-in administrator can change order status.
-- Inventory is deducted exactly once when status becomes "received".
create or replace function public.admin_set_order_status(p_order_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_status text;
  v_line record;
  v_variants jsonb;
  v_found boolean;
  v_idx integer;
  v_stock integer;
begin
  if auth.uid() is null then raise exception 'غير مصرح'; end if;
  if p_status not in ('pending','confirmed','received','cancelled') then raise exception 'حالة غير صحيحة'; end if;

  select status into v_old_status from public.orders where id=p_order_id for update;
  if not found then raise exception 'الطلب غير موجود'; end if;
  if v_old_status = p_status then return; end if;

  if p_status = 'received' and v_old_status <> 'received' then
    for v_line in select * from public.order_items where order_id=p_order_id
    loop
      select variants into v_variants from public.products where id=v_line.product_id and track_inventory=true for update;
      if not found then continue; end if;
      v_found := false; v_idx := 0;
      for v_idx in 0..greatest(jsonb_array_length(coalesce(v_variants,'[]'::jsonb))-1,0)
      loop
        if v_variants->v_idx->>'size' = v_line.size then
          v_stock := coalesce((v_variants->v_idx->>'stock')::integer,0);
          if v_stock < v_line.quantity then
            raise exception 'المخزون غير كافٍ للمنتج % والمقاس %',v_line.product_name,v_line.size;
          end if;
          v_variants := jsonb_set(v_variants, array[v_idx::text,'stock'], to_jsonb(v_stock-v_line.quantity), false);
          v_found := true; exit;
        end if;
      end loop;
      if not v_found then raise exception 'المقاس % غير موجود للمنتج %',v_line.size,v_line.product_name; end if;
      update public.products set variants=v_variants, updated_at=now() where id=v_line.product_id;
    end loop;
  elsif v_old_status = 'received' and p_status = 'cancelled' then
    for v_line in select * from public.order_items where order_id=p_order_id
    loop
      select variants into v_variants from public.products where id=v_line.product_id and track_inventory=true for update;
      if not found then continue; end if;
      for v_idx in 0..greatest(jsonb_array_length(coalesce(v_variants,'[]'::jsonb))-1,0)
      loop
        if v_variants->v_idx->>'size' = v_line.size then
          v_stock := coalesce((v_variants->v_idx->>'stock')::integer,0);
          v_variants := jsonb_set(v_variants, array[v_idx::text,'stock'], to_jsonb(v_stock+v_line.quantity), false);
          update public.products set variants=v_variants, updated_at=now() where id=v_line.product_id;
          exit;
        end if;
      end loop;
    end loop;
  end if;

  update public.orders set status=p_status, updated_at=now() where id=p_order_id;
end;
$$;
revoke all on function public.admin_set_order_status(uuid,text) from public;
grant execute on function public.admin_set_order_status(uuid,text) to authenticated;
