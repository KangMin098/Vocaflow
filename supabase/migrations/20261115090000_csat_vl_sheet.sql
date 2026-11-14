-- supabase/migrations/20261115090000_csat_vl_sheet.sql
--
-- 등급별 가상 학습자 2판(트랙 B · 2026-11-15) — 합성 응답지 표(한 줄 = 한 사람 × 한 시험). 새 표만 · 합성 전용(synthetic CHECK) · 서버 전용.
--   source: irt_v2 = 통계 기반 생성기(scripts/csat/virtual/generate.mjs) · pilot_v1_solver = 1판 시범의 모델 풀이(입력 제한 방식 · 보관용).
--   choices = item_from 번부터 문항 번호 순 선지(0 = 풀지 않음 · 시간 초과).
-- 복구 SQL: DROP TABLE IF EXISTS public.csat_vl_sheet;

CREATE TABLE public.csat_vl_sheet (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run         text NOT NULL,
  source      text NOT NULL CHECK (source IN ('irt_v2', 'pilot_v1_solver')),
  params_rev  text NOT NULL,
  exam_id     text NOT NULL,
  grade       smallint NOT NULL CHECK (grade BETWEEN 1 AND 9),
  type        text NOT NULL,
  seed        text NOT NULL,
  solver      text,
  theta       numeric,
  score       integer,
  item_from   smallint NOT NULL,
  choices     text NOT NULL,
  synthetic   boolean NOT NULL DEFAULT true CHECK (synthetic),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run, exam_id, grade, type, seed, solver)
);
COMMENT ON TABLE public.csat_vl_sheet IS '가상 학습자 합성 응답지(한 줄 = 한 사람 × 한 시험). choices = item_from 번부터 문항 번호 순 선지(0 = 풀지 않음). 실제 학습자 기록 아님 — 화면 수치로 쓰지 않는다.';
ALTER TABLE public.csat_vl_sheet ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.csat_vl_sheet FROM anon, authenticated;
