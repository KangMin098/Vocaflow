-- supabase/migrations/20261115060000_csat_skeleton_marker.sql
--
-- 학습지도 뼈대 v5(트랙 B SB2.5 · 2026-11-15) — 문항별 관측 표지 판정 원장. 새 표만(기존 표 · v4 무변경).
--   판정자 한 명의 표지 6개(ev 결정 근거 범위 · rs 정답-근거 표현 거리 · cue 명시 단서 · comb 결합 수 · scope 범위 표현 · ref 지시 추적).
--   정의 = 작업 폴더 _s/marker-guide.md. 수준 · 보조 과제는 이 표지의 다수값에서 규칙으로 낸다(판정자가 수준을 직접 고르지 않는다).
--   서버 전용: RLS 켜고 정책 없음.
--
-- 복구 SQL(이 표만 · 판정 행이 함께 사라진다): DROP TABLE IF EXISTS public.csat_skeleton_marker;

CREATE TABLE public.csat_skeleton_marker (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id     text NOT NULL REFERENCES public.csat_items(id) ON DELETE CASCADE,
  round       text NOT NULL,
  judge       text NOT NULL,
  judge_model text NOT NULL,
  ev          smallint NOT NULL CHECK (ev BETWEEN 1 AND 3),
  rs          smallint NOT NULL CHECK (rs BETWEEN 0 AND 2),
  cue         smallint NOT NULL CHECK (cue IN (0, 1)),
  comb        smallint NOT NULL CHECK (comb BETWEEN 1 AND 3),
  scope       smallint NOT NULL CHECK (scope IN (0, 1)),
  ref         smallint NOT NULL CHECK (ref IN (0, 1)),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_id, round, judge)
);
CREATE INDEX csat_skeleton_marker_round_idx ON public.csat_skeleton_marker (round, item_id);
ALTER TABLE public.csat_skeleton_marker ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.csat_skeleton_marker FROM anon, authenticated;
