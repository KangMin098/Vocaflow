-- supabase/migrations/20261116020000_csat_items_body_ok_two_items.sql
--
-- S19 §0-5 — S17 에서 「따로 볼 것」 으로 남긴 학력평가 2문항(H2106G2#33 · H2207G3#34)의 body_ok 를 푼다(사용자 승인).
--   두 문항을 막던 것은 판정 규칙 ③ · ⑤ 의 오탐이었다(S18 에서 규칙을 바로잡음 — 고친 규칙으로 의심 없음 · 다시 만든 코퍼스에서도 의심 없음).
-- 하는 일: ① 고치기 전 값을 백업 표에 담는다. ② body_ok 를 true 로 — **원문 열(passage · choices · stem)은 건드리지 않는다.**
-- 발행 분석 자동 보류는 일어나지 않는다(문항 변경 트리거는 원문 · 발문 · 선지 · 정답이 바뀔 때만 본다).
--
-- 되돌리기(롤백) SQL:
--   update public.csat_items i set body_ok = b.body_ok from public.csat_items_s19_body_ok_bk b where b.id = i.id;
--   drop table if exists public.csat_items_s19_body_ok_bk;

create table if not exists public.csat_items_s19_body_ok_bk as
  select i.id, i.body_ok, now() as backed_up_at from public.csat_items i where i.id in ('H2106G2#33', 'H2207G3#34');
alter table public.csat_items_s19_body_ok_bk enable row level security;
revoke all on public.csat_items_s19_body_ok_bk from anon, authenticated;

update public.csat_items set body_ok = true
 where body_ok is not true and id in (select id from public.csat_items_s19_body_ok_bk);
