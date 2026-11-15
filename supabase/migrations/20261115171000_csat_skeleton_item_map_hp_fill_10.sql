-- supabase/migrations/20261115171000_csat_skeleton_item_map_hp_fill_10.sql
--
-- S12 §0-2 — 유형을 바로잡은 학력평가 독해 10문항(20261115170000_csat_items_hp_untyped_10_repair)을 대응표(csat_skeleton_item_map)에 추가한다(INSERT 만 · 기존 행 무변경).
-- 값의 규칙은 20261115151000_csat_skeleton_item_map_hp_fill_106 과 같다: 유형 → 과제 · 그 회차 응답 통계의 오답률 → 난도 단계(경계 0.15 · 0.35 · 0.55).
-- 표식: judges = '{type-table,fill-20261115b}' — 이 10행만 따로 되돌릴 수 있다. 고1 9문항 · 고2 1문항(고3 0 — 수능 기준 지도에는 영향 없음).
--
-- 되돌리기(롤백) SQL — 이번에 넣은 10행을 지운다(데이터 삭제 — 되돌릴 때 따로 승인받는다):
--   delete from public.csat_skeleton_item_map where source = 'a_extend' and judges = '{type-table,fill-20261115b}';

insert into public.csat_skeleton_item_map
  (item_id, codebook_rev, source, primary_task, aux_tasks, level, vocab_level, sentence_level,
   agreement, judges, level_source, wrong_rate, section, level_boundary)
select i.id, 'v5-draft-2', 'a_extend', t.task, '{}',
       case when w.wr < 0.15 then 1 when w.wr < 0.35 then 2 when w.wr < 0.55 then 3 else 4 end,
       null, null, 'none', '{type-table,fill-20261115b}', 'response_stats', w.wr, 'reading',
       (abs(w.wr - 0.15) <= 0.03 or abs(w.wr - 0.35) <= 0.03 or abs(w.wr - 0.55) <= 0.03)
from public.csat_items i
join public.csat_item_response_stats s on s.exam_id = i.exam_id and s.no = i.no
cross join lateral (select (1 - s.correct_rate)::numeric as wr) w
join (values ('R-BLANK','R4'),('R-CLAIM','R3'),('R-GRAMMAR','S2'),('R-INSERT','R2'),('R-ORDER','R2')) t(type_id, task) on t.type_id = i.type_id
where i.id in ('H1903G1#28','H1906G1#31','H1906G1#32','H1906G1#33','H1906G1#34','H1906G1#36','H1906G1#37','H1906G1#38','H1906G1#39','H2403G2#20')
  and not exists (select 1 from public.csat_skeleton_item_map m where m.item_id = i.id)
on conflict (item_id, codebook_rev) do nothing;
