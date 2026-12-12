-- supabase/migrations/20261206130000_lcp_wikisource_catalog_source.sql
-- LCP ⑭: enable Wikisource list metadata in the seed catalog. No existing data changes.
-- Source CHECK extension is authorized in docs/proposals/lcp-sourcing-request.inbox.md §⑭.

ALTER TABLE public.library_seed_catalog DROP CONSTRAINT library_seed_catalog_source_check;
ALTER TABLE public.library_seed_catalog ADD CONSTRAINT library_seed_catalog_source_check CHECK (source = ANY (ARRAY[
  'gutenberg','standard_ebooks','wikisource','wikibooks','librivox','openstax','simple_wikipedia','storyweaver','pressbooks',
  'gdl','book_dash','bloom','faded_page','scp_wiki','wikinews','global_voices','owid','open_textbook_library','nasa',
  'voa_learning','room_to_read','hathitrust','gutenberg_au','roy_glashan','backrooms_wiki','wanderers_library','pepper_carrot',
  'digital_comic_museum','lets_read','african_storybook','frym','futurity','scidev','info360','open_newswire','oecd','eff','zen_habits'
]::text[]));
