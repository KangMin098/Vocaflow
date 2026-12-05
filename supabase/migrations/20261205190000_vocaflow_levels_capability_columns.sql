-- supabase/migrations/20261205190000_vocaflow_levels_capability_columns.sql
--
-- S1 — V-Level 이름·기준선 재정렬 (새 컬럼만 더한다. 단어 배정은 건드리지 않는다)
--   vocaflow_levels 에 6컬럼을 더하고 12행(V0~V11)에 값을 채운다.
--   건드리지 않는 것: level · korean_name · korean_school · cefr_min · cefr_max · cumulative_word_count ·
--                    new_words_in_level · shared_dictionary.v_level (그 값에 shared_words ~106만 행 · 글·책의 칸이 걸려 있다).
--
-- 영향: vocaflow_levels 12행 UPDATE · 컬럼 6개 추가(전부 NULL 허용, 기본값 없음 → 기존 SELECT/INSERT 무영향).
--       이 테이블을 읽는 DB 객체는 함수 sync_cefr_from_v_level(cefr_min 만 읽음) 하나뿐 · 뷰 0개 · RLS 정책 1개(SELECT true) 그대로.
-- 복구: _rollback_20261205190000_vocaflow_levels_capability_columns.sql (컬럼 6개 DROP — 새 컬럼만 지운다).
--
-- 출처
--   capability_name_ko · kr_reality_line · kr_advanced_line : 설계 문서 S1-T1 지시값(V0~V5 의 학년 줄은 잠정값).
--   kr_exam_line   : S1-T0 재측정(2026-12-05, csat_items.passage 3,714편, 기능어 포함 토큰 · 사전에서 찾은 낱말 분모).
--                    표 = scratchpad/S1/V_LEVEL_KR_BASELINES.md. 「95% = 읽히는 칸 · 98% = 편한 칸」.
--   dict_cumulative_count : 이 마이그레이션 시점의 shared_dictionary(archived 제외) 칸별 누적 실측 — 아래 UPDATE 가 직접 센다.
--                    작성 시점 값: V0 0 · V1 893 · V2 2153 · V3 2995 · V4 3984 · V5 6039 · V6 9007 · V7 12995 · V8 16810 · V9 26521 · V10 32579 · V11 50763.
--   kr_public_line : 컬럼만 만든다(어드민 참고용 · 교육과정 기준선). 값은 S3-E2(2022 개정 별표 3 태그) 뒤에 채운다 — 지금은 NULL.

ALTER TABLE public.vocaflow_levels
  ADD COLUMN IF NOT EXISTS capability_name_ko     text,
  ADD COLUMN IF NOT EXISTS kr_reality_line        text,
  ADD COLUMN IF NOT EXISTS kr_advanced_line       text,
  ADD COLUMN IF NOT EXISTS kr_exam_line           text,
  ADD COLUMN IF NOT EXISTS kr_public_line         text,
  ADD COLUMN IF NOT EXISTS dict_cumulative_count  integer;

COMMENT ON COLUMN public.vocaflow_levels.capability_name_ko IS '학습자에게 보이는 칸 이름(할 수 있는 것 기준). korean_name(학년 이름)을 대체해 화면에 쓴다.';
COMMENT ON COLUMN public.vocaflow_levels.kr_reality_line IS '한국 기본 경로(현실)에서 이 칸에 서는 학년. V0~V5 는 잠정값(실측 전).';
COMMENT ON COLUMN public.vocaflow_levels.kr_advanced_line IS '영어유치원 등 앞선 경로에서 이 칸에 서는 학년. V0~V5 는 잠정값(실측 전).';
COMMENT ON COLUMN public.vocaflow_levels.kr_exam_line IS '이 칸의 어휘로 학평·모평·수능 지문 낱말을 얼마나 아는가(csat_items 실측). 학습자 화면용 요구선.';
COMMENT ON COLUMN public.vocaflow_levels.kr_public_line IS '교육과정(교과서) 기준선 — 어드민 참고용, 학습자 화면에 내지 않는다. 값은 S3-E2 뒤에 채운다.';
COMMENT ON COLUMN public.vocaflow_levels.dict_cumulative_count IS 'shared_dictionary(archived 제외) 칸별 누적 실측. cumulative_word_count(설계값)와 나란히 본다.';

-- 칸 이름 + 한국 경로 줄 (V9~V11 은 기존 korean_name 의 대상 표현만 다듬은 제안값)
UPDATE public.vocaflow_levels v SET
  capability_name_ko = x.name,
  kr_reality_line    = x.reality,
  kr_advanced_line   = x.advanced
FROM (VALUES
  (0::smallint,  '소리와 첫 단어',        '5~6세',      '4~5세'),
  (1::smallint,  '기초 단어 900',         '7세~초1',    '6세'),
  (2::smallint,  '생활 어휘 2,000',       '초2~3',      '7세'),
  (3::smallint,  '기본 어휘 3,000',       '초4~5',      '초1~2'),
  (4::smallint,  '교과서 밖 첫 칸',       '초6~중1',    '초3~4'),
  (5::smallint,  '시험 지문 입문',        '중2~3',      '초5~6'),
  (6::smallint,  '시험 지문이 읽힌다',    '고1',        '초6~중1'),
  (7::smallint,  '시험 지문이 편하다',    '고2~3',      '중2~3'),
  (8::smallint,  '수능 너머',             '고3 상위',   '고1'),
  (9::smallint,  '대학원·교환학생 어휘',  NULL,         NULL),
  (10::smallint, '영문과·번역가 어휘',    NULL,         NULL),
  (11::smallint, '원어민 학술·전문 어휘', NULL,         NULL)
) AS x(level, name, reality, advanced)
WHERE v.level = x.level;

-- 시험 요구선 — S1-T0 실측(기능어 포함 토큰, 분모=사전에서 찾은 낱말). V0~V2·V9~V11 은 시험과 무관해 NULL.
UPDATE public.vocaflow_levels v SET kr_exam_line = x.line
FROM (VALUES
  (3::smallint, '학평·수능 지문 낱말의 81~85%'),
  (4::smallint, '학평·수능 지문 낱말의 87~90%'),
  (5::smallint, '학평·수능 지문 낱말의 92~94% (95%에 못 미침)'),
  (6::smallint, '학평·수능 지문 낱말의 95~97% — 읽히는 칸'),
  (7::smallint, '고1 학평·수능 98%+ — 편한 칸 (고2·3 학평 97~98%)'),
  (8::smallint, '학평·모평·수능 98.6~99.3% — 편한 칸')
) AS x(level, line)
WHERE v.level = x.level;

-- 사전 실측 누적 (archived 제외, 표제어 수)
UPDATE public.vocaflow_levels v SET dict_cumulative_count = c.cum
FROM (
  SELECT l.level,
         COALESCE(SUM(n.cnt) FILTER (WHERE n.v_level <= l.level), 0)::integer AS cum
  FROM public.vocaflow_levels l
  LEFT JOIN (
    SELECT v_level, COUNT(*) AS cnt
    FROM public.shared_dictionary
    WHERE COALESCE(archived, false) = false AND v_level IS NOT NULL
    GROUP BY v_level
  ) n ON true
  GROUP BY l.level
) c
WHERE v.level = c.level;
