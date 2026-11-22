-- supabase/migrations/20261122226000_source_slot_order_result.sql
--
-- 주문 결과 표(SOURCE_DESIGN_demand-first §4 · §5 · W4) — 주문(source_slot_order) 한 바퀴 = 한 행: 넣은 수 · 통과 수 · 탈락 까닭(닫힌 코드) · 비용 · 걸린 시간.
-- 조달 길(route) P1~P6 을 행마다 적는다(주문 kind 는 read/write 둘뿐이라 길을 가르지 못한다).
-- 읽기 RPC admin_source_route_pass_rates() = 길 × 유형 통과율 · 표본 수 · 표본 20 미만은 rough(「어림」).
-- 더하기만(새 표 · 새 함수) — 기존 표 · 값 · 권한은 바꾸지 않는다.

-- 탈락 까닭 닫힌 코드 — reject_codes = { 코드: 수 } · 키는 이 목록 안 · 값은 0 이상 정수.
create or replace function public.source_reject_codes_valid(p jsonb)
returns boolean language sql immutable set search_path = public as $$
  select jsonb_typeof(p) = 'object' and not exists (
    select 1 from jsonb_each(p) e
     where e.key not in (
       'band_too_easy',        -- 띠보다 쉬움(below · 아래 띠)
       'band_too_hard',        -- 띠보다 어려움(above · 위 띠)
       'band_edge',            -- 띠 경계(edge) — 통과로 세지 않을 때
       'genre_mismatch',       -- 갈래(글의 성격 · 서술 방식) 규격 밖
       'not_self_contained',   -- 발췌가 앞뒤 없이 서지 않음
       'structure_missing',    -- 유형 구조 요건 없음(설계 §2)
       'length_out',           -- 길이 창 밖
       'rights_blocked',       -- 권리 막힘
       'gate_fail',            -- 지문 · 문항 관문 탈락
       'similarity',           -- 본보기와 표현 겹침
       'fact_error',           -- 사실 확인 실패
       'duplicate',            -- 이미 있는 글과 겹침
       'text_missing',         -- 본문을 만들지 못함
       'other')
        or jsonb_typeof(e.value) <> 'number' or (e.value)::text !~ '^[0-9]+$'
  )
$$;
revoke all on function public.source_reject_codes_valid(jsonb) from public, anon;

create table if not exists public.source_slot_order_result (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.source_slot_order(id),
  round int not null default 1 check (round between 1 and 1000),
  route text not null check (route in ('P1', 'P2', 'P3', 'P4', 'P5', 'P6')),
  inserted int not null check (inserted >= 0),
  passed int not null check (passed >= 0 and passed <= inserted),
  reject_codes jsonb not null default '{}'::jsonb check (public.source_reject_codes_valid(reject_codes)),
  cost_note text check (cost_note is null or length(cost_note) between 1 and 500),
  elapsed interval check (elapsed is null or elapsed >= interval '0'),
  note text check (note is null or length(note) between 1 and 1000),
  recorded_by uuid,
  recorded_at timestamptz not null default now(),
  unique (order_id, round)
);
create index if not exists source_slot_order_result_order_idx on public.source_slot_order_result(order_id);

comment on table public.source_slot_order_result is '주문 한 바퀴의 결과 — 넣은 수 · 통과 수 · 탈락 까닭(닫힌 코드) · 비용 · 걸린 시간 · 조달 길 P1~P6';

alter table public.source_slot_order_result enable row level security;
revoke all on table public.source_slot_order_result from public, anon, authenticated;
grant select, insert, update on table public.source_slot_order_result to service_role;

-- 길 × 유형 통과율. 유형 = 주문의 type. 표본 = 넣은 수 합 · 20 미만이면 rough = true(「어림」).
-- (plpgsql 반환 열 이름과 부딪치지 않게 안쪽 열은 r_* · c_* 로 부른다)
create or replace function public.admin_source_route_pass_rates()
returns table(route text, item_type text, orders int, rounds int, inserted int, passed int, pass_rate numeric, rough boolean, reject_codes jsonb, last_recorded_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin_or_curator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  with r as (
    select x.route as r_route, o.type as r_type, x.order_id as r_order, x.inserted as r_in, x.passed as r_pass,
           x.reject_codes as r_codes, x.recorded_at as r_at
      from public.source_slot_order_result x join public.source_slot_order o on o.id = x.order_id
  ), c1 as (
    select r.r_route as c_route, r.r_type as c_type, e.key as c_key, sum((e.value)::text::int) as c_n
      from r cross join lateral jsonb_each(r.r_codes) e group by 1, 2, 3
  ), c2 as (
    select c1.c_route, c1.c_type, jsonb_object_agg(c1.c_key, c1.c_n) as c_codes from c1 group by 1, 2
  ), g as (
    select r.r_route, r.r_type, count(distinct r.r_order)::int as g_orders, count(*)::int as g_rounds,
           sum(r.r_in)::int as g_in, sum(r.r_pass)::int as g_pass, max(r.r_at) as g_at
      from r group by 1, 2
  )
  select g.r_route, g.r_type, g.g_orders, g.g_rounds, g.g_in, g.g_pass,
         case when g.g_in > 0 then round(g.g_pass::numeric / g.g_in, 3) end,
         g.g_in < 20,
         coalesce(c2.c_codes, '{}'::jsonb),
         g.g_at
    from g left join c2 on c2.c_route = g.r_route and c2.c_type = g.r_type
   order by 1, 2;
end $$;

revoke all on function public.admin_source_route_pass_rates() from public, anon;
grant execute on function public.admin_source_route_pass_rates() to authenticated, service_role;
