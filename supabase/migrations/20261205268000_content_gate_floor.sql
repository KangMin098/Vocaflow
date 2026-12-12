-- supabase/migrations/20261205268000_content_gate_floor.sql
--
-- 승인 대기 — 적용하지 않음. (segment-design.inbox 「판정 — 자를 더 구부리지 않는다」 4)
--
-- 무엇: content_gate_publishable('article', id) → run_content_quality_gates → select_article_vocab 의
--   추출 하한을 고정 「V6 이상」에서 「그 글의 읽히는 칸(readable_from_v)보다 높은 낱말」로 낮춘다.
--   식: v >= LEAST(6, COALESCE(readable_from_v, 5) + 1)
--     · 하한은 **낮추기만** 한다(6 이 상한). readable_from_v ≥ 5 또는 NULL 이면 지금과 똑같이 6.
--     · 순수형 「v > readable_from_v」는 V7~V10 발행 글의 하한을 올려 6편을 「추출 비어있음」으로
--       바꾸므로(아래 측정) 채택하지 않았다.
--   바뀌는 것은 select_article_vocab 의 WHERE 한 줄과 art CTE 가 readable_from_v 를 읽는 것뿐.
--   트리거 trg_la_require_compose_gates · content_gate_publishable · run_content_quality_gates 는 손대지 않는다.
--   영향: 같은 함수를 쓰는 발행 트리거(trg_la_publish_word_set)의 단어세트도 쉬운 글(V2~V4)에서는
--     그 칸 위 낱말로 만들어진다 — 기존 발행 글(최저 V5)은 하한 6 그대로라 세트가 바뀌지 않는다.
--
-- 측정 (2026-12-05 · SELECT 로 두 로직 재현 · 같은 후보 필터: classified · 미보관 · 뜻 있음 · 노이즈 register 제외)
--   현재 발행 글 258편:
--     전: 추출 비어있지 않음 258 / 비어있음 0
--     후: 추출 비어있지 않음 258 / 비어있음 0     → 판정 바뀐 글 0편
--     (참고 · 채택 안 한 순수형 「v > readable_from_v」: 252 / 6 → 6편 바뀜)
--   ready 원작 V2~V5 (313편, 발행 계획 306편 포함):
--     전: 비어있지 않음 255 · 후: 286 (+31). 나머지 27편은 그 칸 위 낱말 자체가 없다(여전히 차단).
--   I7(추출 노이즈)은 후보 필터가 이미 노이즈 register 를 빼므로 하한 변화로 FAIL 이 생기지 않는다.
--
-- 되돌리기: 아래 함수 본문에서 WHERE 줄을 `COALESCE(cs.sense_v, sd.v_level) >= 6` 로,
--   art CTE 를 `SELECT la.id, la.article_v_level FROM ...` 로 되돌린 CREATE OR REPLACE 를 적용.

CREATE OR REPLACE FUNCTION public.select_article_vocab(p_article_id uuid)
 RETURNS TABLE(word text, lemma text, meaning_ko text, v_level smallint, cefr_level text, pos text, example_en text, word_register text, frequency_rank integer, frequency_in_article integer, skill_level smallint, composite_score numeric, sort_order integer, first_sentence text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
 SET statement_timeout TO '30000'
AS $function$
  SELECT public._assert_admin_or_service();  -- 2026-10-06 G2 접근 검사(결과문은 아래 마지막 문장)
  WITH art AS (SELECT la.id, la.article_v_level, la.readable_from_v FROM library_articles la WHERE la.id = p_article_id),
  cand AS (
    SELECT DISTINCT ON (sd.word)
      lower(av.word) AS surface, sd.word AS headword,
      COALESCE(cs.sense_meaning, sd.meaning_ko) AS meaning_ko,
      COALESCE(cs.sense_v, sd.v_level) AS v_level,
      sd.cefr_level AS cefr_level, COALESCE(cs.sense_pos, sd.pos) AS pos,
      sd.example_en AS example_en, sd.verified AS verified,
      COALESCE(sd.word_register, 'standard') AS word_register,
      sd.frequency_rank AS frequency_rank, av.frequency_in_article AS frequency_in_article,
      sd.skill_level AS skill_level, av.first_sentence AS first_sentence,
      art.article_v_level AS avl
    FROM art
    JOIN library_article_vocabularies av ON av.library_article_id = art.id
    JOIN shared_dictionary sd ON sd.word = CASE
      WHEN EXISTS (SELECT 1 FROM shared_dictionary x
                   WHERE x.word = lower(av.word)
                     AND x.classified_by IS NOT NULL
                     AND NOT x.archived
                     AND x.meaning_ko IS NOT NULL AND length(x.meaning_ko) > 0)
      THEN lower(av.word)
      ELSE resolve_dict_headword(av.word)
    END
    LEFT JOIN LATERAL (
      SELECT (s->>'v_level')::smallint AS sense_v, s->>'meaning' AS sense_meaning, s->>'pos' AS sense_pos
      FROM jsonb_array_elements(sd.meanings_ko) s
      WHERE s->>'pos' = COALESCE(av.context_pos, infer_form_pos(lower(av.word), sd.word))
      ORDER BY ((s->>'v_level') IS NOT NULL) DESC LIMIT 1
    ) cs ON true
    -- 2026-12-05: 하한 = 그 글의 읽히는 칸보다 높은 낱말(상한 6 — 낮추기만 한다)
    WHERE COALESCE(cs.sense_v, sd.v_level) >= LEAST(6, COALESCE(art.readable_from_v, 5) + 1)
      AND sd.classified_by IS NOT NULL
      AND NOT sd.archived
      AND COALESCE(cs.sense_meaning, sd.meaning_ko) IS NOT NULL
      AND length(COALESCE(cs.sense_meaning, sd.meaning_ko)) > 0
      AND COALESCE(sd.word_register, 'standard') NOT IN ('archaic_literary', 'period_cultural', 'phrase_unit', 'brand', 'abbreviation', 'proper_noun')
    ORDER BY sd.word, av.frequency_in_article DESC NULLS LAST
  ),
  norm AS (SELECT c.*, MAX(c.frequency_in_article) OVER () AS article_max_freq FROM cand c),
  scored AS (SELECT n.*, public._extract_composite_score(n.frequency_rank, n.frequency_in_article, n.article_max_freq::int, n.v_level, n.verified, n.example_en, n.skill_level, n.avl) AS composite_score FROM norm n)
  SELECT s.surface AS word, s.headword AS lemma, s.meaning_ko, s.v_level, s.cefr_level, s.pos, s.example_en, s.word_register,
    s.frequency_rank, s.frequency_in_article, s.skill_level, s.composite_score,
    ROW_NUMBER() OVER (ORDER BY s.composite_score DESC, s.frequency_in_article DESC NULLS LAST, s.v_level ASC, s.surface)::int AS sort_order,
    s.first_sentence
  FROM scored s
$function$;
