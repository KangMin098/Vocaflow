-- supabase/migrations/20261115001000_csat_analysis_insert_renumber.sql
--
-- 삽입 유형 문장 번호 칸 정정 5건(화면 기준 = 주어진 문장이 1번 · _a12/insert-recheck5.json) — 번호 칸만 바뀐 판본이라
-- 직전 발행 판본의 3인 pass 를 승계(발행 가드용 · findings 첫 줄 「승계 — 새 독립 검수 아님」)하고 바로 발행한다.
--   2019#38 v4→v5: answer_locus.sentence_index [5,6]→[6,7] · ③ confirmed_at.sentence_index [5,6]→[6,7]
--   2019#39 v4→v5: answer_locus.sentence_index [5,6]→[6,7]
--   M2006#39 v4→v5: answer_locus.sentence_index [5,6]→[6,7]
--   M2109#39 v3→v4: answer_locus.sentence_index [4,5]→[5,6] · ④ confirmed_at.sentence_index [6]→[7]
--   M2409#38 v3→v4: answer_locus.sentence_index [6,8]→[7,8]
-- 재실행 안전.
-- 복구:
--   update public.csat_item_analyses set status = 'in_review', updated_at = now() where source = 'insert-renumber-20261115' and status = 'published';
--   (그 뒤 필요하면) delete from public.csat_analysis_reviews r using public.csat_item_analyses a where r.analysis_id = a.id and a.source = 'insert-renumber-20261115';
--   delete from public.csat_item_analyses where source = 'insert-renumber-20261115';

with fx(item_id, base, nv, si, cn, csi) as (values
  ('2019#38', 4, 5, '[6,7]'::jsonb, 3, '[6,7]'::jsonb),
  ('2019#39', 4, 5, '[6,7]'::jsonb, null::int, null::jsonb),
  ('M2006#39', 4, 5, '[6,7]'::jsonb, null, null),
  ('M2109#39', 3, 4, '[5,6]'::jsonb, 4, '[7]'::jsonb),
  ('M2409#38', 3, 4, '[7,8]'::jsonb, null, null)
)
insert into public.csat_item_analyses (item_id, version, measured_ability, design_intent, answer_locus, choice_analysis, solve_procedure, time_budget_sec, difficulty, required_vocab, answer_unknown, body_recovered, status, source, analyst_run, units_version, units_hash)
select a.item_id, fx.nv, a.measured_ability, a.design_intent,
       jsonb_set(a.answer_locus, '{sentence_index}', fx.si),
       case when fx.cn is null then a.choice_analysis else
         (select jsonb_agg(case when (c->>'n')::int = fx.cn and c ? 'confirmed_at' then jsonb_set(c, '{confirmed_at,sentence_index}', fx.csi) else c end order by o)
            from jsonb_array_elements(a.choice_analysis) with ordinality e(c, o)) end,
       a.solve_procedure, a.time_budget_sec, a.difficulty, a.required_vocab, a.answer_unknown, a.body_recovered,
       'in_review', 'insert-renumber-20261115', a.analyst_run, a.units_version, a.units_hash
  from fx join public.csat_item_analyses a on a.item_id = fx.item_id and a.version = fx.base and a.status = 'published'
 where not exists (select 1 from public.csat_item_analyses x where x.item_id = fx.item_id and x.version = fx.nv);

insert into public.csat_analysis_reviews (analysis_id, persona, verdict, findings, checked)
select distinct on (n.id, r.persona) n.id, r.persona, 'pass',
       jsonb_build_array('승계 — 새 독립 검수 아님: 직전 발행 판본 v' || p.version || ' 의 pass 를 옮김. 차이는 answer_locus · confirmed_at 의 문장 번호 칸뿐(화면 기준 = 주어진 문장 1번)') || r.findings,
       r.checked
  from public.csat_item_analyses n
  join public.csat_item_analyses p on p.item_id = n.item_id and p.version = n.version - 1 and p.status = 'published'
  join public.csat_analysis_reviews r on r.analysis_id = p.id and r.verdict = 'pass'
 where n.source = 'insert-renumber-20261115'
   and not exists (select 1 from public.csat_analysis_reviews x where x.analysis_id = n.id and x.persona = r.persona)
 order by n.id, r.persona, r.reviewed_at desc;

update public.csat_item_analyses set status = 'published', updated_at = now()
 where source = 'insert-renumber-20261115' and status = 'in_review';
