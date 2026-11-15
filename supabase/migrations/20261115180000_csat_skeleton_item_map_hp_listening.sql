-- supabase/migrations/20261115180000_csat_skeleton_item_map_hp_listening.sql
--
-- S14 §0-1 — 학력평가 듣기 문항(1~17번)을 대응표(csat_skeleton_item_map)에 추가한다(INSERT 만 · 기존 행 무변경).
-- 앞 단계: 듣기 문항 자체는 적재 도구가 넣는다(새 행만 · 대본 없음) —
--   npx tsx apps/web/scripts/csat-listening/load-hakpyeong.mts --corpus scripts/csat/data/corpus-hakpyeong.json --columns scripts/csat/data/columns2 --commit
--   → csat_listening_items 에 source = 'edu-office-paper' 행(104회차 × 17문항). 이 파일은 그 행들을 읽어 대응표 행을 만든다.
-- 값의 규칙은 평가원 듣기 대응(20261115100000)과 같다:
--   유형(type_code) → 과제: L1 = 목적 · 의견 · 요지 · 주제 · 긴 담화 주제 / L2 = 그림 · 할 일 · 부탁 · 이유 · 금액 · 언급 · 내용일치 · 도표 · 긴 담화 언급 / L3 = 관계 · 응답 · 상황
--   난도 단계 = 그 회차 응답 통계의 오답률(경계 0.15 · 0.35 · 0.55). 응답 통계가 없는 회차(3회차 · 51문항)는 단계를 비운다.
-- 표식: judges = '{type-table,hp-listening-20261115}' — 이 행들만 따로 되돌릴 수 있다.
--
-- 되돌리기(롤백) SQL — 이번에 넣은 행을 지운다(데이터 삭제 — 되돌릴 때 따로 승인받는다):
--   delete from public.csat_skeleton_item_map where section = 'listening' and judges = '{type-table,hp-listening-20261115}';
--   delete from public.csat_listening_items where source = 'edu-office-paper';

insert into public.csat_skeleton_item_map
  (item_id, codebook_rev, source, primary_task, aux_tasks, level, vocab_level, sentence_level,
   agreement, judges, level_source, wrong_rate, section, level_boundary)
select l.item_id, 'v5-proposal-2', 'a_extend', t.task, '{}',
       case when w.wr is null then null when w.wr < 0.15 then 1 when w.wr < 0.35 then 2 when w.wr < 0.55 then 3 else 4 end,
       null, null, 'none', '{type-table,hp-listening-20261115}',
       case when w.wr is null then null else 'response_stats' end, w.wr, 'listening',
       case when w.wr is null then null else (abs(w.wr - 0.15) <= 0.03 or abs(w.wr - 0.35) <= 0.03 or abs(w.wr - 0.55) <= 0.03) end
from public.csat_listening_items l
join (values
  ('L-PURPOSE','L1'),('L-OPINION','L1'),('L-GIST','L1'),('L-TOPIC','L1'),('L-LONG-TOPIC','L1'),
  ('L-PICTURE','L2'),('L-TODO','L2'),('L-REQUEST','L2'),('L-REASON','L2'),('L-PRICE','L2'),('L-MENTION','L2'),('L-FACT','L2'),('L-CHART','L2'),('L-LONG-MENTION','L2'),
  ('L-RELATION','L3'),('L-RESPONSE','L3'),('L-SITUATION','L3')
) t(type_code, task) on t.type_code = l.type_code
left join public.csat_item_response_stats s on s.exam_id = l.exam_id and s.no = l.no
cross join lateral (select (1 - s.correct_rate)::numeric as wr) w
where l.source = 'edu-office-paper'
on conflict (item_id, codebook_rev) do nothing;
