-- supabase/migrations/20261205150000_lcp_article_sources_attribution.sql
--
-- LCP 소싱 P3 — 기사형 콘텐츠를 library_articles 로 적재(docs/proposals/lcp-sourcing-p3-articles.md).
--   ① source CHECK 에 scp_wiki · open_textbook_library 추가(기존 38개 값은 그대로).
--   ② 출처 표시 의무 키를 담을 nullable 열 attribution jsonb 추가.
--      키: source_url · authors(text[]) · license_name · license_url · modified(bool)
--          · share_alike(bool) · derived_license(text|null)
--   데이터 변경·삭제 없음. 기존 행의 attribution 은 NULL 로 남는다(리더는 NULL 이면 블록을 그리지 않는다).
--
-- 복구(rollback) — 새 소스 행이 0 일 때만:
--   ALTER TABLE public.library_articles DROP COLUMN IF EXISTS attribution;
--   ALTER TABLE public.library_articles DROP CONSTRAINT library_articles_source_check;
--   ALTER TABLE public.library_articles ADD CONSTRAINT library_articles_source_check CHECK (source = ANY (ARRAY[
--     'voa','nasa','nih','manual','cdc','medlineplus','wikinews','the_conversation','simple_wikipedia','owid',
--     'factbook','elife','wikipedia','plos','wikivoyage','usgs','noaa','futurity','storyweaver','space_place',
--     'original','ocean_facts','frym','frontiers','worldbank','nist','europe_pmc','african_storybook','olh',
--     'econstor','scielo','openalex','openstax','global_voices','global_storybooks','gdl','eia_kids',
--     'nih_news_in_health']::text[]));

ALTER TABLE public.library_articles DROP CONSTRAINT library_articles_source_check;
ALTER TABLE public.library_articles ADD CONSTRAINT library_articles_source_check CHECK (source = ANY (ARRAY[
  'voa','nasa','nih','manual','cdc','medlineplus','wikinews','the_conversation','simple_wikipedia','owid',
  'factbook','elife','wikipedia','plos','wikivoyage','usgs','noaa','futurity','storyweaver','space_place',
  'original','ocean_facts','frym','frontiers','worldbank','nist','europe_pmc','african_storybook','olh',
  'econstor','scielo','openalex','openstax','global_voices','global_storybooks','gdl','eia_kids',
  'nih_news_in_health',
  'scp_wiki','open_textbook_library'
]::text[]));

ALTER TABLE public.library_articles ADD COLUMN IF NOT EXISTS attribution jsonb;

COMMENT ON COLUMN public.library_articles.attribution IS
  '출처 표시(LCP 소싱 기사형): source_url, authors[], license_name, license_url, modified, share_alike, derived_license. NULL = 기존 ACP 행(표시 블록 없음).';
