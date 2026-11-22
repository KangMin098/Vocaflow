-- supabase/migrations/20261122232000_source_slot_spec_k1_codes.sql
--
-- 자리 규격 구조 요건 닫힌 코드에 K1 탈락 까닭(N 설계 글 · _f/N_K1_FAILS.md · 19:45)에서 나온 코드 7개를 더한다.
-- [CHECK 교체] source_slot_spec_structure_req_check 를 같은 이름으로 다시 건다 — 기존 7개 그대로 + 새 7개(기존 행 모두 통과).
-- 값 갱신은 scripts/source-genre/slot-spec-k1-update.mjs(proposed 행만 · confirmed 는 건드리지 않음).

alter table public.source_slot_spec drop constraint if exists source_slot_spec_structure_req_check;
alter table public.source_slot_spec add constraint source_slot_spec_structure_req_check check (structure_req <@ array[
  -- 기존(설계 §2)
  'first_sentence_cue', 'reference_connective_cue', 'unexplained_metaphor', 'general_statement_slot',
  'referent_chain', 'letter_notice', 'emotion_shift_episode',
  -- K1 탈락 까닭에서(19:45)
  'unique_order_cue',               -- 순서: 단락마다 앞 단락을 가리키는 단서 하나씩 · 다른 차례가 성립하지 않음
  'single_antecedent_gap',          -- 넣기: 주어진 문장의 지시어 · 대명사가 가리킬 앞 문장이 하나뿐 · 자리 앞뒤에 단절이 있음
  'no_adjacent_gloss',              -- 함축: 비유 바로 앞뒤 문장이 그 뜻을 풀어 주지 않음
  'purpose_not_surfaced',           -- 목적: 목적 문장을 끝에 그대로 드러내 선지와 표면 대응시키지 않음
  'single_emotion_cue',             -- 심경: 감정 단서가 한 갈래로 모여 선지 감정어 둘이 맞아 보이지 않음
  'grammatical_outside_underline',  -- 어법: 밑줄 밖 문장에 비문(쉼표 잇기 · 목적어 빠짐)이 없음
  'no_article_clue'                 -- 어휘: 관사(a/an) 등 형태 단서로 정답이 드러나지 않음
]::text[]);
