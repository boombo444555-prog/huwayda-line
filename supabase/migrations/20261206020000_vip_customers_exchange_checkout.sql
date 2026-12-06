create table if not exists public.vip_customers (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  customer_name text not null,
  phone text not null,
  alternate_phone text not null default '',
  address text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists vip_customers_code_ci_uidx on public.vip_customers (lower(code));
alter table public.vip_customers enable row level security;
drop policy if exists "VIP management for authenticated admins" on public.vip_customers;
create policy "VIP management for authenticated admins" on public.vip_customers
  for all to authenticated using (true) with check (true);
revoke all on public.vip_customers from anon, public;
grant select, insert, update, delete on public.vip_customers to authenticated;

create or replace function public.lookup_vip_customer(p_code text)
returns table(customer_name text, phone text, alternate_phone text, address text)
language sql security definer set search_path = ''
as $$
  select v.customer_name,v.phone,v.alternate_phone,v.address
  from public.vip_customers v
  where v.active=true and lower(v.code)=lower(trim(coalesce(p_code,'')))
  limit 1;
$$;
revoke all on function public.lookup_vip_customer(text) from public;
grant execute on function public.lookup_vip_customer(text) to anon, authenticated;

-- The existing create_whatsapp_order function is replaced with the extended
-- atomic version below so VIP codes are validated and exchange price differences
-- are recalculated from the locked storefront product catalogue.
create or replace function public.create_whatsapp_order(
  p_customer_name text,p_phone text,p_alternate_phone text,p_address text,
  p_order_kind text,p_items jsonb
)
returns table(order_id uuid,order_number bigint,total numeric)
language plpgsql security definer set search_path = ''
as $function$
declare
  v_total numeric(12,2); v_id uuid; v_number bigint; v_state jsonb; v_products jsonb;
  v_item jsonb; v_product jsonb; v_old_product jsonb; v_deal jsonb;
  v_product_id text; v_old_product_id text; v_qty integer; v_remaining integer;
  v_deal_price numeric(12,2); v_mode text; v_exchange jsonb;
  v_old_price numeric(12,2); v_new_price numeric(12,2); v_difference numeric(12,2); v_vip_code text;
begin
  if coalesce(trim(p_customer_name),'')='' or coalesce(trim(p_phone),'')='' or coalesce(trim(p_address),'')=''
     or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 or jsonb_array_length(p_items)>100 then
    raise exception 'بيانات الطلب غير مكتملة';
  end if;
  if exists(select 1 from jsonb_array_elements(p_items) as item
    where coalesce(trim(item->>'title'),'')='' or coalesce(trim(item->>'sku'),'')=''
      or coalesce(item->>'size','')='' or coalesce(item->>'price','') !~ '^[0-9]+(\.[0-9]{1,2})?$'
      or coalesce(item->>'qty','') !~ '^[1-9][0-9]*$' or (item->>'qty')::integer>100) then
    raise exception 'تفاصيل أحد المنتجات غير صحيحة';
  end if;
  select state into v_state from public.storefront_state where id='main' for update;
  v_products:=coalesce(v_state->'products','[]'::jsonb);

  v_vip_code:=nullif(trim(p_items->0->'orderMeta'->>'vipCode'),'');
  if coalesce((p_items->0->'orderMeta'->>'isVip')::boolean,false) then
    if v_vip_code is null or not exists(select 1 from public.vip_customers where active=true and lower(code)=lower(v_vip_code)) then
      raise exception 'رمز VIP غير صحيح أو غير فعال';
    end if;
  end if;

  v_exchange:=p_items->0->'orderMeta'->'exchangeDetails';
  if v_exchange is not null then
    if coalesce(trim(p_order_kind),'')<>'تبديل' or jsonb_array_length(p_items)<>1 then raise exception 'بيانات طلب التبديل غير صحيحة'; end if;
    v_old_product_id:=v_exchange->>'oldProductId';v_product_id:=p_items->0->>'productId';
    if v_product_id is distinct from v_exchange->>'newProductId' or p_items->0->>'size' is distinct from v_exchange->>'newSize' then
      raise exception 'بيانات القطعة البديلة غير متطابقة';
    end if;
    if (v_exchange->>'exchangeMode'='same' and v_exchange->>'oldSize'=v_exchange->>'newSize')
       or (v_exchange->>'exchangeMode'='other' and v_old_product_id=v_product_id) then
      raise exception 'يجب اختيار مقاس مختلف أو قطعة ثانية مختلفة';
    end if;
    select value into v_old_product from jsonb_array_elements(v_products) where value->>'id'=v_old_product_id limit 1;
    select value into v_product from jsonb_array_elements(v_products) where value->>'id'=v_product_id limit 1;
    if v_old_product is null or v_product is null then raise exception 'تعذر العثور على المنتج القديم أو البديل'; end if;
    if not exists(select 1 from jsonb_array_elements_text(coalesce(v_old_product->'sizes','[]'::jsonb)) as old_size(size) where old_size.size=v_exchange->>'oldSize')
       or not exists(select 1 from jsonb_array_elements_text(coalesce(v_product->'sizes','[]'::jsonb)) as new_size(size) where new_size.size=p_items->0->>'size') then
      raise exception 'المقاس المحدد غير متوفر لهذا المنتج';
    end if;
    v_old_price:=(v_old_product->>'price')::numeric;v_new_price:=(v_product->>'price')::numeric;
    v_difference:=round(v_new_price-v_old_price,2);v_total:=greatest(0,v_difference);
    p_items:=jsonb_set(p_items,'{0,price}',to_jsonb(v_total),true);
    p_items:=jsonb_set(p_items,'{0,orderMeta,exchangeDetails,oldProductPrice}',to_jsonb(v_old_price),true);
    p_items:=jsonb_set(p_items,'{0,orderMeta,exchangeDetails,newProductPrice}',to_jsonb(v_new_price),true);
    p_items:=jsonb_set(p_items,'{0,orderMeta,exchangeDetails,priceDifference}',to_jsonb(v_difference),true);
    p_items:=jsonb_set(p_items,'{0,orderMeta,exchangeDetails,creditAmount}',to_jsonb(greatest(0,-v_difference)),true);
  else
    select round(sum((item->>'price')::numeric*(item->>'qty')::integer),2) into v_total from jsonb_array_elements(p_items) as item;
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce((v_item->>'dealApplied')::boolean,false) then
      v_product_id:=v_item->>'productId';v_qty:=(v_item->>'qty')::integer;
      select value into v_product from jsonb_array_elements(v_products) where value->>'id'=v_product_id limit 1;
      if v_product is null then raise exception 'المنتج المرتبط بالصفقة غير موجود'; end if;
      v_deal:=v_product->'flashDeal';
      if coalesce((v_deal->>'enabled')::boolean,false) is not true then raise exception 'انتهت الصفقة السريعة لهذا المنتج'; end if;
      v_mode:=v_deal->>'mode';v_deal_price:=(v_deal->>'price')::numeric;
      if round((v_item->>'price')::numeric,2)<>round(v_deal_price,2) then raise exception 'تغير سعر الصفقة؛ حدّث السلة وحاول مرة أخرى'; end if;
      if v_mode='quantity' then
        v_remaining:=coalesce((v_deal->>'remainingQuantity')::integer,0);if v_remaining<v_qty then raise exception 'الكمية المتبقية من الصفقة لا تكفي'; end if;
      elsif v_mode='time' then
        if nullif(v_deal->>'startsAt','') is null or nullif(v_deal->>'endsAt','') is null
           or statement_timestamp()<(v_deal->>'startsAt')::timestamptz or statement_timestamp()>=(v_deal->>'endsAt')::timestamptz then raise exception 'انتهت مدة الصفقة السريعة'; end if;
      else raise exception 'نوع الصفقة غير صالح'; end if;
    end if;
  end loop;

  insert into public.orders(customer_name,phone,alternate_phone,address,total,status,order_data,order_kind)
  values(trim(p_customer_name),trim(p_phone),coalesce(trim(p_alternate_phone),''),trim(p_address),v_total,'pending',p_items,coalesce(nullif(trim(p_order_kind),''),'شراء'))
  returning id,public.orders.order_number into v_id,v_number;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce((v_item->>'dealApplied')::boolean,false)
       and (select value->'flashDeal'->>'mode' from jsonb_array_elements(v_products) where value->>'id'=v_item->>'productId' limit 1)='quantity' then
      v_product_id:=v_item->>'productId';v_qty:=(v_item->>'qty')::integer;
      select value into v_product from jsonb_array_elements(v_products) where value->>'id'=v_product_id limit 1;
      v_remaining:=(v_product->'flashDeal'->>'remainingQuantity')::integer;
      v_products:=(select jsonb_agg(case when value->>'id'=v_product_id then jsonb_set(value,'{flashDeal,remainingQuantity}',to_jsonb(v_remaining-v_qty),true) else value end order by ordinality) from jsonb_array_elements(v_products) with ordinality);
    end if;
  end loop;
  if v_state is not null and v_products is distinct from coalesce(v_state->'products','[]'::jsonb) then
    update public.storefront_state set state=jsonb_set(v_state,'{products}',v_products,true),updated_at=now() where id='main';
  end if;
  return query select v_id,v_number,v_total;
end;
$function$;
