-- supabase/migrations/20261205295000_coverage_inflection_base.sql
--
-- 상태: **적용하지 않음 — 사용자 승인 대기** (2026-12-05 작성 · 쓰기 없음 · 측정은 SELECT 시뮬레이션)
--
-- 결함: article_coverage_from_words 가 shared_dictionary 의 **동형 표제어 정확 일치**를 굴절 기본형보다
--   먼저 쓴다. 그래서 found → found(설립하다, V5) · fixed → fixed(형용사, V5) · hidden → hidden(V5) 로 잡히고,
--   find(V1→계산 V0) · fix(V4→3) · hide(V3→2) 로 가지 않는다. (근거: docs/proposals/segment-design.inbox.md
--   「판정 — 적용 · 낮은 칸 다시 쓰기 · O5 (18:55)」 2 · scripts/segment/o5-analysis.md)
--
-- 고침: 표면형이 정확 일치 표제어를 가질 때도, en_inflection_bases(표면형) 의 후보 중
--   **그 표면형을 자기 inflected_forms 에 적어 둔 표제어**(= 사전이 인정한 굴절 관계)의 계산 칸이 더 낮으면
--   그 낮은 칸을 쓴다. 정확 일치가 없을 때의 기존 폴백(첫 후보)은 그대로다. en_inflection_bases ·
--   en_negation_preserved · 약어 제외 · 의미 있음 조건은 기존과 같다.
--   (별도 표 en_inflection_bases / inflected_forms 는 없다 — en_inflection_bases 는 함수, inflected_forms 는
--    shared_dictionary 의 text[] 컬럼이다. 둘 다 to_regclass/정보 스키마로 확인.)
--
-- 측정 (개발 DB · 2026-12-05 · SELECT 만):
--   - 계산 칸이 내려가는 표면형 97개(사전 전체). 3칸 이상 내려가는 것: zoned 6>3 · outer 6>0 · winding 3>0 ·
--     wound 5>0 · found 5>0 · mistaken 7>1 · bent 6>3 · hidden 5>2 · drunk 3>0 · blues 3>0 · riding 3>0 ·
--     forbidden 7>3 · drinking 3>0 · fives 11>0 · loner 9>6 · nuts 10>3 · balls 3>0 · lending 7>2.
--     ※ 동형이의 위험: wound(상처)→wind · outer→out · blues/nuts/balls/fives 는 사전 inflected_forms 가 그렇게
--       적었기 때문에 내려간다. 글의 읽히는 칸을 한 칸 이상 낮출 만한 빈도는 아니지만 사전 정리 후보다.
--   - csat_korean 교재 원작 625편(이 중 O5 FAIL 355): 시뮬레이션 CTE(아래 새 정의와 같은 로직)로 재계산 —
--     현재 정의를 같은 CTE 로 재현한 값이 저장된 readable_from_v 와 625/625 일치.
--     읽히는 칸 이동 28편(모두 1~2칸 하강) · O5 FAIL 355 → 340 (**15편 해소**).
--   - publish-plan 306편(scripts/segment/publish-candidates/publish-plan.json): 칸 이동 21편 · 그중 FAIL 이던 17편 중
--     **13편 해소**. (306 교집합은 근사 델타식으로 셈 — 전체 30 이동/15 해소, 정확 CTE 는 28/15.)
--   - 시험 요구선(scripts/segment/cefrj-cap/report.md 방법, 기준 ≤0.3%p): csat_items 본문 토큰에서 바뀐 표면형이
--     칸 경계를 넘는 몫. 분모 = 정확 일치 해석 토큰(실제 분모보다 작다 → 상한값).
--       수능      V5 +0.021 · V6 +0.009 · V7 +0.002 %p
--       모평 고3  V5 +0.010 · V6 +0.003 · V7 +0.000
--       학평 고1  V5 +0.020 · V6 +0.013 · V7 +0.001
--       학평 고2  V5 +0.020 · V6 +0.019 · V7 +0.001
--       학평 고3  V5 +0.022 · V6 +0.011 · V7 +0.003      → 전부 ≤ 0.03%p, 통과.
--
-- 적용 뒤 할 일(이 파일 밖, 별도 승인): 영향 글 재계산 — compute_article_coverage(id) 를 대상 글에 돌리면
--   trg_set_readable_from_v 가 readable_from_v·comfortable_from_v 를 다시 쓴다.
--
-- 되돌리기(이전 살아 있는 정의 원문 · pg_get_functiondef 2026-12-05):
-- CREATE OR REPLACE FUNCTION public.article_coverage_from_words(p_words text[], p_freqs integer[])
--  RETURNS jsonb
--  LANGUAGE sql
--  STABLE
--  SET search_path TO 'public'
-- AS $function$
--   with w as (
--     select lower(trim(x)) as word, f::numeric as f
--     from unnest(p_words, p_freqs) as u(x, f)
--   ),
--   r as (
--     select w.f, coalesce(
--       (select coverage_calc_v(d.word, d.v_level, d.cefrj_wordlist_band) from shared_dictionary d
--         where d.word = w.word and d.v_level is not null and d.classified_by is not null
--           and d.meaning_ko is not null and length(d.meaning_ko) > 0),
--       (select coverage_calc_v(id2.word, id2.v_level, id2.cefrj_wordlist_band) from unnest(en_inflection_bases(w.word)) cand(c)
--          join shared_dictionary id2 on id2.word = cand.c
--         where id2.v_level is not null and id2.classified_by is not null
--           and id2.meaning_ko is not null and length(id2.meaning_ko) > 0
--           and en_negation_preserved(w.word, id2.word)
--           and coalesce(id2.word_register, 'standard') <> 'abbreviation'
--         order by id2.frequency_rank nulls last, length(id2.word) desc, id2.word
--         limit 1)
--     ) as v
--     from w
--   ),
--   h as (select v, sum(f) as n from r where v is not null group by v),
--   t as (select sum(n) as total from h)
--   select jsonb_object_agg(g::text,
--            round(100.0 * coalesce((select sum(n) from h where h.v <= g), 0) / t.total, 1))
--   from t cross join generate_series(1, 10) g
--   where t.total > 0
-- $function$;

CREATE OR REPLACE FUNCTION public.article_coverage_from_words(p_words text[], p_freqs integer[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with w as (
    select lower(trim(x)) as word, f::numeric as f
    from unnest(p_words, p_freqs) as u(x, f)
  ),
  r0 as (
    select w.f,
      (select coverage_calc_v(d.word, d.v_level, d.cefrj_wordlist_band) from shared_dictionary d
        where d.word = w.word and d.v_level is not null and d.classified_by is not null
          and d.meaning_ko is not null and length(d.meaning_ko) > 0) as v_exact,
      (select coverage_calc_v(id2.word, id2.v_level, id2.cefrj_wordlist_band) from unnest(en_inflection_bases(w.word)) cand(c)
         join shared_dictionary id2 on id2.word = cand.c
        where id2.v_level is not null and id2.classified_by is not null
          and id2.meaning_ko is not null and length(id2.meaning_ko) > 0
          and en_negation_preserved(w.word, id2.word)
          and coalesce(id2.word_register, 'standard') <> 'abbreviation'
        order by id2.frequency_rank nulls last, length(id2.word) desc, id2.word
        limit 1) as v_fallback,
      -- 사전이 이 표면형을 자기 굴절형으로 적은 기본형 중 가장 낮은 계산 칸
      (select min(coverage_calc_v(id2.word, id2.v_level, id2.cefrj_wordlist_band)) from unnest(en_inflection_bases(w.word)) cand(c)
         join shared_dictionary id2 on id2.word = cand.c
        where id2.word <> w.word
          and w.word = any(id2.inflected_forms)
          and id2.v_level is not null and id2.classified_by is not null
          and id2.meaning_ko is not null and length(id2.meaning_ko) > 0
          and en_negation_preserved(w.word, id2.word)
          and coalesce(id2.word_register, 'standard') <> 'abbreviation') as v_base
    from w
  ),
  r as (
    select f,
      case when v_exact is not null and v_base is not null and v_base < v_exact then v_base
           else coalesce(v_exact, v_fallback) end as v
    from r0
  ),
  h as (select v, sum(f) as n from r where v is not null group by v),
  t as (select sum(n) as total from h)
  select jsonb_object_agg(g::text,
           round(100.0 * coalesce((select sum(n) from h where h.v <= g), 0) / t.total, 1))
  from t cross join generate_series(1, 10) g
  where t.total > 0
$function$;

COMMENT ON FUNCTION public.article_coverage_from_words(text[], integer[]) IS
  '글 어휘 커버리지(V1~V10 누적 %). 정확 일치 표제어보다 낮은 칸의 굴절 기본형(그 표제어 inflected_forms 에 표면형이 있을 때)을 우선 — found→find. 20261205295000.';
