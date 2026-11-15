-- supabase/migrations/20261115230000_csat_items_body_ok_lone_dot_fix.sql
--
-- S17 §0-1 · §0-3 — 원문 확인 판정 규칙 ②(홀로 선 마침표)의 오탐을 바로잡은 결과를 반영한다(사용자 승인).
--   규칙: scripts/csat/lib-body-suspect.mjs hasLoneDot — 빈칸 뒤 마침표(「______ .」) · 요약문 자리 뒤 마침표(「(B) .」)는 결함이 아니다.
--   대상: 학력평가 191문항(빈칸 164 · 요약 25 · 장문 빈칸 2) — 고친 규칙으로 의심이 없고 선지 5개가 있으며, 다시 만든 코퍼스에서도 의심이 없는 것.
--   평가원 문항은 0건(규칙이 달라지는 41문항은 이미 body_ok).
-- 하는 일:
--   ① 고치기 전 값을 백업 표에 담는다(id · body_ok).  ② 그 문항의 body_ok 를 true 로 — **원문 열(passage · choices · stem)은 건드리지 않는다.**
--   ③ 원천(지문 · 분석 판본)이 바뀐 기존 골격 11행을 다시 굽기 전에 백업 표에 담는다(굽는 일은 build-skeleton-data.mjs --rebake-changed).
-- 발행 분석 자동 보류는 일어나지 않는다: csat_hold_on_item_change 트리거는 passage · stem · choices · answer(s) 가 바뀔 때만 분석을 되돌린다(body_ok 는 보지 않는다 — 2026-11-15 함수 정의 확인).
--
-- 되돌리기(롤백) SQL:
--   update public.csat_items i set body_ok = b.body_ok from public.csat_items_s17_body_ok_bk b where b.id = i.id;
--   drop table if exists public.csat_items_s17_body_ok_bk;
--   -- 골격 11행: update public.csat_item_skeletons s set data = b.data, source_hash = b.source_hash, built_at = b.built_at from public.csat_item_skeletons_s17_bk b where b.item_id = s.item_id;
--   --            drop table if exists public.csat_item_skeletons_s17_bk;

create table if not exists public.csat_items_s17_body_ok_bk as
  select i.id, i.body_ok, now() as backed_up_at from public.csat_items i where i.id in (
  'H1803G1#32','H1803G1#40','H1803G2#33','H1803G3#32','H1804G3#32','H1804G3#33','H1806G1#31','H1806G1#32',
  'H1806G1#33','H1806G1#34','H1806G2#32','H1806G2#40','H1807G3#31','H1807G3#32','H1807G3#33','H1807G3#40',
  'H1809G1#31','H1809G1#32','H1809G1#42','H1809G2#40','H1810G3#34','H1810G3#40','H1811G1#32','H1811G1#34',
  'H1811G2#32','H1811G2#33','H1811G2#42','H1903G1#33','H1903G1#34','H1903G1#40','H1903G2#32','H1903G2#33',
  'H1903G3#33','H1904G3#32','H1904G3#33','H1904G3#34','H1906G2#33','H1906G2#34','H1907G3#34','H1907G3#40',
  'H1909G1#32','H1909G1#33','H1909G1#34','H1909G1#40','H1909G2#32','H1910G3#31','H1910G3#32','H1911G1#32',
  'H1911G1#34','H2003G1#33','H2003G2#33','H2003G2#34','H2003G3#32','H2003G3#40','H2006G1#31','H2006G2#31',
  'H2006G2#32','H2006G2#34','H2007G3#32','H2009G1#32','H2009G2#32','H2009G2#33','H2009G2#40','H2010G3#40',
  'H2011G1#31','H2011G1#33','H2011G1#34','H2011G2#34','H2103G1#32','H2103G1#33','H2103G1#40','H2103G2#31',
  'H2103G2#40','H2103G3#32','H2103G3#34','H2103G3#40','H2104G3#31','H2106G1#31','H2106G1#33','H2106G1#34',
  'H2106G2#31','H2107G3#34','H2109G1#32','H2109G1#34','H2109G1#40','H2109G2#32','H2110G3#33','H2110G3#34',
  'H2111G1#31','H2111G1#32','H2111G1#33','H2111G1#34','H2111G2#33','H2203G1#31','H2203G2#31','H2203G3#33',
  'H2203G3#34','H2204G3#40','H2206G1#34','H2206G2#31','H2206G2#33','H2206G2#34','H2209G1#31','H2209G1#33',
  'H2209G2#33','H2209G2#40','H2210G3#31','H2211G1#32','H2211G1#33','H2211G1#34','H2211G2#31','H2211G2#33',
  'H2211G2#34','H2303G1#32','H2303G2#31','H2303G2#33','H2303G2#34','H2304G3#33','H2304G3#34','H2306G1#32',
  'H2306G1#33','H2306G1#40','H2306G2#34','H2306G2#40','H2307G3#32','H2307G3#33','H2307G3#34','H2309G1#31',
  'H2309G1#32','H2309G1#33','H2309G1#34','H2309G2#32','H2309G2#34','H2310G3#33','H2310G3#40','H2311G1#31',
  'H2311G1#33','H2311G2#32','H2311G2#34','H2403G1#31','H2403G1#33','H2403G2#34','H2403G3#32','H2403G3#33',
  'H2403G3#40','H2404G3#32','H2404G3#33','H2406G1#32','H2406G2#31','H2409G1#31','H2409G1#32','H2409G1#33',
  'H2409G1#34','H2409G2#34','H2409G2#40','H2410G1#34','H2410G3#31','H2503G2#32','H2503G3#32','H2505G3#34',
  'H2505G3#40','H2506G1#33','H2506G2#31','H2507G3#32','H2507G3#34','H2509G1#34','H2509G2#32','H2509G2#34',
  'H2510G1#33','H2510G1#40','H2510G3#33','H2510G3#34','H2603G1#33','H2603G1#34','H2603G2#33','H2603G2#34',
  'H2603G3#32','H2605G3#31','H2606G1#31','H2606G1#32','H2606G2#31','H2606G2#32','H2606G2#33','H2607G3#31',
  'H2607G3#33','H2609G1#31','H2609G1#32','H2609G1#34','H2609G1#40','H2609G2#32','H2609G2#34'
  );
alter table public.csat_items_s17_body_ok_bk enable row level security;
revoke all on public.csat_items_s17_body_ok_bk from anon, authenticated;

create table if not exists public.csat_item_skeletons_s17_bk as
  select s.*, now() as backed_up_at from public.csat_item_skeletons s where s.item_id in (
  'H1807G3#27','H1810G3#27','H1811G1#26','H1903G2#27','H2307G3#26','H2403G3#18','H2406G1#44','H2409G1#26',
  'H2409G1#27','H2506G1#27','H2606G2#27'
  );
alter table public.csat_item_skeletons_s17_bk enable row level security;
revoke all on public.csat_item_skeletons_s17_bk from anon, authenticated;

update public.csat_items set body_ok = true
 where body_ok is not true and id in (select id from public.csat_items_s17_body_ok_bk);
