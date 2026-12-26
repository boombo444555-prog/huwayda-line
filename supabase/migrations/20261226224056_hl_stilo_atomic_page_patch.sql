create or replace function public.hl_stilo_sync_context()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'revision', s.revision,
    'products', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', p->'id', 'importSource', p->'importSource', 'importSourceId', p->'importSourceId',
        'title', p->'title','sku', p->'sku','barcode', p->'barcode','productNumber', p->'productNumber',
        'stiloRetailPrice',p->'stiloRetailPrice','stiloWholesalePrice',p->'stiloWholesalePrice',
        'wholesalePrice',p->'wholesalePrice','stiloSyncedAt',p->'stiloSyncedAt'
      )))
      from jsonb_array_elements(s.state->'products') p
    ), '[]'::jsonb)
  )
  from public.storefront_state s where s.id='main';
$$;

create or replace function public.hl_stilo_apply_page(p_expected_revision bigint, p_changes jsonb)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_state jsonb;
  v_revision bigint;
  v_products jsonb;
  v_existing jsonb;
  v_new jsonb;
begin
  if p_changes is null or jsonb_typeof(p_changes) <> 'array'
      or jsonb_array_length(p_changes) > 150 then
    raise exception 'Invalid Stilo page patch' using errcode='22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_changes) c
    where jsonb_typeof(c) <> 'object'
      or coalesce(c->>'importSource','') <> 'stilo'
      or coalesce(c->>'importSourceId','') !~ '^[0-9]+$'
      or coalesce(c->>'id','') <> 'stilo_' || (c->>'importSourceId')
  ) or exists (
    select 1 from jsonb_array_elements(p_changes) c group by c->>'importSourceId' having count(*)>1
  ) then raise exception 'Invalid or duplicate Stilo identifier' using errcode='22023'; end if;

  select s.state,s.revision into v_state,v_revision
  from public.storefront_state s where s.id='main' for update;
  if not found or v_revision is distinct from p_expected_revision then return false; end if;
  if jsonb_typeof(v_state->'products') <> 'array' then raise exception 'Invalid storefront products'; end if;
  if jsonb_array_length(p_changes)=0 then return true; end if;
  if exists (
     select 1 from jsonb_array_elements(v_state->'products') p
     where p->>'importSource'='stilo'
     group by coalesce(nullif(p->>'importSourceId',''),regexp_replace(p->>'id','^stilo_',''))
     having count(*)>1
  ) then raise exception 'Existing Stilo duplicate IDs'; end if;

  -- Replace only supplier-controlled fields in matching Stilo products.
  select coalesce(jsonb_agg(
    case when c.patch is null then e.product
         else e.product || coalesce((
          select jsonb_object_agg(k,v) from jsonb_each(c.patch) as t(k,v)
          where k in ('importSource','importSourceId','stockQuantity','sizes','finished',
                      'stiloRetailPrice','stiloWholesalePrice','wholesalePrice',
                      'stiloAttributes','stiloSourceCategory','stiloSyncedAt')
         ),'{}'::jsonb)
    end order by e.ord), '[]'::jsonb)
  into v_existing
  from jsonb_array_elements(v_state->'products') with ordinality e(product,ord)
  left join jsonb_array_elements(p_changes) c(patch)
    on e.product->>'importSource'='stilo'
    and coalesce(nullif(e.product->>'importSourceId',''),regexp_replace(e.product->>'id','^stilo_',''))=c.patch->>'importSourceId';

  -- Append an item only when its source and local identifiers do not exist.
  select coalesce(jsonb_agg(c.patch order by c.ord),'[]'::jsonb)
  into v_new
  from jsonb_array_elements(p_changes) with ordinality c(patch,ord)
  where not exists (
    select 1 from jsonb_array_elements(v_state->'products') p
    where p->>'id'=c.patch->>'id'
      or (p->>'importSource'='stilo' and coalesce(nullif(p->>'importSourceId',''),regexp_replace(p->>'id','^stilo_',''))=c.patch->>'importSourceId')
  );
  v_products:=v_existing||v_new;
  update public.storefront_state
    set state=jsonb_set(v_state,'{products}',v_products),updated_at=clock_timestamp()
    where id='main' and revision=p_expected_revision;
  return found;
end;
$$;

revoke all on function public.hl_stilo_sync_context() from public, anon, authenticated;
revoke all on function public.hl_stilo_apply_page(bigint,jsonb) from public, anon, authenticated;
grant execute on function public.hl_stilo_sync_context() to service_role;
grant execute on function public.hl_stilo_apply_page(bigint,jsonb) to service_role;
