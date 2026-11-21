-- D3 rubric1.1 DRAFT ONLY: not executed. Development project: jajenrevcbmrpaliomxv.
-- Approval requires this file's full SHA-256, impact and rollback review.
-- Adds two tables/indexes only; does not update existing article judgments.
BEGIN;

CREATE TABLE public.source_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.library_articles(id) ON DELETE RESTRICT,
  rubric_version text NOT NULL CHECK (rubric_version ~ '^[0-9]+([.][0-9]+)?$'),
  decision text NOT NULL CHECK (decision IN ('use','adapt','exclude','sentence_only')),
  exclude_reason text CHECK (exclude_reason IN
    ('too_easy','too_hard','no_thesis','fragment','dated','sensitive','promo',
     'format_debris','duplicate','not_english_prose','other','unreliable')),
  source_note text NOT NULL CHECK (length(btrim(source_note)) > 0),
  sent_mode text NOT NULL CHECK (sent_mode IN ('full','sections','head')),
  model text, -- NULL means the CLI did not report a model; never infer it.
  run_id text NOT NULL,
  chunk_id text NOT NULL,
  content_sha256 text NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
  sent_content_sha256 text NOT NULL CHECK (sent_content_sha256 ~ '^[0-9a-f]{64}$'),
  result_sha256 text NOT NULL CHECK (result_sha256 ~ '^[0-9a-f]{64}$'),
  near_content_fingerprint jsonb NOT NULL
    CHECK (jsonb_typeof(near_content_fingerprint) = 'object'),
  representative_article_id uuid REFERENCES public.library_articles(id) ON DELETE RESTRICT,
  judged_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT source_ledger_identity UNIQUE (article_id,rubric_version,content_sha256),
  CONSTRAINT source_ledger_exclusion CHECK
    ((decision = 'exclude' AND exclude_reason IS NOT NULL)
      OR (decision <> 'exclude' AND exclude_reason IS NULL))
);

CREATE TABLE public.source_ledger_span (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.source_ledger(id) ON DELETE RESTRICT,
  span_index integer NOT NULL CHECK (span_index >= 0),
  para_from integer NOT NULL CHECK (para_from > 0),
  para_to integer NOT NULL CHECK (para_to >= para_from),
  passage boolean NOT NULL,
  sentence_from text NOT NULL CHECK (sentence_from ~ '^p[1-9][0-9]*\.s[1-9][0-9]*$'),
  sentence_to text NOT NULL CHECK (sentence_to ~ '^p[1-9][0-9]*\.s[1-9][0-9]*$'),
  sentence_ids text[] NOT NULL CHECK (cardinality(sentence_ids) > 0),
  genre text NOT NULL CHECK (genre IN
    ('expository','argumentative','narrative','letter_notice','news_report','research_report','biography','other')),
  domain text NOT NULL CHECK (domain IN
    ('arts_culture','philosophy_ethics','history_anthropology','society_economy',
     'psychology_cognition','science_nature','education_language','technology_media','daily_life','other')),
  topic_ko text NOT NULL,
  keywords_en text[] NOT NULL CHECK (cardinality(keywords_en) BETWEEN 3 AND 6),
  structure text NOT NULL CHECK (structure IN
    ('claim_support','myth_correction','phenomenon_cause','problem_solution','compare_contrast',
     'process_sequence','experiment_finding','story_arc','description','other')),
  level text NOT NULL CHECK (level IN ('below','M1','M2','H1','H2','H3','above')),
  level_parts jsonb NOT NULL CHECK (jsonb_typeof(level_parts) = 'object'),
  item_types jsonb NOT NULL CHECK (jsonb_typeof(item_types) = 'object'),
  textbook_use text[] NOT NULL CHECK (cardinality(textbook_use) > 0),
  self_contained text NOT NULL CHECK (self_contained IN ('yes','needs_trim','no')),
  edit_need text NOT NULL CHECK (edit_need IN ('none','light','adapt')),
  flags text[] NOT NULL DEFAULT '{}',
  factual_check jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(factual_check) = 'array'),
  quality integer NOT NULL CHECK (quality BETWEEN 1 AND 5),
  confidence text NOT NULL CHECK (confidence IN ('high','medium','low')),
  memo_ko text NOT NULL,
  thesis_en text,
  thesis_ko text,
  adapt_notes_ko text,
  deep jsonb CHECK (deep IS NULL OR jsonb_typeof(deep) = 'object'),
  word_count integer NOT NULL CHECK (word_count > 0),
  sentence_count integer NOT NULL CHECK (sentence_count > 0),
  mean_sentence_words double precision NOT NULL CHECK (mean_sentence_words > 0),
  mean_v double precision,
  p75_v integer,
  v6_plus_share double precision CHECK (v6_plus_share BETWEEN 0 AND 1),
  benchmark_position jsonb NOT NULL CHECK (jsonb_typeof(benchmark_position) = 'object'),
  span_content_sha256 text NOT NULL CHECK (span_content_sha256 ~ '^[0-9a-f]{64}$'),
  minhash bigint[] NOT NULL CHECK (cardinality(minhash) = 128),
  computed jsonb NOT NULL CHECK (jsonb_typeof(computed) = 'object'),
  CONSTRAINT source_ledger_span_order UNIQUE (ledger_id,span_index),
  CONSTRAINT source_ledger_passage_min CHECK (NOT passage OR (word_count >= 80 AND sentence_count >= 4)),
  CONSTRAINT source_ledger_sentence_material CHECK (passage OR textbook_use <@ ARRAY['syntax','vocab']::text[]),
  CONSTRAINT source_ledger_adapt_material CHECK
    (edit_need <> 'adapt' OR (deep IS NULL AND thesis_en IS NOT NULL
      AND thesis_ko IS NOT NULL AND adapt_notes_ko IS NOT NULL AND length(btrim(thesis_en)) > 0
      AND length(btrim(thesis_ko)) > 0 AND length(btrim(adapt_notes_ko)) > 0))
);

CREATE INDEX source_ledger_content_hash_idx ON public.source_ledger(content_sha256);
CREATE INDEX source_ledger_fingerprint_idx ON public.source_ledger USING gin(near_content_fingerprint jsonb_path_ops);
CREATE INDEX source_ledger_source_lookup_idx ON public.source_ledger(article_id,rubric_version);
CREATE INDEX source_ledger_span_catalog_idx ON public.source_ledger_span(level,genre,domain);
CREATE INDEX source_ledger_span_item_types_idx ON public.source_ledger_span USING gin(item_types jsonb_path_ops);
CREATE INDEX source_ledger_span_fingerprint_idx ON public.source_ledger_span USING gin(minhash);

ALTER TABLE public.source_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.source_ledger_span ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.source_ledger,public.source_ledger_span FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.source_ledger,public.source_ledger_span FROM service_role;
GRANT SELECT,INSERT ON public.source_ledger,public.source_ledger_span TO service_role;
-- No RLS policies: ordinary authenticated/anonymous access remains denied.
-- service_role uses its existing BYPASSRLS privilege; no role attributes changed.
COMMIT;

-- ROLLBACK DRAFT ONLY. Never execute together with the above creation block.
-- After ingestion this deletes new ledger data and needs separate deletion approval.
-- BEGIN;
-- DROP TABLE public.source_ledger_span;
-- DROP TABLE public.source_ledger;
-- COMMIT;
