-- Persistent, transactional 3-attempt/5-minute login protection.
CREATE SCHEMA IF NOT EXISTS huwayda_security_private;
REVOKE ALL ON SCHEMA huwayda_security_private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION huwayda_security_private.attempt_status(p_key text)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $$
DECLARE v_failed integer; v_until timestamptz; v_now timestamptz := clock_timestamp();
BEGIN
  SELECT failed_attempts,locked_until INTO v_failed,v_until FROM public.huwayda_security_attempts WHERE ip_hash=p_key;
  IF v_until IS NOT NULL AND v_until<=v_now THEN v_failed:=0; v_until:=null; END IF;
  RETURN jsonb_build_object('remaining_attempts',CASE WHEN v_until>v_now THEN 0 ELSE greatest(0,3-coalesce(v_failed,0)) END,
    'retry_after_seconds',CASE WHEN v_until>v_now THEN ceil(extract(epoch FROM (v_until-v_now)))::integer ELSE 0 END);
END $$;

CREATE OR REPLACE FUNCTION huwayda_security_private.lock_attempt(p_key text)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $$
DECLARE v_until timestamptz;
BEGIN
  INSERT INTO public.huwayda_security_attempts(ip_hash,failed_attempts,locked_until,updated_at)
  VALUES(p_key,0,null,clock_timestamp()) ON CONFLICT(ip_hash) DO NOTHING;
  SELECT locked_until INTO v_until FROM public.huwayda_security_attempts WHERE ip_hash=p_key FOR UPDATE;
  IF v_until IS NOT NULL AND v_until<=clock_timestamp() THEN
    UPDATE public.huwayda_security_attempts SET failed_attempts=0, locked_until=null, updated_at=clock_timestamp() WHERE ip_hash=p_key;
  END IF;
  RETURN huwayda_security_private.attempt_status(p_key);
END $$;

CREATE OR REPLACE FUNCTION huwayda_security_private.record_attempt(p_key text,p_valid boolean)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $$
DECLARE v_state jsonb; v_failed integer; v_now timestamptz;
BEGIN
  v_state:=huwayda_security_private.lock_attempt(p_key);
  IF (v_state->>'retry_after_seconds')::integer>0 THEN RETURN v_state||jsonb_build_object('allowed',false); END IF;
  v_now:=clock_timestamp();
  IF p_valid IS TRUE THEN
    UPDATE public.huwayda_security_attempts SET failed_attempts=0,locked_until=null,updated_at=v_now WHERE ip_hash=p_key;
  ELSE
    SELECT failed_attempts+1 INTO v_failed FROM public.huwayda_security_attempts WHERE ip_hash=p_key;
    UPDATE public.huwayda_security_attempts SET failed_attempts=least(v_failed,3),
    locked_until=CASE WHEN v_failed>=3 THEN v_now+interval '5 minutes' ELSE null END,updated_at=v_now WHERE ip_hash=p_key;
  END IF;
  RETURN huwayda_security_private.attempt_status(p_key)||jsonb_build_object('allowed',p_valid IS TRUE);
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA huwayda_security_private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.staff_login(p_staff_number bigint, p_code text)
 RETURNS TABLE(session_token text, staff_id uuid, staff_number bigint, staff_name text, permissions jsonb, session_expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_staff public.huwayda_staff_users%rowtype;
  v_key text;
  v_state jsonb;
  v_token text;
  v_expires timestamptz;
begin
  if p_staff_number is null or p_staff_number < 9300 or p_code is null or p_code !~ '^[0-9]{4}$' then return; end if;
  v_key := 'staff:' || p_staff_number::text;
  v_state := huwayda_security_private.lock_attempt(v_key);
  if (v_state->>'retry_after_seconds')::integer > 0 then return; end if;
  select * into v_staff from public.huwayda_staff_users
  where huwayda_staff_users.staff_number=p_staff_number
    and huwayda_staff_users.active=true
    and (huwayda_staff_users.expires_at is null or huwayda_staff_users.expires_at>now());
  if not found or v_staff.code_hash is null or extensions.crypt(p_code, v_staff.code_hash) is distinct from v_staff.code_hash then
    perform huwayda_security_private.record_attempt(v_key, false);
    return;
  end if;
  perform huwayda_security_private.record_attempt(v_key, true);
  v_token := encode(extensions.gen_random_bytes(32),'hex');
  v_expires := least(now()+interval '12 hours',coalesce(v_staff.expires_at,now()+interval '12 hours'));
  insert into public.huwayda_staff_sessions(staff_id,token_hash,expires_at)
  values(v_staff.id,encode(extensions.digest(v_token,'sha256'),'hex'),v_expires);
  insert into public.huwayda_staff_audit_log(actor_type,actor_id,action,target_type,target_id,details)
  values('staff',v_staff.id,'login','staff_session',p_staff_number::text,jsonb_build_object('expires_at',v_expires));
  return query select v_token,v_staff.id,v_staff.staff_number,v_staff.staff_name,v_staff.permissions,v_expires;
end;
$function$;

CREATE OR REPLACE FUNCTION public.staff_login_lock_status(p_staff_number bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF p_staff_number IS NULL OR p_staff_number<9300 THEN RETURN jsonb_build_object('remaining_attempts',3,'retry_after_seconds',0); END IF;
 RETURN huwayda_security_private.attempt_status('staff:'||p_staff_number::text);
END $$;
REVOKE EXECUTE ON FUNCTION public.staff_login_lock_status(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_login_lock_status(bigint) TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.verify_product_delete_pin(p_pin text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_hash text; v_state jsonb; v_valid boolean; v_key text;
BEGIN
  IF NOT public.hl_owner() THEN RETURN false; END IF;
  v_key:='delete-pin:'||auth.uid()::text;
  v_state:=huwayda_security_private.lock_attempt(v_key);
  IF (v_state->>'retry_after_seconds')::integer>0 THEN RETURN false; END IF;
  SELECT password_hash INTO v_hash FROM public.huwayda_admin_security WHERE id=true;
  v_valid:=p_pin IS NOT NULL AND p_pin~'^[0-9]{4}$' AND v_hash IS NOT NULL AND extensions.crypt(p_pin,v_hash)=v_hash;
  v_state:=huwayda_security_private.record_attempt(v_key,coalesce(v_valid,false));
  RETURN coalesce((v_state->>'allowed')::boolean,false);
END $$;
REVOKE EXECUTE ON FUNCTION public.verify_product_delete_pin(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.verify_product_delete_pin(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.product_delete_pin_lock_status()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF NOT public.hl_owner() THEN RAISE EXCEPTION 'not authorized'; END IF;
 RETURN huwayda_security_private.attempt_status('delete-pin:'||auth.uid()::text);
END $$;
REVOKE EXECUTE ON FUNCTION public.product_delete_pin_lock_status() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.product_delete_pin_lock_status() TO authenticated;

-- A separate dashboard entry PIN is stored only as a password hash.
CREATE TABLE IF NOT EXISTS huwayda_security_private.dashboard_pin (
 id boolean PRIMARY KEY DEFAULT true CHECK(id), password_hash text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE huwayda_security_private.dashboard_pin ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON huwayda_security_private.dashboard_pin FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.dashboard_pin_status()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 RETURN huwayda_security_private.attempt_status('dashboard-pin:owner')||jsonb_build_object('configured',EXISTS(SELECT 1 FROM huwayda_security_private.dashboard_pin WHERE id=true));
END $$;
REVOKE EXECUTE ON FUNCTION public.dashboard_pin_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dashboard_pin_status() TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.verify_dashboard_pin(p_pin text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_hash text; v_state jsonb; v_valid boolean;
BEGIN
 v_state:=huwayda_security_private.lock_attempt('dashboard-pin:owner');
 SELECT password_hash INTO v_hash FROM huwayda_security_private.dashboard_pin WHERE id=true;
 IF v_hash IS NULL THEN RETURN public.dashboard_pin_status()||jsonb_build_object('allowed',false); END IF;
 IF (v_state->>'retry_after_seconds')::integer>0 THEN RETURN v_state||jsonb_build_object('configured',true,'allowed',false); END IF;
 v_valid:=p_pin IS NOT NULL AND p_pin~'^[0-9]{4,6}$' AND extensions.crypt(p_pin,v_hash)=v_hash;
 RETURN huwayda_security_private.record_attempt('dashboard-pin:owner',coalesce(v_valid,false))||jsonb_build_object('configured',true);
END $$;
REVOKE EXECUTE ON FUNCTION public.verify_dashboard_pin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_dashboard_pin(text) TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.set_dashboard_pin(p_pin text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF NOT public.hl_owner() THEN RAISE EXCEPTION 'not authorized'; END IF;
 IF p_pin IS NULL OR p_pin !~ '^[0-9]{4,6}$' THEN RAISE EXCEPTION 'PIN must be 4-6 digits'; END IF;
 PERFORM huwayda_security_private.lock_attempt('dashboard-pin:owner');
 INSERT INTO huwayda_security_private.dashboard_pin(id,password_hash,updated_at)
 VALUES(true,extensions.crypt(p_pin,extensions.gen_salt('bf')),clock_timestamp())
 ON CONFLICT(id) DO UPDATE SET password_hash=excluded.password_hash,updated_at=excluded.updated_at;
 UPDATE public.huwayda_security_attempts SET failed_attempts=0,locked_until=null,updated_at=clock_timestamp() WHERE ip_hash='dashboard-pin:owner';
 RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_dashboard_pin(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_dashboard_pin(text) TO authenticated;

-- Integration assertions exercise ONLY a disposable synthetic counter.
DO $test$
DECLARE k text:='selftest:lockout:'||gen_random_uuid()::text; r jsonb; v_until timestamptz; 
BEGIN
 FOR i IN 1..3 LOOP
  r:=huwayda_security_private.record_attempt(k,false);
  IF (r->>'remaining_attempts')::int<>3-i THEN RAISE EXCEPTION 'attempt-count assertion'; END IF;
 END LOOP;
 IF (r->>'retry_after_seconds')::int NOT BETWEEN 299 AND 300 THEN RAISE EXCEPTION 'lock duration assertion'; END IF;
 SELECT locked_until INTO v_until FROM public.huwayda_security_attempts WHERE ip_hash=k;
 r:=huwayda_security_private.record_attempt(k,true);
 IF (r->>'allowed')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'locked-success assertion'; END IF;
 IF v_until IS DISTINCT FROM (SELECT locked_until FROM public.huwayda_security_attempts WHERE ip_hash=k) THEN RAISE EXCEPTION 'lock extension assertion'; END IF;
 UPDATE public.huwayda_security_attempts SET locked_until=clock_timestamp()-interval '1 second' WHERE ip_hash=k;
 r:=huwayda_security_private.record_attempt(k,true);
 IF (r->>'allowed')::boolean IS NOT TRUE OR (r->>'remaining_attempts')::int<>3 THEN RAISE EXCEPTION 'reset assertion'; END IF;
 DELETE FROM public.huwayda_security_attempts WHERE ip_hash=k;
END $test$;
