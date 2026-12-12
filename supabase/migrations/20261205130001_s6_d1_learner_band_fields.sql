-- supabase/migrations/20261205130001_s6_d1_learner_band_fields.sql
-- S6 D1 — 학습자 구간 필드
--
-- 목적: user_profiles 에 구간(audience_band) · 학년(school_grade) · 출생 연도(birth_year) · 학습 목적(purposes) 추가.
--       기존 segment(8값 CHECK)는 그대로 둔다. NULL = 아직 입장(선택)하지 않음.
--
-- 사전 실측(2026-12-05, dev):
--   user_profiles 858행(조회 시점) · 새 컬럼 4개는 전부 NULL 로 시작 — 소급 채움 없음.
--   ALTER TABLE ADD COLUMN (기본값 없음) = 메타데이터 변경만, 행 재작성 없음 · 영향 행 수 0 (값 변경 없음).
--
-- 권한 사실(실측):
--   · authenticated 의 user_profiles INSERT/UPDATE 는 "컬럼 단위 GRANT" 목록이다(role·status·current_v_level 등 제외).
--     새 컬럼은 GRANT 하지 않으면 클라이언트가 쓸 수 없다 → 아래에서 4개만 명시 GRANT.
--   · RLS: "own data"(본인 행 ALL) + "profiles_admin_read"(is_admin() SELECT). 다른 사용자는 행 자체를 못 본다.
--   · user_profiles 를 참조하는 뷰·머티리얼라이즈드 뷰 0개, user_profiles 행 타입을 돌려주는 함수 0개(실측).
--     game_leaderboard 는 display_name/alias 만 내보낸다 → birth_year 는 다른 사용자에게 새지 않는다.
--   · handle_new_user(auth.users AFTER INSERT 트리거)는 컬럼을 명시한 INSERT 라 새 컬럼에 영향 없음(NULL).
--   · guard_user_profiles_privileged_columns 는 user_id·role·status 만 막는다 — 영향 없음.

BEGIN;

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS audience_band text,
  ADD COLUMN IF NOT EXISTS school_grade  text,
  ADD COLUMN IF NOT EXISTS birth_year    smallint,
  ADD COLUMN IF NOT EXISTS purposes      text[];

COMMENT ON COLUMN public.user_profiles.audience_band IS
  '입장 구간. NULL=미입장. preschool|elementary|middle|high|general. (segment 와 별개 — segment 는 기존 8값 유지)';
COMMENT ON COLUMN public.user_profiles.school_grade IS
  '학년. e1~e6(초) · m1~m3(중) · h1~h3(고) · n_su(N수). NULL=미입력. 3월 1일 기준 진급은 앱 순수 함수(lib/learner/audience.ts)가 계산, 저장값을 자동 갱신하지 않는다.';
COMMENT ON COLUMN public.user_profiles.birth_year IS
  '출생 연도(개인정보). 본인·admin 외 노출 금지 — 리더보드·공개 RPC 에 싣지 않는다.';
COMMENT ON COLUMN public.user_profiles.purposes IS
  '학습 목적 = vocaflow_tracks.id 배열(배열이라 FK 불가 → 트리거 validate_user_profile_band_fields 로 검증). NULL=미입력.';

ALTER TABLE public.user_profiles
  ADD CONSTRAINT user_profiles_audience_band_check
    CHECK (audience_band IS NULL OR audience_band IN ('preschool','elementary','middle','high','general')),
  ADD CONSTRAINT user_profiles_school_grade_check
    CHECK (school_grade IS NULL OR school_grade IN ('e1','e2','e3','e4','e5','e6','m1','m2','m3','h1','h2','h3','n_su')),
  -- 학년과 구간이 어긋난 조합(예: m1 + elementary) 차단. n_su 는 high 또는 general.
  ADD CONSTRAINT user_profiles_school_grade_band_consistent
    CHECK (school_grade IS NULL OR (
      (school_grade LIKE 'e%' AND audience_band = 'elementary') OR
      (school_grade LIKE 'm%' AND audience_band = 'middle')     OR
      (school_grade LIKE 'h%' AND audience_band = 'high')       OR
      (school_grade = 'n_su'  AND audience_band IN ('high','general'))
    )),
  -- 정적 범위만 CHECK(현재 연도 상한은 now() 의존이라 트리거에서 본다).
  ADD CONSTRAINT user_profiles_birth_year_check
    CHECK (birth_year IS NULL OR (birth_year BETWEEN 1920 AND 2100)),
  ADD CONSTRAINT user_profiles_purposes_shape_check
    CHECK (purposes IS NULL OR (cardinality(purposes) <= 6 AND array_position(purposes, NULL) IS NULL));

-- 배열 원소 검증(FK 불가의 대안): vocaflow_tracks.id 에 속하고 중복이 없어야 한다. birth_year 현재 연도 상한도 여기서.
-- SECURITY DEFINER: vocaflow_tracks 의 RLS(authenticated 읽기)와 무관하게 검증되도록.
CREATE OR REPLACE FUNCTION public.validate_user_profile_band_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_bad text[];
BEGIN
  IF NEW.birth_year IS NOT NULL
     AND NEW.birth_year > EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Seoul'))::int THEN
    RAISE EXCEPTION 'user_profiles.birth_year 는 미래일 수 없습니다' USING ERRCODE = '22023';
  END IF;

  IF NEW.purposes IS NOT NULL THEN
    IF cardinality(NEW.purposes) <> (SELECT count(DISTINCT x) FROM unnest(NEW.purposes) AS x) THEN
      RAISE EXCEPTION 'user_profiles.purposes 에 중복이 있습니다' USING ERRCODE = '22023';
    END IF;
    SELECT array_agg(x) INTO v_bad
    FROM unnest(NEW.purposes) AS x
    WHERE NOT EXISTS (SELECT 1 FROM public.vocaflow_tracks t WHERE t.id = x);
    IF v_bad IS NOT NULL THEN
      RAISE EXCEPTION 'user_profiles.purposes 에 알 수 없는 트랙이 있습니다: %', v_bad USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_user_profile_band_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_user_profiles_band_fields ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_band_fields
  BEFORE INSERT OR UPDATE OF birth_year, purposes ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_user_profile_band_fields();

-- 클라이언트 쓰기 권한: 기존 패턴(컬럼 단위 GRANT)에 맞춰 새 컬럼 4개만. role·status·current_v_level 은 그대로 막힘.
-- (SELECT 는 테이블 단위 GRANT + RLS 로 이미 본인 행만.)
GRANT INSERT (audience_band, school_grade, birth_year, purposes) ON public.user_profiles TO authenticated;
GRANT UPDATE (audience_band, school_grade, birth_year, purposes) ON public.user_profiles TO authenticated;

COMMIT;

-- ─── 복구 SQL (적용 취소용 — 새 컬럼에 값이 쌓인 뒤에는 데이터가 사라진다) ───
-- BEGIN;
--   DROP TRIGGER IF EXISTS trg_user_profiles_band_fields ON public.user_profiles;
--   DROP FUNCTION IF EXISTS public.validate_user_profile_band_fields();
--   ALTER TABLE public.user_profiles
--     DROP CONSTRAINT IF EXISTS user_profiles_audience_band_check,
--     DROP CONSTRAINT IF EXISTS user_profiles_school_grade_check,
--     DROP CONSTRAINT IF EXISTS user_profiles_school_grade_band_consistent,
--     DROP CONSTRAINT IF EXISTS user_profiles_birth_year_check,
--     DROP CONSTRAINT IF EXISTS user_profiles_purposes_shape_check;
--   ALTER TABLE public.user_profiles
--     DROP COLUMN IF EXISTS audience_band, DROP COLUMN IF EXISTS school_grade,
--     DROP COLUMN IF EXISTS birth_year,    DROP COLUMN IF EXISTS purposes;   -- 컬럼 GRANT 는 컬럼과 함께 사라진다
-- COMMIT;
