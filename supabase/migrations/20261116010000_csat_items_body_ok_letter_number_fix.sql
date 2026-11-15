-- supabase/migrations/20261116010000_csat_items_body_ok_letter_number_fix.sql
--
-- S18 §0-1 — 원문 확인 판정 규칙 ③(한 글자 낱말) · ⑤(지문 안의 「숫자. 대문자」)의 오탐을 바로잡은 결과를 반영한다(사용자 승인).
--   규칙: scripts/csat/lib-body-suspect.mjs hasBrokenLetter(대문자 한 글자 이름 · 숫자 뒤 단위는 잘린 낱말이 아니다) ·
--         hasForeignItemNumber(숫자로 끝난 문장 뒤의 새 문장은 다른 문항 번호가 아니다 — 끼어든 번호는 계속 잡는다).
--   대상: 학력평가 49문항 — 고친 규칙으로 의심이 없고 선지 5개가 있으며, 고친 규칙으로 다시 만든 코퍼스에서도 의심이 없는 것.
--         S17 에서 실제 결함 · 따로 볼 것으로 가른 18문항은 넣지 않았다(그중 2문항 H2106G2#33 · H2207G3#34 는 이 규칙으로는 풀리지만 지시대로 그대로 둔다).
--   평가원 문항은 0건(규칙이 달라지는 13문항은 이미 body_ok).
-- 하는 일: ① 고치기 전 값을 백업 표에 담는다. ② body_ok 를 true 로 — **원문 열(passage · choices · stem)은 건드리지 않는다.**
-- 발행 분석 자동 보류는 일어나지 않는다(문항 변경 트리거는 원문 · 발문 · 선지 · 정답이 바뀔 때만 본다).
--
-- 되돌리기(롤백) SQL:
--   update public.csat_items i set body_ok = b.body_ok from public.csat_items_s18_body_ok_bk b where b.id = i.id;
--   drop table if exists public.csat_items_s18_body_ok_bk;

create table if not exists public.csat_items_s18_body_ok_bk as
  select i.id, i.body_ok, now() as backed_up_at from public.csat_items i where i.id in (
  'H1803G2#26','H1804G3#41','H1804G3#42','H1809G1#18','H1811G1#22','H1811G2#27','H1903G3#25','H1904G3#28',
  'H1904G3#36','H1909G2#41','H1909G2#42','H1911G1#27','H2011G2#28','H2103G2#26','H2103G2#28','H2103G3#37',
  'H2104G3#25','H2104G3#28','H2111G1#27','H2203G1#18','H2204G3#27','H2204G3#34','H2206G2#37','H2207G3#28',
  'H2211G2#32','H2303G1#27','H2303G2#28','H2303G2#32','H2306G2#26','H2309G1#18','H2403G1#28','H2403G1#36',
  'H2404G3#25','H2404G3#41','H2404G3#42','H2407G3#26','H2409G1#28','H2409G2#27','H2410G3#41','H2410G3#42',
  'H2509G2#24','H2510G1#27','H2510G1#30','H2510G3#18','H2510G3#26','H2603G3#25','H2603G3#28','H2605G3#40',
  'H2606G2#18'
  );
alter table public.csat_items_s18_body_ok_bk enable row level security;
revoke all on public.csat_items_s18_body_ok_bk from anon, authenticated;

update public.csat_items set body_ok = true
 where body_ok is not true and id in (select id from public.csat_items_s18_body_ok_bk);
