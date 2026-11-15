-- supabase/migrations/20261115080000_csat_virtual_learner.sql
--
-- 등급별 가상 학습자(V1 기준서 · 트랙 B VB3 · 2026-11-15) — **합성 자료 전용** 새 표 4개. 기존 표 · 실제 통계 · 학습자 기록과 섞지 않는다.
--   모든 표에 synthetic 열(항상 true · CHECK). 서버 전용: RLS 켜고 정책 없음. 화면 수치로 쓰지 않는다.
--   csat_vl_profile     수준표 판본(등급 × 요소 · 출처 표기 포함 jsonb)
--   csat_vl_learner     가상 학습자 인스턴스(등급 · 유형 · 씨앗)
--   csat_vl_response    합성 응답(풀이자 답 · 시간 초과 찍기 · 생성 응답지)
--   csat_vl_calibration 보정 · 검증 기록(매개변수 · V1~V6 수치)
--
-- 복구 SQL(이 네 표만 · 합성 행이 함께 사라진다):
--   DROP TABLE IF EXISTS public.csat_vl_response; DROP TABLE IF EXISTS public.csat_vl_learner;
--   DROP TABLE IF EXISTS public.csat_vl_calibration; DROP TABLE IF EXISTS public.csat_vl_profile;

CREATE TABLE public.csat_vl_profile (
  rev        text PRIMARY KEY,
  data       jsonb NOT NULL,
  synthetic  boolean NOT NULL DEFAULT true CHECK (synthetic),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.csat_vl_learner (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  profile_rev text NOT NULL REFERENCES public.csat_vl_profile(rev),
  run         text NOT NULL,
  grade       smallint NOT NULL CHECK (grade BETWEEN 1 AND 9),
  type        text NOT NULL,
  seed        text NOT NULL,
  synthetic   boolean NOT NULL DEFAULT true CHECK (synthetic),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run, grade, type, seed)
);
CREATE TABLE public.csat_vl_response (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id  bigint NOT NULL REFERENCES public.csat_vl_learner(id) ON DELETE CASCADE,
  item_id     text NOT NULL,
  choice      smallint NOT NULL CHECK (choice BETWEEN 1 AND 5),
  source      text NOT NULL CHECK (source IN ('solver', 'timeout_guess', 'generated')),
  solver      text,
  confidence  numeric,
  guessed     boolean NOT NULL DEFAULT false,
  synthetic   boolean NOT NULL DEFAULT true CHECK (synthetic),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (learner_id, item_id, source, solver)
);
CREATE INDEX csat_vl_response_item_idx ON public.csat_vl_response (item_id);
CREATE TABLE public.csat_vl_calibration (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run         text NOT NULL UNIQUE,
  profile_rev text NOT NULL REFERENCES public.csat_vl_profile(rev),
  params      jsonb NOT NULL,
  metrics     jsonb NOT NULL,
  synthetic   boolean NOT NULL DEFAULT true CHECK (synthetic),
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.csat_vl_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.csat_vl_learner ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.csat_vl_response ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.csat_vl_calibration ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.csat_vl_profile, public.csat_vl_learner, public.csat_vl_response, public.csat_vl_calibration FROM anon, authenticated;
