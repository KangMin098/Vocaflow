-- supabase/migrations/20261115070000_csat_item_difficulty_vocab_req_and_hp_primary_map.sql
--
-- S2 A 세션(2026-11-15 사용자 지시).
--  (1) csat_item_difficulty_index 에 B 정의(_s/vocab-level-definition.md)의 요구 어휘 수준 열 5개 추가(기존 vocab_level 유지).
--      값 계산은 apps/web/scripts/csat-difficulty/load-vocab-req-level.sql(MCP execute_sql · 재실행 안전).
--  (2) 학평 문항(exam_id 가 H 로 시작)의 주 과제를 유형 표로 대응표 csat_skeleton_item_map 에 적재(판정 없음).
--      평가원 문항은 트랙 B 몫이라 넣지 않는다. 수준 · 보조는 비워 둔다(marker-guide 확정 뒤).
--      agreement 는 표의 CHECK 가 3of3 · 2of3 · none 만 받아 'none' + judges = {type-table} 로 표시한다(판정 불일치가 아니라 「판정 없음」).
--
-- 복구 SQL:
--   delete from public.csat_skeleton_item_map where source = 'a_extend' and judges = '{type-table}';
--   alter table public.csat_item_difficulty_index
--     drop column if exists vocab_req_level, drop column if exists vocab_req_level_p80, drop column if exists vocab_req_level_n,
--     drop column if exists vocab_req_level_unmatched, drop column if exists vocab_req_level_beyond5k;

alter table public.csat_item_difficulty_index
  add column if not exists vocab_req_level smallint check (vocab_req_level between 1 and 4),
  add column if not exists vocab_req_level_p80 integer,
  add column if not exists vocab_req_level_n integer,
  add column if not exists vocab_req_level_unmatched numeric(5,4),
  add column if not exists vocab_req_level_beyond5k numeric(5,4);

insert into public.csat_skeleton_item_map (item_id, codebook_rev, source, primary_task, aux_tasks, level, vocab_level, sentence_level, agreement, judges)
select d.item_id, 'v5-draft-2', 'a_extend', m.task, '{}', null, d.vocab_req_level, d.sentence_level, 'none', '{type-table}'
from public.csat_item_difficulty_index d
join public.csat_items i on i.id = d.item_id
join (values
  ('R-BLANK','R4'),('R-BLANK2','R4'),('X-BLANK','R4'),('X-BLANK2','R4'),('R-IMPLY','R4'),
  ('R-CHART','E3'),('R-NOTICE','E3'),('R-FACT','E2'),('X-FACT','E2'),
  ('R-CLAIM','R3'),('R-GIST','R3'),('R-SUMMARY','R3'),('R-TITLE','R3'),('R-TOPIC','R3'),('X-TITLE','R3'),
  ('R-GRAMMAR','S2'),('R-VOCAB','V2'),('X-VOCAB','V2'),
  ('R-INSERT','R2'),('R-ORDER','R2'),('X-ORDER','R2'),('R-IRRELEVANT','R6'),
  ('R-MOOD','R5'),('R-PURPOSE','R5'),('R-REFER','R1'),('X-REFER','R1')
) m(type_id, task) on m.type_id = i.type_id
where i.exam_id ~ '^H'
on conflict (item_id, codebook_rev) do nothing;
