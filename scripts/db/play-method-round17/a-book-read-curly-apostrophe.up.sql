-- scripts/db/play-method-round17/a-book-read-curly-apostrophe.up.sql
-- 17차(승인 대기): play_record_book_read 의 낱말 수 대체 경로(꾸러미 word_count 없음)가 둥근 아포스트로피(’ U+2019 · ‘ U+2018 · ʼ U+02BC)에서
-- 낱말을 둘로 쪼개던 것(don’t → don + t)을 고친다. 쪽 글을 세기 전에 세 글자를 곧은 ' 로 바꾼다(translate).
-- 함수 본문 한 줄만 바꾼다(CREATE OR REPLACE — 서명·소유자·권한·SECURITY DEFINER·search_path 그대로). 표·색인·정책·기존 행 변경 없음.
-- 기준 본문: DB 현재 prosrc md5 e810c6ab7e082a9f7feda57bfa605967 (= round16 up). 되돌리기: a-book-read-curly-apostrophe.down.sql.
BEGIN;

CREATE OR REPLACE FUNCTION public.play_record_book_read(
  p_guardian uuid,
  p_child uuid,
  p_book_id text,
  p_way text,
  p_source text,
  p_responses jsonb DEFAULT '[]'::jsonb,
  p_page_seconds jsonb DEFAULT NULL,
  p_coverage numeric DEFAULT NULL
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  elements jsonb;
  level integer;
  base_way text;
  way text;
  stored_mode text;
  pages integer;
  words integer;
  listened integer;
  quick integer;
  question_limit integer;
  responses jsonb;
  qs jsonb;
  layer boolean;
  stamp timestamptz := clock_timestamp();
  read_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Server writer required'; END IF;
  IF p_guardian IS NULL OR p_child IS NULL OR p_book_id IS NULL OR p_book_id !~ '^[a-zA-Z0-9:_-]{1,120}$'
     OR p_way IS NULL OR p_way NOT IN ('alone', 'together', 'aloud', 'listen')
     OR p_source IS NULL OR p_source NOT IN ('today', 'more', 'shelf', 'listen-only')
     OR (p_way = 'listen') <> (p_source = 'listen-only')
     OR (p_coverage IS NOT NULL AND (p_coverage < 0 OR p_coverage > 1)) THEN RAISE EXCEPTION 'Invalid book read'; END IF;
  IF p_responses IS NULL OR jsonb_typeof(p_responses) <> 'array' OR jsonb_array_length(p_responses) > 10 THEN RAISE EXCEPTION 'Invalid responses'; END IF;
  IF p_page_seconds IS NOT NULL AND (jsonb_typeof(p_page_seconds) <> 'array' OR jsonb_array_length(p_page_seconds) > 500) THEN RAISE EXCEPTION 'Invalid page seconds'; END IF;
  -- 아이 행 잠금: 같은 아이의 듣기만 중복 확인과 쓰기를 한 줄로 세운다.
  PERFORM 1 FROM public.kids_child_profiles WHERE id = p_child AND guardian_id = p_guardian FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Child ownership required'; END IF;

  -- 승인 꾸러미, 또는 개발에 연 꾸러미(앱 서가 today-book-server 와 같은 규칙: 판 없는 draft·in_review 의 elements.release = 'dev').
  -- 운영 꾸러미(release 표시 없음)의 draft 는 받지 않는다. 승인 꾸러미가 있으면 그것을 먼저, 그 안에서 최신 판.
  SELECT b.elements INTO elements FROM public.play_book_bundles b
   WHERE b.book_id::text = p_book_id
     AND (b.status = 'approved' OR (b.edition_id IS NULL AND b.elements->>'release' = 'dev'))
   ORDER BY (b.status = 'approved') DESC, b.revision DESC, b.updated_at DESC LIMIT 1;
  IF elements IS NULL THEN RAISE EXCEPTION 'Approved or dev-open book required'; END IF;
  IF jsonb_typeof(elements->'level') <> 'number' OR (elements->>'level') !~ '^[1-6]$' THEN RAISE EXCEPTION 'Book level required'; END IF;
  level := (elements->>'level')::integer;
  IF jsonb_typeof(elements->'page_words') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Book pages required'; END IF;
  pages := jsonb_array_length(elements->'page_words');
  IF pages NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Book pages required'; END IF;

  -- 낱말 수: 꾸러미 word_count(1..100000 정수)가 있으면 그것, 없으면 쪽 글의 영어 낱말(앱 bookWordCount 와 같은 규칙).
  IF jsonb_typeof(elements->'word_count') = 'number' AND (elements->>'word_count') ~ '^[0-9]{1,6}$' AND (elements->>'word_count')::integer BETWEEN 1 AND 100000 THEN
    words := (elements->>'word_count')::integer;
  ELSE
    SELECT least(100000, count(*))::integer INTO words
      FROM jsonb_array_elements(elements->'page_words') p
      -- 17차: 둥근 따옴표(’ ‘ ʼ)를 곧은 ' 로 바꾼 뒤 센다(don’t = 한 낱말, 앱 bookTokens 와 같은 규칙).
      CROSS JOIN LATERAL regexp_matches(translate(coalesce(p->>'text', ''), E'\u2019\u2018\u02BC', ''''''''), '[A-Za-z]+(?:''[A-Za-z]+)?', 'g') m;
  END IF;

  -- 낭독 길이: narration_v2 문장마다 이야기(없으면 또렷한) 클립 초의 합. 클립 없는 문장이나 문장 없는 쪽이 있으면 재지 않음(NULL).
  IF jsonb_typeof(elements->'narration_v2'->'sentences') = 'array'
     AND jsonb_array_length(elements->'narration_v2'->'sentences') > 0
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(elements->'narration_v2'->'sentences') s
                      WHERE CASE WHEN jsonb_typeof(coalesce(s->'story'->'seconds', s->'clear'->'seconds')) = 'number'
                                 THEN coalesce(s->'story'->>'seconds', s->'clear'->>'seconds')::numeric < 0 ELSE true END)
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(elements->'page_words') p
                      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(elements->'narration_v2'->'sentences') s WHERE s->'page' = p->'page')) THEN
    SELECT least(7200, greatest(0, round(sum(coalesce(s->'story'->>'seconds', s->'clear'->>'seconds')::numeric))))::integer INTO listened
      FROM jsonb_array_elements(elements->'narration_v2'->'sentences') s;
  ELSE
    listened := NULL;
  END IF;

  IF p_way = 'listen' THEN
    -- 듣기만: 이미 읽은 책만, 같은 책·같은 한국 날짜는 한 번. 들을 길이를 모르면 기록하지 않는다.
    IF NOT EXISTS (SELECT 1 FROM public.play_book_reads WHERE child_id = p_child AND book_id = p_book_id AND way IS DISTINCT FROM 'listen') THEN RAISE EXCEPTION 'Read before listen required'; END IF;
    IF jsonb_array_length(p_responses) > 0 OR p_page_seconds IS NOT NULL THEN RAISE EXCEPTION 'Listen-only takes no responses'; END IF;
    IF listened IS NULL THEN RETURN NULL; END IF;
    IF EXISTS (SELECT 1 FROM public.play_book_reads WHERE child_id = p_child AND book_id = p_book_id AND way = 'listen'
                AND (read_at AT TIME ZONE 'Asia/Seoul')::date = (stamp AT TIME ZONE 'Asia/Seoul')::date) THEN RETURN NULL; END IF;
    INSERT INTO public.play_book_reads(child_id, guardian_id, book_id, mode, question_first_responses, coverage, read_at, way, source, word_count, listened_seconds)
    VALUES (p_child, p_guardian, p_book_id, 'aloud', '[]'::jsonb, NULL, stamp, 'listen', 'listen-only', words, listened)
    RETURNING id INTO read_id;
    RETURN read_id;
  END IF;

  -- 방식은 섬 기본보다 어렵게 기록하지 않는다(앱 clampWay). mode 칸은 storedBookMode 규칙.
  base_way := CASE WHEN level <= 2 THEN 'aloud' WHEN level <= 4 THEN 'together' ELSE 'alone' END;
  way := CASE WHEN array_position(ARRAY['aloud', 'together', 'alone'], p_way) <= array_position(ARRAY['aloud', 'together', 'alone'], base_way) THEN p_way ELSE base_way END;
  stored_mode := CASE WHEN way = 'alone' AND base_way = 'alone' THEN 'alone' ELSE 'aloud' END;

  -- 질문 수: 오늘의 책 = 섬 1~2 하나·섬 3~6 셋, 한 권 더 = 하나까지, 내 책장 = 없음. 정답은 꾸러미 motto_questions(없으면 read_aloud.questions)로 DB 가 판정.
  question_limit := CASE p_source WHEN 'shelf' THEN 0 WHEN 'more' THEN least(1, CASE WHEN level <= 2 THEN 1 ELSE 3 END) ELSE CASE WHEN level <= 2 THEN 1 ELSE 3 END END;
  IF jsonb_array_length(p_responses) > question_limit THEN RAISE EXCEPTION 'Too many responses'; END IF;
  -- 16차: 판정 질문 = motto_questions(배열이면 지금처럼), 없으면 읽어 주기 층 read_aloud.questions(version 1 · 개발 발행 책).
  -- 층 질문 응답: index = read_aloud.questions 안 위치, choice = 고른 삽화 번호(그 질문 choices 안의 정수를 글자로). 정답 = choices[answer].
  layer := jsonb_typeof(elements->'motto_questions') IS DISTINCT FROM 'array'
           AND elements->'read_aloud'->>'version' = '1' AND jsonb_typeof(elements->'read_aloud'->'questions') = 'array';
  qs := CASE WHEN jsonb_typeof(elements->'motto_questions') = 'array' THEN elements->'motto_questions'
             WHEN layer THEN elements->'read_aloud'->'questions' END;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_responses) r
              WHERE CASE WHEN jsonb_typeof(r) = 'object' AND jsonb_typeof(r->'index') = 'number' AND (r->>'index') ~ '^[0-9]$' AND jsonb_typeof(r->'choice') = 'string'
                         THEN (r->>'index')::integer >= coalesce(jsonb_array_length(qs), 0)
                              OR char_length(r->>'choice') > 500
                         ELSE true END)
     OR (SELECT count(DISTINCT r->>'index') FROM jsonb_array_elements(p_responses) r) <> jsonb_array_length(p_responses) THEN RAISE EXCEPTION 'Invalid responses'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('index', (r->>'index')::integer, 'choice', r->>'choice',
           'correct', CASE WHEN NOT layer THEN coalesce(qs->((r->>'index')::integer)->>'answer' = r->>'choice', false)
           -- 층 질문: 글자·정답 모양을 먼저 CASE 로 확인한 뒤에만 정수로 바꾼다(AND 는 평가 순서를 보장하지 않아 변환 오류가 기록 전체를 막을 수 있다).
           WHEN (r->>'choice') ~ '^[0-9]{1,3}$'
                AND coalesce(qs->((r->>'index')::integer)->>'answer', '') ~ '^[0-9]{1,2}$'
                AND jsonb_typeof(qs->((r->>'index')::integer)->'choices') = 'array'
           THEN CASE WHEN (qs->((r->>'index')::integer)->>'answer')::integer < jsonb_array_length(qs->((r->>'index')::integer)->'choices')
                     THEN coalesce(qs->((r->>'index')::integer)->'choices'->((qs->((r->>'index')::integer)->>'answer')::integer) = to_jsonb((r->>'choice')::integer), false)
                     ELSE false END
           ELSE false END) ORDER BY n), '[]'::jsonb)
    INTO responses FROM jsonb_array_elements(p_responses) WITH ORDINALITY x(r, n);

  -- 빠른 쪽: 앞 pages 개 값 중 숫자가 아니거나 2초 미만 + 모자란 쪽(값이 없으면 모든 쪽). 체류 초는 기기 값이라 범위만 강제한다.
  SELECT count(*) FILTER (WHERE CASE WHEN jsonb_typeof(v) = 'number' THEN (v::text)::numeric < 2 ELSE true END)::integer
       + greatest(0, pages - count(*)::integer)
    INTO quick
    FROM (SELECT v FROM jsonb_array_elements(coalesce(p_page_seconds, '[]'::jsonb)) WITH ORDINALITY x(v, n) WHERE n <= pages) t;
  quick := least(pages, quick);

  -- 같은 아이·같은 책·같은 출처의 읽은 기록(듣기만 아님)은 한국 날짜 하루 한 번(D — 보낼 함 다시 보내기·보내는 중 새로고침).
  -- 위의 아이 행 잠금(FOR UPDATE) 뒤라 두 요청이 동시에 와도 하나씩 이 검사를 지난다. 이미 있으면 그 행 id 를 돌려준다(새로 쓰지 않음).
  -- 옛 행의 source NULL 은 today 로 본다(앱 isTodayBookRead 와 같은 규칙).
  SELECT r.id INTO read_id FROM public.play_book_reads r
   WHERE r.child_id = p_child AND r.book_id = p_book_id AND r.way IS DISTINCT FROM 'listen'
     AND coalesce(r.source, 'today') = p_source
     AND (r.read_at AT TIME ZONE 'Asia/Seoul')::date = (stamp AT TIME ZONE 'Asia/Seoul')::date
   ORDER BY r.read_at LIMIT 1;
  IF read_id IS NOT NULL THEN RETURN read_id; END IF;

  INSERT INTO public.play_book_reads(child_id, guardian_id, book_id, mode, question_first_responses, coverage, read_at, way, source, word_count, listened_seconds, page_count, quick_pages)
  VALUES (p_child, p_guardian, p_book_id, stored_mode, responses, p_coverage, stamp, way, p_source, words,
          CASE WHEN way = 'aloud' THEN listened END, pages, quick)
  RETURNING id INTO read_id;
  RETURN read_id;
END;
$function$;

COMMIT;
