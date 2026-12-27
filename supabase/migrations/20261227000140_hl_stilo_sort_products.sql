create or replace function public.hl_stilo_sort_products(p_selected jsonb,p_target text,p_new_name text,p_parent text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  st jsonb; cats jsonb; prods jsonb; target text; nm text; parent jsonb; new_cat jsonb; num int; actual int; new_rev bigint;
begin
  if auth.uid() is null then raise exception 'Owner authentication required' using errcode='42501'; end if;
  if jsonb_typeof(p_selected) is distinct from 'array' then raise exception 'Invalid selection'; end if;
  num:=jsonb_array_length(p_selected);
  if num>5000 or exists(select 1 from jsonb_array_elements(p_selected) x where jsonb_typeof(x) is distinct from 'object' or coalesce(x->>'id','')='') then raise exception 'Invalid selection'; end if;
  if (select count(distinct x->>'id') from jsonb_array_elements(p_selected) x)<>num then raise exception 'Duplicate selection'; end if;
  select state into st from public.storefront_state where id='main' for update;
  if not found then raise exception 'Owner permission required' using errcode='42501'; end if;
  cats:=coalesce(st->'categories','[]'::jsonb); prods:=coalesce(st->'products','[]'::jsonb);
  nm:=nullif(btrim(p_new_name),''); target:=nullif(btrim(p_target),'');
  if nm is not null then
    if char_length(nm)>100 or target is not null then raise exception 'Invalid category'; end if;
    if coalesce(p_parent,'')<>'' then
      select x into parent from jsonb_array_elements(cats) x where x->>'id'=p_parent;
      if parent is null then raise exception 'Parent category no longer exists'; end if;
      if parent->>'locked'='true' then raise exception 'Parent category is locked'; end if;
    end if;
    if exists(select 1 from jsonb_array_elements(cats) x where lower(btrim(x->>'name'))=lower(nm) and coalesce(x->>'parentId','')=coalesce(p_parent,'')) then raise exception 'Category already exists at this level'; end if;
    target:='cat_stilo_'||replace(gen_random_uuid()::text,'-','');
    new_cat:=jsonb_build_object('id',target,'name',nm,'parentId',nullif(p_parent,''),'icon','fa-folder','prefix',coalesce(parent->>'prefix','PR'),'visible',true,'homepageOrder',jsonb_array_length(cats),'homepageLimit',8,'whatsappTarget','');
    cats:=cats||jsonb_build_array(new_cat);
  elsif target is null or not exists(select 1 from jsonb_array_elements(cats) x where x->>'id'=target) then raise exception 'Choose an existing category'; 
  end if;
  if num=0 and nm is null then raise exception 'Select products first'; end if;
  select count(*) into actual from jsonb_array_elements(prods) p join jsonb_array_elements(p_selected) s on p->>'id'=s->>'id' where p->>'importSource'='stilo' and coalesce(p->>'category','')=coalesce(s->>'category','');
  if actual<>num then raise exception 'Selection changed; refresh catalog and try again' using errcode='40001'; end if;
  if num>0 then
    select jsonb_agg(case when s is not null then jsonb_set(p,'{category}',to_jsonb(target),true) else p end order by ord) into prods
    from jsonb_array_elements(prods) with ordinality as items(p,ord)
    left join jsonb_array_elements(p_selected) s on p->>'id'=s->>'id';
  end if;
  update public.storefront_state set state=jsonb_set(jsonb_set(st,'{categories}',cats,true),'{products}',prods,true),updated_at=now() where id='main' returning revision into new_rev;
  if not found then raise exception 'Owner permission required' using errcode='42501'; end if;
  return jsonb_build_object('moved',num,'category_id',target,'created',nm is not null,'revision',new_rev);
end;
$$;
revoke all on function public.hl_stilo_sort_products(jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.hl_stilo_sort_products(jsonb,text,text,text) to authenticated;