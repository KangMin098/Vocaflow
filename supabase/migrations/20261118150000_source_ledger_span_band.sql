-- supabase/migrations/20261118150000_source_ledger_span_band.sql
-- S43(작업 A · 사용자 승인 · 개발 DB jajenrevcbmrpaliomxv): 원장 구간에 「실제 시험 띠」(잣대 exam-band-2.1 · G3)를 붙이는 별 표.
-- 출처: _g/census/out/exam-band/PROPOSAL_ledger_band.sql(G3 제안) 그대로 + 원장 표와 같은 권한(RLS 켜짐 · 정책 없음 · service_role SELECT · INSERT).
-- 추가만 — 기존 표 · CHECK · 적재 계약(source-ledger-load.ts) 무변경. 자가 바뀌면 ruler_version 을 올려 덮지 않고 더한다.
BEGIN;

CREATE TABLE IF NOT EXISTS public.source_ledger_span_band (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  span_id uuid NOT NULL REFERENCES public.source_ledger_span(id) ON DELETE CASCADE,
  ruler_version text NOT NULL CHECK (ruler_version ~ '^exam-band-[0-9]+(\.[0-9]+)?$'),
  span_content_sha256 text NOT NULL CHECK (span_content_sha256 ~ '^[0-9a-f]{64}$'),
  exam_band text NOT NULL CHECK (exam_band IN ('below','hak1','hak2','top','above')),
  band_fit text NOT NULL CHECK (band_fit IN ('in','edge','out')),
  position text CHECK (position IN ('low','mid','high')),
  as_type text,
  below_est text CHECK (below_est IN ('초','중1','중2','중3')),
  numeric_band text CHECK (numeric_band IN ('below','hak1','hak2','top','above')),
  band_distance numeric,
  judge_model text NOT NULL,
  judge_detail jsonb NOT NULL,
  judged_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (span_id, ruler_version),
  CHECK ((exam_band = 'below') = (below_est IS NOT NULL)),
  CHECK ((exam_band IN ('below','above')) = (band_fit = 'out'))
);
CREATE INDEX IF NOT EXISTS source_ledger_span_band_band ON public.source_ledger_span_band (ruler_version, exam_band, band_fit);

ALTER TABLE public.source_ledger_span_band ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.source_ledger_span_band FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.source_ledger_span_band FROM service_role;
GRANT SELECT, INSERT ON public.source_ledger_span_band TO service_role;

COMMENT ON TABLE public.source_ledger_span_band IS 'S43 — 원장 구간의 실제 시험 띠(hak1 · hak2 · top · below · above). 값은 span_content_sha256 이 지금 구간과 같을 때만 유효. 생산 줄은 --band-rule 일 때만 읽는다(기본 꺼짐).';

COMMIT;
