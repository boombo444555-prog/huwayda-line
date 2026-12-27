create or replace function public.hl_stilo_auto_categories(p_apply boolean,p_assign boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 st jsonb; cats jsonb; prods jsonb; mapping jsonb; plan jsonb:='[]'::jsonb; g record; root_name text; root_id text; gender_name text; parent_id text; leaf text; target text; category jsonb; current_cat jsonb; root_alias text; gender_alias text; leaf_alias text; n int:=0; moved int:=0; group_move int; is_new boolean; new_prods jsonb;
begin
 if auth.uid() is null then raise exception 'Owner authentication required' using errcode='42501'; end if;
 select state into st from public.storefront_state where id='main' for update;
 if not found then raise exception 'Owner permission required' using errcode='42501'; end if;
 cats:=coalesce(st->'categories','[]'::jsonb);prods:=coalesce(st->'products','[]'::jsonb);
 mapping:=case when jsonb_typeof(st->'stiloCategoryMap')='object' then st->'stiloCategoryMap' else '{}'::jsonb end;
 for g in select btrim(p->>'stiloSourceCategory') as source,count(*)::int total from jsonb_array_elements(prods) p where p->>'importSource'='stilo' and coalesce(btrim(p->>'stiloSourceCategory'),'')<>'' group by 1 order by 1 loop
   target:=mapping->>g.source;is_new:=false;
   if target is null or not exists(select 1 from jsonb_array_elements(cats) c where c->>'id'=target) then
     root_name:=null;gender_name:=null;gender_alias:=null;root_id:=null;parent_id:=null;target:=null;
     if g.source ~ 'احذية|أحذية|حذاء' then
       root_name:='أحذية';root_alias:='^(احذية|احذيه)$';
       if g.source~'نسائي|ستاتي' then gender_name:='أحذية نسائية';gender_alias:='نسائ|ستاتي';
       elsif g.source~'رجالي' then gender_name:='أحذية رجالية';gender_alias:='رجال';
       elsif g.source~'اطفال|أطفال' then gender_name:='أحذية أطفال';gender_alias:='اطفال';
       elsif g.source~'كلا الجنسين' then gender_name:='أحذية لكلا الجنسين';gender_alias:='كلا الجنسين|مشترك';end if;
     elsif g.source~'ملابس' then
       root_name:='ملابس ستاتية';root_alias:='ملابس (شتوي|ستاتي|نسائ)';
     else
       root_name:='ستيلو';root_alias:='^ستيلو$';
     end if;
     select c->>'id' into root_id from jsonb_array_elements(cats) c where coalesce(c->>'parentId','')='' and regexp_replace(c->>'name','[أإآ]','ا','g')~root_alias order by case when c->>'name' like '%شتوي%' then 0 else 1 end limit 1;
     if root_id is null then
       root_id:='cat_stilo_'||replace(gen_random_uuid()::text,'-','');
       cats:=cats||jsonb_build_array(jsonb_build_object('id',root_id,'name',root_name,'parentId',null,'icon','fa-folder','prefix',case when root_name='أحذية' then 'SH' else 'PR' end,'visible',true,'homepageOrder',jsonb_array_length(cats),'homepageLimit',8,'whatsappTarget',''));n:=n+1;
     end if;
     parent_id:=root_id;
     if gender_name is not null then
       select c->>'id' into parent_id from jsonb_array_elements(cats) c where c->>'parentId'=root_id and regexp_replace(c->>'name','[أإآ]','ا','g')~gender_alias limit 1;
       if parent_id is null then
         if exists(select 1 from jsonb_array_elements(cats) c where c->>'id'=root_id and c->>'locked'='true') then continue;end if;
         parent_id:='cat_stilo_'||replace(gen_random_uuid()::text,'-','');
         cats:=cats||jsonb_build_array(jsonb_build_object('id',parent_id,'name',gender_name,'parentId',root_id,'icon','fa-folder','prefix','SH','visible',true,'homepageOrder',jsonb_array_length(cats),'homepageLimit',8,'whatsappTarget',''));n:=n+1;
       end if;
     end if;
     leaf:=btrim(regexp_replace(g.source,'^.*[-–—]',''));if leaf='' then leaf:=g.source;end if;
     leaf_alias:=case when leaf~'^(جكيت|جاكيت|جكيتات|جاكيتات)$' then '^(جكيت|جاكيت|جكيتات|جاكيتات)$' when leaf~'^(جزمة|جزم|بوات)$' then '^(جزمة|جزم|بوات)$' else null end;
     select c->>'id' into target from jsonb_array_elements(cats) c where c->>'parentId'=parent_id and (lower(btrim(c->>'name'))=lower(leaf) or (leaf_alias is not null and c->>'name'~leaf_alias)) order by case when c->>'name'=leaf then 0 else 1 end limit 1;
     if target is null then
       if exists(select 1 from jsonb_array_elements(cats) c where c->>'id'=parent_id and c->>'locked'='true') then continue;end if;
       target:='cat_stilo_'||replace(gen_random_uuid()::text,'-','');is_new:=true;
       select c into category from jsonb_array_elements(cats) c where c->>'id'=parent_id;
       cats:=cats||jsonb_build_array(jsonb_build_object('id',target,'name',leaf,'parentId',parent_id,'icon','fa-folder','prefix',coalesce(category->>'prefix','PR'),'visible',true,'homepageOrder',jsonb_array_length(cats),'homepageLimit',8,'whatsappTarget',''));n:=n+1;
     end if;
     mapping:=mapping||jsonb_build_object(g.source,target);
   end if;
   select c into category from jsonb_array_elements(cats) c where c->>'id'=target;
   select count(*) into group_move from jsonb_array_elements(prods) p where p->>'importSource'='stilo' and btrim(p->>'stiloSourceCategory')=g.source and coalesce(p->>'category','')<>target and not exists(select 1 from jsonb_array_elements(cats) c where c->>'id'=p->>'category' and coalesce(c->>'parentId','')<>'');
   moved:=moved+group_move;
   plan:=plan||jsonb_build_array(jsonb_build_object('source',g.source,'target',category->>'name','total',g.total,'eligible',group_move,'new',is_new));
 end loop;
 if p_apply then
   if p_assign then
     select coalesce(jsonb_agg(case when p->>'importSource'='stilo' and mapping ? btrim(p->>'stiloSourceCategory') and exists(select 1 from jsonb_array_elements(cats) c where c->>'id'=mapping->>btrim(p->>'stiloSourceCategory')) and not exists(select 1 from jsonb_array_elements(cats) c where c->>'id'=p->>'category' and coalesce(c->>'parentId','')<>'') then jsonb_set(p,'{category}',to_jsonb(mapping->>btrim(p->>'stiloSourceCategory')),true) else p end order by ord),'[]'::jsonb) into new_prods from jsonb_array_elements(prods) with ordinality items(p,ord);
   else new_prods:=prods;end if;
   update public.storefront_state set state=jsonb_set(jsonb_set(jsonb_set(st,'{categories}',cats,true),'{products}',new_prods,true),'{stiloCategoryMap}',mapping,true),updated_at=now() where id='main';
   if not found then raise exception 'Owner permission required' using errcode='42501';end if;
 end if;
 return jsonb_build_object('created',n,'eligible',moved,'assigned',case when p_apply and p_assign then moved else 0 end,'groups',plan,'applied',p_apply);
end;
$$;
revoke all on function public.hl_stilo_auto_categories(boolean,boolean) from public,anon,authenticated;
grant execute on function public.hl_stilo_auto_categories(boolean,boolean) to authenticated;
CREATE OR REPLACE FUNCTION public.hl_stilo_apply_page(p_expected_revision bigint, p_changes jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  select coalesce(jsonb_agg(case when exists(select 1 from jsonb_array_elements(coalesce(v_state->'categories','[]'::jsonb)) cat where cat->>'id'=v_state->'stiloCategoryMap'->>(c.patch->>'stiloSourceCategory')) then jsonb_set(c.patch,'{category}',to_jsonb(v_state->'stiloCategoryMap'->>(c.patch->>'stiloSourceCategory')),true) else c.patch end order by c.ord),'[]'::jsonb)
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
$function$
;
