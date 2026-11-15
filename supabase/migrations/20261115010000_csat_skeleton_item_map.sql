-- supabase/migrations/20261115010000_csat_skeleton_item_map.sql
--
-- 학습지도 뼈대 v5(트랙 B SB1 · 2026-11-15) — 문항 → 과제 대응표(Q-matrix) 표 두 개. 새 표만(기존 표 · v4 무변경).
--   csat_skeleton_judgment : 판정자 한 명의 판정 한 줄(원장). 같은 문항 · 같은 회차(round) · 같은 판정자는 한 번만.
--   csat_skeleton_item_map : 확정 대응(문항 × 코드북 판본). 주 과제 1 · 보조 0~2 · 필요 수준 · 요구 어휘/문장 수준 · 일치 여부.
--   판정 출처 열(source)로 트랙 B 시범 · 평가원 전체(b_pilot · b_kice)와 트랙 A 확장(a_extend)을 가른다(S2 두 세션 약속).
--   서버 전용: RLS 켜고 정책 없음(service_role 만). 학습자 화면은 읽지 않는다(v5 승인 전).
--
-- 복구 SQL(이 두 표만 · 다른 표 영향 없음 · 적재된 판정이 함께 사라진다 — 실행 전 행 수 확인):
--   DROP TABLE IF EXISTS public.csat_skeleton_item_map;
--   DROP TABLE IF EXISTS public.csat_skeleton_judgment;

CREATE TABLE public.csat_skeleton_judgment (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id       text NOT NULL REFERENCES public.csat_items(id) ON DELETE CASCADE,
  codebook_rev  text NOT NULL,
  round         text NOT NULL,
  source        text NOT NULL CHECK (source IN ('b_pilot', 'b_kice', 'a_extend')),
  judge         text NOT NULL,
  judge_model   text NOT NULL,
  primary_task  text NOT NULL,
  aux_tasks     text[] NOT NULL DEFAULT '{}' CHECK (cardinality(aux_tasks) <= 2),
  level         smallint NOT NULL CHECK (level BETWEEN 1 AND 4),
  confidence    text NOT NULL CHECK (confidence IN ('high', 'low')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_id, round, judge)
);
CREATE INDEX csat_skeleton_judgment_round_idx ON public.csat_skeleton_judgment (round, item_id);

CREATE TABLE public.csat_skeleton_item_map (
  item_id         text NOT NULL REFERENCES public.csat_items(id) ON DELETE CASCADE,
  codebook_rev    text NOT NULL,
  source          text NOT NULL CHECK (source IN ('b_pilot', 'b_kice', 'a_extend')),
  primary_task    text,
  aux_tasks       text[] NOT NULL DEFAULT '{}',
  level           smallint CHECK (level BETWEEN 1 AND 4),
  vocab_level     numeric,
  sentence_level  numeric,
  agreement       text NOT NULL CHECK (agreement IN ('3of3', '2of3', 'none')),
  judges          text[] NOT NULL DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (item_id, codebook_rev)
);
COMMENT ON COLUMN public.csat_skeleton_item_map.primary_task IS '3 판정 중 2 이상이 같은 주 과제 · 일치 못 하면 null(agreement none) — 별도 목록';

ALTER TABLE public.csat_skeleton_judgment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.csat_skeleton_item_map ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.csat_skeleton_judgment FROM anon, authenticated;
REVOKE ALL ON public.csat_skeleton_item_map FROM anon, authenticated;
