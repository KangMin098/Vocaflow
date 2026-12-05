-- supabase/migrations/20261205240000_dictionary_kid_core.sql
-- 구간 설계 2막 ⑨-3 — 「어린이 기초 낱말」 보정 표. 승인 대기(검수 세션 적용).
-- shared_dictionary.v_level 은 건드리지 않는다. 커버리지 계산에서만 이 낱말을 V0 으로 친다.
-- 근거(실측 2026-12-05): 그림책 4권의 V6+ 「모르는 낱말」은 고유명사가 아니라(사전 조인에서 이미 빠짐)
-- bat·firefly·yawn·tummy·crow·crayon·pedal·sip 같은 어린이 낱말이 빈도 기반 v_level 로 높게 찍힌 것이다.
-- 되돌리기: DROP TABLE public.dictionary_kid_core;  (새 표만 — 기존 데이터 영향 없음)

CREATE TABLE IF NOT EXISTS public.dictionary_kid_core (
  word        text PRIMARY KEY,
  kid_v_level smallint NOT NULL DEFAULT 0 CHECK (kid_v_level BETWEEN 0 AND 2),
  source      text NOT NULL CHECK (source IN ('v0_fill_report', 'picture_book_audit')),
  added_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.dictionary_kid_core ENABLE ROW LEVEL SECURITY;
CREATE POLICY dictionary_kid_core_read ON public.dictionary_kid_core FOR SELECT USING (true);

COMMENT ON TABLE public.dictionary_kid_core IS
  '어린이 기초 낱말 — 커버리지 계산 전용 보정(사전 v_level 불변). 구간 설계 2막 ⑨-3.';
