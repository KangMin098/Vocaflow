-- scripts/play/open-books/reviews/r23/rights-sql/20261225160000_play_band_ga_rights_credit_fix.sql   (계획 — 적용 안 함 · 사용자 승인 전 apply 금지)
-- 23차-4 고침안(reviews/r23/band-ga-rights-fix.md §1·§2)의 DB 반영. 두 책의 curation_metadata 두 키만 jsonb_set 으로 바꾼다(통째 덮기 없음).
--   1) Dog's Day 0a567106-…: publication_attribution.credit · illustrators=["Sunando C"] · attribution.text
--      근거: GDL EPUB 15530 OEBPS/3.xhtml 「Author: Sunando C Illustrator: Sunando C」
--   2) I Like 49b7e962-…: publication_attribution.credit(원천 자리표시 원 출판 주소 구절 뺌) · sources 에서 (original) 항목 뺌 · attribution.text
--      근거: Let's Read API originalUrl = 「https://africanstorybook.org/#」(사이트 첫 화면 자리표시)
-- 앞 검사: 지금 credit 이 계획 때 읽은 값과 다르면 멈춘다. 복구: _rollback_20261225160000_play_band_ga_rights_credit_fix.sql(삭제 없음 · 옛 값 되쓰기)
DO $$
DECLARE n int;
BEGIN
  IF (SELECT curation_metadata->'publication_attribution'->>'credit' FROM public.library_books WHERE id = '0a567106-bcbe-483a-b62e-4a923ff87783')
     IS DISTINCT FROM '“Dog''s Day”. Publisher: Pratham Books. Other Credits:. Via Global Digital Library (https://content.digitallibrary.io/en/book/dogs-day/) — CC-BY-4.0'
  THEN RAISE EXCEPTION 'Dog''s Day credit changed since plan'; END IF;
  IF (SELECT curation_metadata->'publication_attribution'->'authors' FROM public.library_books WHERE id = '0a567106-bcbe-483a-b62e-4a923ff87783')
     IS DISTINCT FROM '["Sunando C"]'::jsonb
  THEN RAISE EXCEPTION 'Dog''s Day authors changed since plan'; END IF;
  IF (SELECT curation_metadata->'publication_attribution'->>'credit' FROM public.library_books WHERE id = '49b7e962-a0f7-466b-acd3-e7b909994969')
     IS DISTINCT FROM 'I Like (English), written by Ursula Nafula, illustrated by Wiehan de Jager, published by African Storybook Initiative, under a CC BY 4.0 license, via Let''s Read (The Asia Foundation), https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224, originally published at https://africanstorybook.org/#.'
  THEN RAISE EXCEPTION 'I Like credit changed since plan'; END IF;

  UPDATE public.library_books
     SET curation_metadata = jsonb_set(jsonb_set(jsonb_set(curation_metadata,
           '{publication_attribution,credit}', to_jsonb('“Dog''s Day”. Author: Sunando C · Illustrator: Sunando C. Publisher: Pratham Books. Via Global Digital Library (https://content.digitallibrary.io/en/book/dogs-day/) — CC-BY-4.0'::text)),
           '{publication_attribution,illustrators}', '["Sunando C"]'::jsonb),
           '{attribution,text}', to_jsonb('“Dog''s Day”. Author: Sunando C · Illustrator: Sunando C. Publisher: Pratham Books. Via Global Digital Library (https://content.digitallibrary.io/en/book/dogs-day/) — CC-BY-4.0'::text))
   WHERE id = '0a567106-bcbe-483a-b62e-4a923ff87783';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 1 THEN RAISE EXCEPTION 'Dog''s Day update count %', n; END IF;

  UPDATE public.library_books
     SET curation_metadata = jsonb_set(jsonb_set(jsonb_set(curation_metadata,
           '{publication_attribution,credit}', to_jsonb('I Like (English), written by Ursula Nafula, illustrated by Wiehan de Jager, published by African Storybook Initiative, under a CC BY 4.0 license, via Let''s Read (The Asia Foundation), https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224'::text)),
           '{publication_attribution,sources}', (SELECT coalesce(jsonb_agg(s), '[]'::jsonb) FROM jsonb_array_elements(curation_metadata->'publication_attribution'->'sources') s WHERE s->>'url' <> 'https://africanstorybook.org/#')),
           '{attribution,text}', to_jsonb('I Like (English), written by Ursula Nafula, illustrated by Wiehan de Jager, published by African Storybook Initiative, under a CC BY 4.0 license, via Let''s Read (The Asia Foundation), https://www.letsreadasia.org/book/aad7b0a1-bb09-45fc-a378-d509969c33f8?bookLang=4846240843956224'::text))
   WHERE id = '49b7e962-a0f7-466b-acd3-e7b909994969';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 1 THEN RAISE EXCEPTION 'I Like update count %', n; END IF;
END $$;
