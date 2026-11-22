-- supabase/migrations/20261122234500_source_route_typed.sql
-- 「수요」 탭: 주문 결과 표(source_slot_order_result) note 의 typed=n/m(유형 자리에 실제로 붙은 수 / 띠 통과)를 길 × 유형으로 합친다.
-- 닫힌 탈락 코드에 type_mismatch 가 없어 order-run --import 가 note 에 남긴 값. note 에 typed= 가 없는 행은 세지 않는다(0 으로 메우지 않음).
-- 더하기만(새 함수) — 표 · 값 · 기존 함수 · 권한은 바꾸지 않는다.
create or replace function public.admin_source_route_typed()
returns table(route text, item_type text, rounds int, typed int, typed_of int)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  with r as (
    select x.route as r_route, o.type as r_type, regexp_match(x.note, 'typed=([0-9]+)/([0-9]+)') as m
      from public.source_slot_order_result x join public.source_slot_order o on o.id = x.order_id
     where x.note ~ 'typed=[0-9]+/[0-9]+'
  )
  select r.r_route, r.r_type, count(*)::int, sum((r.m)[1]::int)::int, sum((r.m)[2]::int)::int
    from r group by 1, 2 order by 1, 2;
end $$;

revoke all on function public.admin_source_route_typed() from public, anon;
grant execute on function public.admin_source_route_typed() to authenticated, service_role;
