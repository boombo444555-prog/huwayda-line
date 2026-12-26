create table if not exists public.hl_stilo_sync_progress (
  id text primary key check (id='main'),
  run_id uuid not null,
  status text not null check (status in ('running','completed')),
  next_page integer not null check (next_page>=1),
  total_pages integer not null check (total_pages between 0 and 1000),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  resume_since timestamptz,
  counts jsonb not null default '{"added":0,"updated":0,"skipped":0,"conflicts":0,"already_synced":0,"seen":0}'::jsonb
);
alter table public.hl_stilo_sync_progress enable row level security;
revoke all on public.hl_stilo_sync_progress from public, anon, authenticated;
grant select,insert,update on public.hl_stilo_sync_progress to service_role;

create or replace function public.hl_stilo_progress()
returns jsonb language sql stable security invoker set search_path=''
as $$
 select to_jsonb(p) from public.hl_stilo_sync_progress p where id='main'
$$;

create or replace function public.hl_stilo_begin_staged(p_total_pages integer,p_recover boolean)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare p public.hl_stilo_sync_progress%rowtype; cutoff timestamptz;
begin
  if p_total_pages not between 0 and 1000 then raise exception 'Invalid catalog page count' using errcode='22023'; end if;
  -- Serialize creation/reset so two devices cannot start separate runs.
  perform pg_advisory_xact_lock(477903847::bigint);
  select * into p from public.hl_stilo_sync_progress where id='main' for update;
  if found and p.status='running' then return to_jsonb(p); end if;
  if not found and p_recover then
    -- Legacy import had no page checkpoint; avoid downloading details already confirmed during recent import.
    cutoff=clock_timestamp()-interval '4 hours';
  end if;
  insert into public.hl_stilo_sync_progress(id,run_id,status,next_page,total_pages,started_at,updated_at,completed_at,resume_since,counts)
  values('main',gen_random_uuid(),case when p_total_pages=0 then 'completed' else 'running' end,1,p_total_pages,clock_timestamp(),clock_timestamp(),case when p_total_pages=0 then clock_timestamp() else null end,cutoff,'{"added":0,"updated":0,"skipped":0,"conflicts":0,"already_synced":0,"seen":0}'::jsonb)
  on conflict(id) do update set run_id=excluded.run_id,status=excluded.status,next_page=excluded.next_page,total_pages=excluded.total_pages,started_at=excluded.started_at,updated_at=excluded.updated_at,completed_at=excluded.completed_at,resume_since=excluded.resume_since,counts=excluded.counts
  returning * into p;
  return to_jsonb(p);
end
$$;

create or replace function public.hl_stilo_commit_staged(p_run_id uuid,p_page integer,p_expected_revision bigint,p_changes jsonb,p_counts jsonb,p_total_pages integer)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare p public.hl_stilo_sync_progress%rowtype; counter text; counters jsonb; increment integer;
begin
  if p_page not between 1 and 1000 or p_total_pages not between 0 and 1000 or jsonb_typeof(p_counts) is distinct from 'object' then
    raise exception 'Invalid Stilo checkpoint' using errcode='22023';
  end if;
  select * into p from public.hl_stilo_sync_progress where id='main' for update;
  if not found or p.run_id is distinct from p_run_id then return jsonb_build_object('conflict','run','progress',to_jsonb(p)); end if;
  if p.status='completed' or p_page<p.next_page then return jsonb_build_object('saved',true,'already_done',true,'progress',to_jsonb(p)); end if;
  if p_page<>p.next_page then return jsonb_build_object('conflict','page','progress',to_jsonb(p)); end if;
  counters=p.counts;
  foreach counter in array array['added','updated','skipped','conflicts','already_synced','seen'] loop
    increment=coalesce((p_counts->>counter)::integer,0);
    if increment not between 0 and 1000 then raise exception 'Invalid Stilo counter' using errcode='22023'; end if;
    counters=jsonb_set(counters,array[counter],to_jsonb(coalesce((counters->>counter)::integer,0)+increment),true);
  end loop;
  -- Both catalog changes and the checkpoint are committed in this same transaction.
  if not public.hl_stilo_apply_page(p_expected_revision,p_changes) then return jsonb_build_object('conflict','revision','progress',to_jsonb(p)); end if;
  update public.hl_stilo_sync_progress
  set next_page=least(p_page+1,p_total_pages+1),total_pages=p_total_pages,status=case when p_page>=p_total_pages then 'completed' else 'running' end,
    updated_at=clock_timestamp(),completed_at=case when p_page>=p_total_pages then clock_timestamp() else null end,counts=counters
  where id='main' returning * into p;
  return jsonb_build_object('saved',true,'progress',to_jsonb(p));
end
$$;

revoke all on function public.hl_stilo_progress() from public, anon, authenticated;
revoke all on function public.hl_stilo_begin_staged(integer,boolean) from public, anon, authenticated;
revoke all on function public.hl_stilo_commit_staged(uuid,integer,bigint,jsonb,jsonb,integer) from public, anon, authenticated;
grant execute on function public.hl_stilo_progress() to service_role;
grant execute on function public.hl_stilo_begin_staged(integer,boolean) to service_role;
grant execute on function public.hl_stilo_commit_staged(uuid,integer,bigint,jsonb,jsonb,integer) to service_role;
