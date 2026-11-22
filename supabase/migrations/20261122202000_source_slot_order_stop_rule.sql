-- supabase/migrations/20261122202000_source_slot_order_stop_rule.sql
-- admin_create_source_slot_order 에 p_stop_rule jsonb default null 을 더한다(오버로드 아닌 교체).
-- 기존 6인자 호출은 기본값으로 그대로 동작. null 이면 표 기본값. min_pass_rate 0~1 · max_fail_rounds 1~5 정수.

drop function if exists public.admin_create_source_slot_order(text, text, text, text, int, text);

create or replace function public.admin_create_source_slot_order(
  p_kind text, p_band text, p_type text, p_source text, p_target_count int, p_note text,
  p_stop_rule jsonb default null)
returns uuid language plpgsql volatile security definer set search_path = public as $$
declare
  v_id uuid;
  v_rule jsonb;
  v_rate numeric;
  v_rounds numeric;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then
    raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind = 'read' and coalesce(btrim(p_source), '') = '' then
    raise exception 'read order needs source' using errcode = '22023'; end if;
  if p_stop_rule is not null then
    if jsonb_typeof(p_stop_rule) <> 'object'
       or jsonb_typeof(p_stop_rule->'min_pass_rate') is distinct from 'number'
       or jsonb_typeof(p_stop_rule->'max_fail_rounds') is distinct from 'number' then
      raise exception 'stop_rule needs min_pass_rate and max_fail_rounds numbers' using errcode = '22023'; end if;
    v_rate := (p_stop_rule->>'min_pass_rate')::numeric;
    v_rounds := (p_stop_rule->>'max_fail_rounds')::numeric;
    if v_rate < 0 or v_rate > 1 then
      raise exception 'min_pass_rate must be 0..1' using errcode = '22023'; end if;
    if v_rounds <> trunc(v_rounds) or v_rounds < 1 or v_rounds > 5 then
      raise exception 'max_fail_rounds must be integer 1..5' using errcode = '22023'; end if;
    v_rule := jsonb_build_object('min_pass_rate', v_rate, 'max_fail_rounds', v_rounds::int);
  end if;
  insert into public.source_slot_order(kind, band, type, source, target_count, note, created_by)
  values (p_kind, p_band, p_type, nullif(btrim(p_source), ''), p_target_count, p_note, auth.uid())
  returning source_slot_order.id into v_id;
  -- null 이면 표 기본값(열 default)을 그대로 둔다.
  if v_rule is not null then
    update public.source_slot_order set stop_rule = v_rule where id = v_id;
  end if;
  return v_id;
end $$;

revoke all on function public.admin_create_source_slot_order(text, text, text, text, int, text, jsonb) from public, anon;
grant execute on function public.admin_create_source_slot_order(text, text, text, text, int, text, jsonb) to authenticated, service_role;
