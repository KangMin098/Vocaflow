-- supabase/migrations/20261209090000_play_book_editions.sql
-- StoryWeaver × Play 설계 §4.4 — 판(edition)·책 꾸러미(bundle) 저장.
--   1) play_book_editions : 원문 책(library_books)에 묶는 Play 판·그림 산책. 검수 대기(in_review)로만 들어온다.
--   2) play_book_bundles  : 책(또는 판)에 붙는 일곱 요소(여는 장면·이야기·낱말·이해 질문·해 보기·우리 집에서·대화 카드).
--   3) Play 책 식별자: kids_book_reads.book_id · play_book_favorites.book_id 는 이미 text(1~100자)라
--      도서관 책 uuid(36자)를 그대로 담는다 — 구조 변경 없음.
-- 쓰기는 service_role RPC 만(작업자 확인 포함). 학습자는 읽지 않는다(발행된 꾸러미 manifest 로만 받는다).
-- 계산값(아는 낱말 비율·추천)은 저장하지 않는다. 개작은 CC BY 책과 age_band='kids' 책만.

CREATE TABLE public.play_book_editions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 book_id uuid NOT NULL REFERENCES public.library_books(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN('play_edition','picture_walk')),
 revision integer NOT NULL CHECK(revision>0),
 status text NOT NULL DEFAULT 'in_review' CHECK(status IN('in_review','approved','rejected','retired')),
 target_unit text NOT NULL CHECK(char_length(target_unit) BETWEEN 1 AND 100),
 artifact jsonb NOT NULL CHECK(jsonb_typeof(artifact)='object'),
 artifact_sha256 text NOT NULL CHECK(artifact_sha256 ~ '^[a-f0-9]{64}$'),
 source_license text NOT NULL,
 created_by uuid NOT NULL REFERENCES auth.users(id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 reviewed_by uuid REFERENCES auth.users(id),
 reviewed_at timestamptz,
 review_note text CHECK(review_note IS NULL OR char_length(review_note) BETWEEN 1 AND 2000),
 UNIQUE(book_id, kind, revision)
);
CREATE INDEX play_book_editions_status ON public.play_book_editions(status, created_at DESC);

CREATE TABLE public.play_book_bundles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 book_id uuid NOT NULL REFERENCES public.library_books(id) ON DELETE RESTRICT,
 edition_id uuid REFERENCES public.play_book_editions(id) ON DELETE RESTRICT,
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN('draft','in_review','approved','rejected','retired')),
 elements jsonb NOT NULL CHECK(jsonb_typeof(elements)='object'),
 elements_sha256 text NOT NULL CHECK(elements_sha256 ~ '^[a-f0-9]{64}$'),
 created_by uuid NOT NULL REFERENCES auth.users(id),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 reviewed_by uuid REFERENCES auth.users(id),
 reviewed_at timestamptz,
 review_note text CHECK(review_note IS NULL OR char_length(review_note) BETWEEN 1 AND 2000),
 UNIQUE NULLS NOT DISTINCT (book_id, edition_id)
);

ALTER TABLE public.play_book_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.play_book_bundles ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_book_editions_admin_read ON public.play_book_editions FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.user_profiles WHERE user_id=(SELECT auth.uid()) AND role IN('admin','curator') AND status='active'));
CREATE POLICY play_book_bundles_admin_read ON public.play_book_bundles FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.user_profiles WHERE user_id=(SELECT auth.uid()) AND role IN('admin','curator') AND status='active'));
REVOKE ALL ON public.play_book_editions FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.play_book_bundles FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.play_book_editions TO authenticated;
GRANT SELECT ON public.play_book_bundles TO authenticated;

-- 개작 가능한 원문인지: 아이용(kids)·CC BY(SA·ND·NC 제외)
CREATE FUNCTION public.play_book_adaptable(p_book uuid) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE b record; BEGIN
 SELECT age_band, license INTO b FROM public.library_books WHERE id=p_book;
 IF NOT FOUND THEN RAISE EXCEPTION 'Book not found'; END IF;
 IF b.age_band IS DISTINCT FROM 'kids' THEN RAISE EXCEPTION 'Book is not reviewed for kids'; END IF;
 IF b.license IS NULL OR b.license !~ '^CC BY [0-9.]+$' THEN RAISE EXCEPTION 'License does not allow Play adaptation: %', coalesce(b.license,'unknown'); END IF;
 RETURN b.license;
END $$;
REVOKE ALL ON FUNCTION public.play_book_adaptable(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.play_book_adaptable(uuid) TO service_role;

CREATE FUNCTION public.play_book_edition_submit(p_actor uuid,p_book uuid,p_kind text,p_unit text,p_artifact jsonb,p_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE lic text; next_rev integer; saved public.play_book_editions%ROWTYPE; BEGIN
 PERFORM public.play_factory_actor(p_actor);
 IF jsonb_typeof(p_artifact) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid edition input'; END IF;
 lic := public.play_book_adaptable(p_book);
 PERFORM 1 FROM public.library_books WHERE id=p_book FOR UPDATE;
 -- 같은 내용 재제출은 기존 행을 돌려준다(재실행 안전)
 SELECT * INTO saved FROM public.play_book_editions WHERE book_id=p_book AND kind=p_kind AND artifact_sha256=p_hash ORDER BY revision DESC LIMIT 1;
 IF FOUND THEN RETURN to_jsonb(saved); END IF;
 SELECT coalesce(max(revision),0)+1 INTO next_rev FROM public.play_book_editions WHERE book_id=p_book AND kind=p_kind;
 INSERT INTO public.play_book_editions(book_id,kind,revision,target_unit,artifact,artifact_sha256,source_license,created_by)
  VALUES(p_book,p_kind,next_rev,p_unit,p_artifact,p_hash,lic,p_actor) RETURNING * INTO saved;
 RETURN to_jsonb(saved);
END $$;

CREATE FUNCTION public.play_book_edition_review(p_actor uuid,p_id uuid,p_decision text,p_note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE saved public.play_book_editions%ROWTYPE; BEGIN
 PERFORM public.play_factory_actor(p_actor);
 IF p_decision NOT IN('approved','rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 IF p_note IS NULL OR char_length(p_note) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Review note required'; END IF;
 UPDATE public.play_book_editions SET status=p_decision,reviewed_by=p_actor,reviewed_at=clock_timestamp(),review_note=p_note
  WHERE id=p_id AND status='in_review' AND created_by<>p_actor RETURNING * INTO saved;
 IF NOT FOUND THEN RAISE EXCEPTION 'Edition is not awaiting review by another reviewer'; END IF;
 RETURN to_jsonb(saved);
END $$;

CREATE FUNCTION public.play_book_bundle_save(p_actor uuid,p_book uuid,p_edition uuid,p_expected_revision integer,p_elements jsonb,p_hash text,p_submit boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE saved public.play_book_bundles%ROWTYPE; BEGIN
 PERFORM public.play_factory_actor(p_actor);
 IF jsonb_typeof(p_elements) IS DISTINCT FROM 'object' OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid bundle input'; END IF;
 IF p_edition IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.play_book_editions WHERE id=p_edition AND book_id=p_book AND status='approved') THEN RAISE EXCEPTION 'Edition must be approved for this book'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.library_books WHERE id=p_book AND age_band='kids') THEN RAISE EXCEPTION 'Book is not reviewed for kids'; END IF;
 IF p_expected_revision=0 THEN
  INSERT INTO public.play_book_bundles(book_id,edition_id,elements,elements_sha256,status,created_by)
   VALUES(p_book,p_edition,p_elements,p_hash,CASE WHEN p_submit THEN 'in_review' ELSE 'draft' END,p_actor) RETURNING * INTO saved;
 ELSE
  UPDATE public.play_book_bundles SET elements=p_elements,elements_sha256=p_hash,revision=revision+1,status=CASE WHEN p_submit THEN 'in_review' ELSE 'draft' END,
   reviewed_by=NULL,reviewed_at=NULL,review_note=NULL,updated_at=clock_timestamp()
   WHERE book_id=p_book AND edition_id IS NOT DISTINCT FROM p_edition AND revision=p_expected_revision AND status<>'retired' RETURNING * INTO saved;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bundle revision conflict'; END IF;
 END IF;
 RETURN to_jsonb(saved);
END $$;

CREATE FUNCTION public.play_book_bundle_review(p_actor uuid,p_id uuid,p_revision integer,p_decision text,p_note text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE saved public.play_book_bundles%ROWTYPE; BEGIN
 PERFORM public.play_factory_actor(p_actor);
 IF p_decision NOT IN('approved','rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 IF p_note IS NULL OR char_length(p_note) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Review note required'; END IF;
 UPDATE public.play_book_bundles SET status=p_decision,reviewed_by=p_actor,reviewed_at=clock_timestamp(),review_note=p_note
  WHERE id=p_id AND revision=p_revision AND status='in_review' AND created_by<>p_actor RETURNING * INTO saved;
 IF NOT FOUND THEN RAISE EXCEPTION 'Bundle is not awaiting review by another reviewer'; END IF;
 RETURN to_jsonb(saved);
END $$;

REVOKE ALL ON FUNCTION public.play_book_edition_submit(uuid,uuid,text,text,jsonb,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.play_book_edition_review(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.play_book_bundle_save(uuid,uuid,uuid,integer,jsonb,text,boolean) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.play_book_bundle_review(uuid,uuid,integer,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.play_book_edition_submit(uuid,uuid,text,text,jsonb,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.play_book_edition_review(uuid,uuid,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.play_book_bundle_save(uuid,uuid,uuid,integer,jsonb,text,boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.play_book_bundle_review(uuid,uuid,integer,text,text) TO service_role;
