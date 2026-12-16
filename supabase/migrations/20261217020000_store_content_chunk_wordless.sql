-- supabase/migrations/20261217020000_store_content_chunk_wordless.sql
-- 글 없는 그림책(stage 0) — 장 본문이 그림 쪽 자리 문단(' ')뿐인 책을 저장할 수 있게 하는 2인자 오버로드.
-- 기존 1인자 store_content_chunk(text) 는 그대로(공백뿐인 내용 거부 유지). p_allow_blank=true 일 때만
-- 공백뿐인 내용을 받되, NULL·길이 0 은 계속 거부한다. 해시·저장 규칙은 1인자와 같다.
CREATE OR REPLACE FUNCTION public.store_content_chunk(p_content text, p_allow_blank boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_hash TEXT;
BEGIN
  IF p_content IS NULL OR length(p_content) = 0 THEN
    RAISE EXCEPTION 'store_content_chunk: empty content';
  END IF;
  IF NOT coalesce(p_allow_blank, false) AND length(btrim(p_content)) = 0 THEN
    RAISE EXCEPTION 'store_content_chunk: empty content';
  END IF;
  v_hash := encode(digest(p_content, 'sha256'), 'hex');
  INSERT INTO content_chunks (hash, content, byte_size, ref_count)
  VALUES (v_hash, p_content, octet_length(p_content), 0)
  ON CONFLICT (hash) DO NOTHING;
  RETURN v_hash;
END $function$;

REVOKE ALL ON FUNCTION public.store_content_chunk(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.store_content_chunk(text, boolean) TO service_role;
