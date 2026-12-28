-- scripts/play/open-books/reviews/r23/rights-sql/_rollback_20261225160000_play_band_ga_rights_credit_fix.sql
-- 20261225160000 되돌리기 — 두 책의 바꾼 키만 계획 때 읽은 옛 값으로 되쓴다(행 삭제 없음).
DO $$
DECLARE n int;
BEGIN
  UPDATE public.library_books
     SET curation_metadata = jsonb_set(jsonb_set(jsonb_set(curation_metadata,
           '{publication_attribution,credit}', to_jsonb('“Dog''s Day”. Publisher: Pratham Books. Other Credits:. Via Global Digital Library (https://content.digitallibrary.io/en/book/dogs-day/) — CC-BY-4.0'::text)),
           '{publication_attribution,illustrators}', '[]'::jsonb),
           '{attribution,text}', to_jsonb('“Dog''s Day”. Publisher: Pratham Books. Other Credits:. Via Global Digital Library (https://content.digitallibrary.io/en/book/dogs-day/) — CC-BY-4.0'::text))
   WHERE id = '0a567106-bcbe-483a-b62e-4a923ff87783';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 1 THEN RAISE EXCEPTION 'Dog''s Day rollback count %', n; END IF;

  UPDATE public.library_books
     SET curation_metadata = jsonb_set(jsonb_set(jsonb_set(curation_metadata,
           '{publication_attribution,credit}', to_jsonb('I Like (English), written by Ursula Nafula, illustrated by Wiehan de Jager, published by African Storybook Initiative, under a CC BY 4.0 license, via Let''s Read (The Asia Foundation), https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224, originally published at https://africanstorybook.org/#.'::text)),
           '{publication_attribution,sources}', '[{"url":"https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224","title":"I Like"},{"url":"https://africanstorybook.org/#","title":"I Like (original)"}]'::jsonb),
           '{attribution,text}', to_jsonb('I Like (English), written by Ursula Nafula, illustrated by Wiehan de Jager, published by African Storybook Initiative, under a CC BY 4.0 license, via Let''s Read (The Asia Foundation), https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224, originally published at https://africanstorybook.org/#.'::text))
   WHERE id = '49b7e962-a0f7-466b-acd3-e7b909994969';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 1 THEN RAISE EXCEPTION 'I Like rollback count %', n; END IF;
END $$;
