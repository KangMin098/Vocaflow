-- supabase/migrations/20261212150000_play_video_sources.sql
-- everyEn Play 영상 공정 — 외부 공개 라이선스 원천 큐레이션 후보.
--   원천 7종(VOA Learning English · StoryWeaver · Book Dash · NASA · Smithsonian · Blender · Pexels)의
--   개별 자료를 권리 관문 → 아이 관문 → 독립 승인으로 판정한다. 규칙 정본은
--   apps/web/src/lib/play-video-sources/registry.ts · model.ts (이 표는 판정 결과와 근거만 담는다).
-- 쓰기는 service_role(관리자 API)만. 관리자·큐레이터만 읽는다. 학습자는 읽지 않는다.
-- 승인 결속: approved_sha256 = 승인 당시 rights_sha256. 내용이 바뀌면 서버가 후보로 되돌린다.
-- 영상 파일·원문은 복제하지 않는다 — 공식 주소와 근거 주소만 저장한다.

CREATE TABLE public.play_video_sources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 source_id text NOT NULL CHECK(source_id IN('voa','storyweaver','bookdash','nasa','smithsonian','blender','pexels')),
 external_id text NOT NULL CHECK(external_id ~ '^[a-z0-9][a-z0-9._:-]{0,119}$'),
 title text NOT NULL CHECK(char_length(title) BETWEEN 1 AND 200),
 series text CHECK(series IS NULL OR char_length(series) BETWEEN 1 AND 120),
 url text NOT NULL CHECK(url ~ '^https://' AND char_length(url) <= 600),
 media_kind text NOT NULL CHECK(media_kind IN('video','book','image','audio')),
 use_mode text NOT NULL CHECK(use_mode IN('as_is','overlay','remake','footage')),
 duration_sec integer CHECK(duration_sec IS NULL OR duration_sec BETWEEN 1 AND 21600),
 license text NOT NULL CHECK(char_length(license) BETWEEN 2 AND 60),
 license_evidence_url text NOT NULL CHECK(license_evidence_url ~ '^https://' AND char_length(license_evidence_url) <= 600),
 attribution text NOT NULL DEFAULT '' CHECK(char_length(attribution) <= 600),
 rights_checks jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(rights_checks)='object'),
 age_band text CHECK(age_band IS NULL OR age_band IN('kids','teen','adult')),
 kid_fit text NOT NULL DEFAULT 'unjudged' CHECK(kid_fit IN('unjudged','fit','unfit')),
 v_level smallint CHECK(v_level IS NULL OR v_level BETWEEN 0 AND 11),
 words text[] NOT NULL DEFAULT '{}' CHECK(cardinality(words) <= 20),
 status text NOT NULL DEFAULT 'candidate' CHECK(status IN('candidate','rights_ok','approved','held','rejected')),
 note text CHECK(note IS NULL OR char_length(note) <= 2000),
 rights_sha256 text NOT NULL CHECK(rights_sha256 ~ '^[a-f0-9]{64}$'),
 created_by uuid NOT NULL REFERENCES auth.users(id),
 reviewed_by uuid REFERENCES auth.users(id),
 approved_sha256 text CHECK(approved_sha256 IS NULL OR approved_sha256 ~ '^[a-f0-9]{64}$'),
 decision_reason text CHECK(decision_reason IS NULL OR char_length(decision_reason) BETWEEN 1 AND 2000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(source_id, external_id),
 -- 승인은 등록자와 다른 검수자 · 현재 권리 지문과 결속
 CONSTRAINT play_video_sources_approval CHECK(
   status <> 'approved' OR (reviewed_by IS NOT NULL AND reviewed_by <> created_by AND approved_sha256 = rights_sha256
     AND age_band = 'kids' AND kid_fit = 'fit' AND v_level IS NOT NULL AND cardinality(words) > 0)
 )
);
CREATE INDEX play_video_sources_status ON public.play_video_sources(status, updated_at DESC);

ALTER TABLE public.play_video_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY play_video_sources_admin_read ON public.play_video_sources FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.user_profiles WHERE user_id=(SELECT auth.uid()) AND role IN('admin','curator') AND status='active'));
REVOKE ALL ON public.play_video_sources FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.play_video_sources TO authenticated;
GRANT ALL ON public.play_video_sources TO service_role;

COMMENT ON TABLE public.play_video_sources IS 'everyEn Play 영상 공정 외부 원천 큐레이션 후보 — 권리·아이 관문과 독립 승인(registry.ts 정본). 파일·원문 복제 없음.';
