-- supabase/migrations/20261115151000_csat_skeleton_item_map_hp_fill_106.sql
--
-- S10 §1-2 — 대응표(csat_skeleton_item_map)에 없던 **학평 독해 106문항**을 기존 학평 행과 같은 규칙으로 추가한다(INSERT 만 · 기존 4,645행 무변경).
-- 처리안의 출처: 트랙 B `docs/csat-learner/v5/GRADE_TRACK_REVIEW.md` §7-5 처리안 1(트랙 A 가 검토해 최종본으로 냄 — 표의 이 행들은 A 의 a_extend 다).
--
-- 대상(적용 전 조회 2026-11-15): 유형과 응답 통계가 둘 다 있는데 대응표에 없는 학평 문항 106 = 고1 37 · 고2 36 · 고3 33
--   (도표 R-CHART 100 · 어법 3 · 요약 2 · 내용 일치 1). 빠져 있던 까닭: 처음 적재가 csat_item_difficulty_index(발행 분석이 있는 문항만 행이 있다)에서 출발했다.
-- 값의 규칙(기존 학평 2,712행과 같다):
--   · 주 과제 = 유형 → 과제 표(지금 DB · 정본과 같은 판 — 도표 · 안내문은 E2)
--   · 난도 단계 = 그 회차 응답 통계의 오답률(1 − correct_rate)에 평가원 경계 0.15 · 0.35 · 0.55 · level_source 'response_stats' · 경계 ±0.03 이면 level_boundary
--   · codebook_rev 'v5-draft-2' · source 'a_extend' · agreement 'none'(판정 없음) · section 'reading'
--   · vocab_level · sentence_level 은 비운다(난도 지표 표에 행이 없는 문항이다 — 엔진은 이 열을 읽지 않는다)
-- 표식: judges = '{type-table,fill-20261115}' — 처음 적재분('{type-table}')과 **따로** 되돌릴 수 있게 한다.
--   (처음 적재의 복구 SQL `delete … where source = 'a_extend' and judges = '{type-table}'` 은 배열이 같을 때만 걸리므로 이 106행을 건드리지 않는다.)
--
-- 영향: 고3 학평 14문항이 지금(평가원 유형 평균 단계로 대신 붙던 것)과 다른 칸에 들어간다 — E2-L1 → E2-L2 12 · E2-L1 → E2-L3 1(도표) · S2-L3 → S2-L2 1(어법).
--   목록: H1803G3#24 · H1803G3#29(어법) · H1807G3#24 · H1810G3#24 · H1903G3#24 · H1907G3#24 · H2103G3#25 · H2203G3#25 · H2303G3#25 · H2403G3#25 · H2404G3#25 · H2407G3#25(→ L3) · H2503G3#25 · H2510G3#25.
--   고1 · 고2 는 학년별 지도의 재료가 된다(지금은 세지 않던 문항).
--
-- 되돌리기(롤백) SQL — **이번에 넣은 106행을 지운다**(데이터 삭제 — 되돌릴 때 그 내용을 따로 밝혀 승인받는다). 기존 행은 건드리지 않는다:
--   delete from public.csat_skeleton_item_map where source = 'a_extend' and judges = '{type-table,fill-20261115}';

insert into public.csat_skeleton_item_map
  (item_id, codebook_rev, source, primary_task, aux_tasks, level, vocab_level, sentence_level,
   agreement, judges, level_source, wrong_rate, section, level_boundary)
select i.id, 'v5-draft-2', 'a_extend', t.task, '{}',
       case when w.wr < 0.15 then 1 when w.wr < 0.35 then 2 when w.wr < 0.55 then 3 else 4 end,
       null, null, 'none', '{type-table,fill-20261115}', 'response_stats', w.wr, 'reading',
       (abs(w.wr - 0.15) <= 0.03 or abs(w.wr - 0.35) <= 0.03 or abs(w.wr - 0.55) <= 0.03)
from public.csat_items i
join public.csat_exams e on e.id = i.exam_id and e.kind = 'hakpyeong'
join public.csat_item_response_stats s on s.exam_id = i.exam_id and s.no = i.no
cross join lateral (select (1 - s.correct_rate)::numeric as wr) w
join (values
  ('R-BLANK','R4'),('R-BLANK2','R4'),('X-BLANK','R4'),('X-BLANK2','R4'),('R-IMPLY','R4'),
  ('R-CHART','E2'),('R-NOTICE','E2'),('R-FACT','E2'),('X-FACT','E2'),
  ('R-CLAIM','R3'),('R-GIST','R3'),('R-SUMMARY','R3'),('R-TITLE','R3'),('R-TOPIC','R3'),('X-TITLE','R3'),
  ('R-GRAMMAR','S2'),('R-VOCAB','V2'),('X-VOCAB','V2'),
  ('R-INSERT','R2'),('R-ORDER','R2'),('X-ORDER','R2'),('R-IRRELEVANT','R6'),
  ('R-MOOD','R5'),('R-PURPOSE','R5'),('R-REFER','R1'),('X-REFER','R1')
) t(type_id, task) on t.type_id = i.type_id
where i.no >= 18
  and not exists (select 1 from public.csat_skeleton_item_map m where m.item_id = i.id)
on conflict (item_id, codebook_rev) do nothing;
