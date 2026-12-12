-- supabase/migrations/20261205260000_lcp_modern_sources_2.sql
--
-- LCP 소싱 ⑫ 현대 도서 소스 2차 — source CHECK 허용 목록 확장만(사용자 승인 2026-12-05 20:19).
--   데이터 변경·삭제 없음. 기존 값은 그대로 두고 새 값만 더한다.
-- 복구(rollback) — 새 소스 행이 0 일 때만: 각 CHECK 를 아래 목록에서 새 값만 뺀 이전 정의로 되돌린다
--   (이전 정의: 20261205150000 · 20261205120000).

ALTER TABLE public.library_seed_catalog DROP CONSTRAINT library_seed_catalog_source_check;
ALTER TABLE public.library_seed_catalog ADD CONSTRAINT library_seed_catalog_source_check CHECK (source = ANY (ARRAY[
  'gutenberg','standard_ebooks','wikibooks','librivox','openstax','simple_wikipedia','storyweaver','pressbooks',
  'gdl','book_dash','bloom','faded_page','scp_wiki','wikinews','global_voices','owid','open_textbook_library',
  'nasa','voa_learning','room_to_read',
  'hathitrust','gutenberg_au','roy_glashan','backrooms_wiki','wanderers_library','pepper_carrot',
  'digital_comic_museum','lets_read','african_storybook','frym','futurity','scidev','info360',
  'open_newswire','oecd','eff','zen_habits'
]::text[]));

ALTER TABLE public.library_books DROP CONSTRAINT library_books_source_check;
ALTER TABLE public.library_books ADD CONSTRAINT library_books_source_check CHECK (source = ANY (ARRAY[
  'gutenberg','standard_ebooks','wikisource','wikibooks','simple_wikipedia','openstax','open_library','hathitrust',
  'voa_learning','librivox','storyweaver','pressbooks','manual','gdl','book_dash','bloom','faded_page','scp_wiki',
  'wikinews','global_voices','owid','open_textbook_library','nasa','room_to_read',
  'gutenberg_au','roy_glashan','backrooms_wiki','wanderers_library','pepper_carrot','digital_comic_museum',
  'lets_read','african_storybook'
]::text[]));

ALTER TABLE public.library_articles DROP CONSTRAINT library_articles_source_check;
ALTER TABLE public.library_articles ADD CONSTRAINT library_articles_source_check CHECK (source = ANY (ARRAY[
  'voa','nasa','nih','manual','cdc','medlineplus','wikinews','the_conversation','simple_wikipedia','owid',
  'factbook','elife','wikipedia','plos','wikivoyage','usgs','noaa','futurity','storyweaver','space_place',
  'original','ocean_facts','frym','frontiers','worldbank','nist','europe_pmc','african_storybook','olh',
  'econstor','scielo','openalex','openstax','global_voices','global_storybooks','gdl','eia_kids',
  'nih_news_in_health','scp_wiki','open_textbook_library',
  'backrooms_wiki','wanderers_library','scidev','info360','open_newswire','oecd','eff','zen_habits','pressbooks'
]::text[]));
