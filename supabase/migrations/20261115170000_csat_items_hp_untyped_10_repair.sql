-- supabase/migrations/20261115170000_csat_items_hp_untyped_10_repair.sql
--
-- S12 §0-2 — 유형이 비어 있던 학력평가 독해 10문항을 원본 문제지에서 다시 확인해 바로잡는다(기출 자료 정정 · 사용자 승인).
--
-- 원인(원본 PDF 를 다시 추출해 확인 — scripts/csat/ingest-hakpyeong.mjs --only H1903G1,H1906G1,H2403G2):
--   · H1906G1 31~34 · 36~39 (8문항): 묶음 발문의 괄호가 반각 · 전각 혼용(`[31~34］`)이라 추출기가 묶음 발문을 놓쳤다 → 발문 칸에 지문 첫 줄이 들어가거나 비었고 유형이 붙지 않았다.
--   · H1903G1 28: 발문은 맞다(「(A), (B), (C)의 각 네모 안에서 어법에 맞는 표현」) — 유형 분류가 이 꼴을 놓쳤다(같은 발문의 다른 3문항은 R-GRAMMAR).
--   · H2403G2 20: 18번 지문 속 「…by April 20. The rental fee…」 의 `20.` 을 문항 번호로 읽어, 20번 자리에 18번 지문 뒷부분과 18번 선지가 들어갔다(진짜 20번은 빠졌다).
--
-- 하는 일:
--   ① 고치기 전 10행을 그대로 백업 표에 담는다(되돌리기용 — 새 표).
--   ② 10행의 type_id(· 발문 · H2403G2#20 은 지문 · 선지 · H1906G1#37 은 비어 있던 선지)를 고친다. **지금 값이 고치기 전 값과 같을 때만**(type_id 가 비어 있을 때만) 쓴다.
--   body_ok 는 H2403G2#20 만 true 로 올린다(발문 · 지문 · 선지를 모두 원본과 대조). 나머지 9문항은 지문의 빈칸 표시 · 선지 꼴을 다시 대조하지 않았으므로 그대로 둔다.
--   answer · answers · points 는 건드리지 않는다(정답표는 원래 맞다 — H2403G2#20 정답 ①은 새로 넣은 선지 ①과 지문 내용이 맞는다).
--   이 10문항은 분석(csat_item_analyses)이 0행이라 발행 분석 자동 보류는 일어나지 않는다.
--
-- 되돌리기(롤백) SQL — 백업 표의 값으로 10행을 되돌리고 백업 표를 없앤다:
--   update public.csat_items i set type_id = b.type_id, stem = b.stem, passage = b.passage, choices = b.choices, body_ok = b.body_ok
--     from public.csat_items_s12_untyped_fix_20261115_bk b where b.id = i.id;
--   drop table if exists public.csat_items_s12_untyped_fix_20261115_bk;

create table if not exists public.csat_items_s12_untyped_fix_20261115_bk as
  select i.*, now() as backed_up_at from public.csat_items i
   where i.id in ('H1903G1#28','H1906G1#31','H1906G1#32','H1906G1#33','H1906G1#34','H1906G1#36','H1906G1#37','H1906G1#38','H1906G1#39','H2403G2#20');
alter table public.csat_items_s12_untyped_fix_20261115_bk enable row level security;
revoke all on public.csat_items_s12_untyped_fix_20261115_bk from anon, authenticated;

update public.csat_items set type_id = 'R-GRAMMAR'
 where id = 'H1903G1#28' and type_id is null;

update public.csat_items set type_id = 'R-BLANK', stem = '다음 빈칸에 들어갈 말로 가장 적절한 것을 고르시오.'
 where id in ('H1906G1#31','H1906G1#32','H1906G1#33','H1906G1#34') and type_id is null;

update public.csat_items set type_id = 'R-ORDER', stem = '주어진 글 다음에 이어질 글의 순서로 가장 적절한 것을 고르시오.'
 where id in ('H1906G1#36','H1906G1#37') and type_id is null;
-- 37번은 선지가 비어 있었다(문제지의 선지는 36번과 같은 다섯 순서)
update public.csat_items set choices = '["(A) - (C) - (B)", "(B) - (A) - (C)", "(B) - (C) - (A)", "(C) - (A) - (B)", "(C) - (B) - (A)"]'::jsonb
 where id = 'H1906G1#37' and (choices is null or jsonb_array_length(choices) = 0);

update public.csat_items set type_id = 'R-INSERT', stem = '글의 흐름으로 보아, 주어진 문장이 들어가기에 가장 적절한 곳을 고르시오.'
 where id in ('H1906G1#38','H1906G1#39') and type_id is null;

update public.csat_items set
   type_id = 'R-CLAIM',
   stem = '다음 글에서 필자가 주장하는 바로 가장 적절한 것은?',
   passage = 'Too many times people, especially in today’s generation, expect things to just happen overnight. When we have these false expectations, it tends to discourage us from continuing to move forward. Because this is a high tech society, everything we want has to be within the parameters of our comfort and convenience. If it doesn’t happen fast enough, we’re tempted to lose interest. So many people don’t want to take the time it requires to be successful. Success is not a matter of mere desire; you should develop patience in order to achieve it. Have you fallen prey to impatience? Great things take time to build. * parameter: 매개 변수, 제한',
   choices = '["성공하기 위해서는 인내심을 길러야 한다.", "안락함을 추구하기보다 한계에 도전해야 한다.", "사회 변화의 속도에 맞춰 빠르게 대응해야 한다.", "기회를 기다리기보다 능동적으로 행동해야 한다.", "흥미를 잃지 않으려면 자신이 좋아하는 일을 해야 한다."]'::jsonb,
   body_ok = true
 where id = 'H2403G2#20' and type_id is null and stem like 'The rental fee is $50.%';
