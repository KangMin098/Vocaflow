-- supabase/migrations/20261205130003_s6_d3_curriculum_rungs_level_events.sql
-- S6 D3 — 커리큘럼 표(curriculum_rungs) + 레벨 이벤트(level_events)
--
-- 사실(실측 2026-12-05):
--   · vocaflow_levels 는 level 0~11 12행(PK level, 읽기 정책 authenticated 전용). 같은 번호의 기존 이름(korean_name)과
--     새 칸 이름이 다르다(예: 기존 V3 = 「중1-2 기초」 · 누적 1,476어, 새 V3 = 「기본 어휘 3,000」). → 보고서 「충돌」 참조.
--   · 새 테이블 두 개의 존재: to_regclass 로 curriculum_rungs · level_events 모두 NULL(없음) 확인.
--   · 쓰기 권한 패턴: 기존 정책 *_admin_all = `TO authenticated USING (is_admin_or_curator()) WITH CHECK (is_admin_or_curator())`.
--     is_admin_or_curator() 는 SECURITY DEFINER · user_profiles.role IN ('admin','curator').
--   · Supabase 기본 GRANT 가 넓으므로(anon/authenticated 에 테이블 권한 전부) 새 테이블은 REVOKE 후 필요한 것만 GRANT.
--   · 모든 값은 「초안」이다. 효과를 약속하는 문구는 쓰지 않았다. 숫자 중 어휘 수(900 · 2,000 · 3,000)는 지시문의 칸 이름에서만 왔고
--     근거 자료는 아직 연결되지 않았다(sources 에 그렇게 적음).

BEGIN;

-- ═══ A. curriculum_rungs ════════════════════════════════════════════
CREATE TABLE public.curriculum_rungs (
  level                smallint PRIMARY KEY REFERENCES public.vocaflow_levels(level) ON DELETE RESTRICT,
  name_ko              text        NOT NULL,
  can_do               jsonb       NOT NULL DEFAULT '[]'::jsonb,   -- ["…할 수 있다", …]  관찰 가능한 행동 서술
  graduation           jsonb       NOT NULL DEFAULT '{}'::jsonb,   -- {"criteria":[…],"word_target":n|null}
  reading_steps        jsonb       NOT NULL DEFAULT '[]'::jsonb,   -- [{"order":1,"label":"…"}, …]
  readiness_thresholds jsonb       NOT NULL DEFAULT '{}'::jsonb,   -- {"known_words_min":n|null, …}  null = 미정
  sources              jsonb       NOT NULL DEFAULT '[]'::jsonb,   -- [{"kind":"…","note":"…"}]
  is_draft             boolean     NOT NULL DEFAULT true,          -- 초안 표시
  draft_note           text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_rungs_level_range CHECK (level BETWEEN 0 AND 11),
  CONSTRAINT curriculum_rungs_can_do_array CHECK (jsonb_typeof(can_do) = 'array'),
  CONSTRAINT curriculum_rungs_reading_steps_array CHECK (jsonb_typeof(reading_steps) = 'array'),
  CONSTRAINT curriculum_rungs_sources_array CHECK (jsonb_typeof(sources) = 'array'),
  CONSTRAINT curriculum_rungs_graduation_object CHECK (jsonb_typeof(graduation) = 'object'),
  CONSTRAINT curriculum_rungs_thresholds_object CHECK (jsonb_typeof(readiness_thresholds) = 'object')
);
COMMENT ON TABLE public.curriculum_rungs IS
  '레벨별 커리큘럼 칸(V0~V8 초안). 설명·졸업·준비도 기준의 정본. is_draft=true 인 값은 검수 전 초안.';

CREATE TRIGGER trg_curriculum_rungs_updated
  BEFORE UPDATE ON public.curriculum_rungs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.curriculum_rungs ENABLE ROW LEVEL SECURITY;
CREATE POLICY curriculum_rungs_public_read ON public.curriculum_rungs
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY curriculum_rungs_admin_write ON public.curriculum_rungs
  FOR ALL TO authenticated
  USING (public.is_admin_or_curator()) WITH CHECK (public.is_admin_or_curator());

REVOKE ALL ON public.curriculum_rungs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.curriculum_rungs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.curriculum_rungs TO authenticated;   -- RLS(admin/curator)가 거른다

-- 초안 값 V0~V8 (9행)
INSERT INTO public.curriculum_rungs (level, name_ko, can_do, graduation, reading_steps, readiness_thresholds, sources, is_draft, draft_note) VALUES
(0, '소리와 첫 단어',
 '["영어 소리를 듣고 같은 소리를 가려낸다","그림과 함께 나오는 첫 단어를 짚는다"]',
 '{"criteria":["첫 단어 묶음을 소리와 그림으로 짚는다"],"word_target":null}',
 '[{"order":1,"label":"소리 듣기"},{"order":2,"label":"그림과 단어 잇기"}]',
 '{"known_words_min":null}',
 '[{"kind":"s6_brief","note":"칸 이름은 S6 지시문. 근거 자료 미연결"}]',
 true, '초안 — 검수 전'),
(1, '기초 단어 900',
 '["기초 단어 약 900개 안팎의 뜻을 안다","짧은 문장에서 아는 단어를 찾아 읽는다"]',
 '{"criteria":["기초 단어 묶음을 확인 문제로 점검한다"],"word_target":900}',
 '[{"order":1,"label":"단어 카드 훑기"},{"order":2,"label":"짧은 문장 읽기"}]',
 '{"known_words_min":900}',
 '[{"kind":"s6_brief","note":"칸 이름·단어 수 900은 S6 지시문. 근거 자료 미연결"}]',
 true, '초안 — 단어 수 근거 검증 필요'),
(2, '생활 어휘 2,000',
 '["생활 장면에 나오는 단어 약 2,000개 안팎의 뜻을 안다","짧은 대화·안내문의 줄거리를 짚는다"]',
 '{"criteria":["생활 어휘 묶음을 확인 문제로 점검한다"],"word_target":2000}',
 '[{"order":1,"label":"생활 장면 글 읽기"},{"order":2,"label":"모르는 단어 표시"}]',
 '{"known_words_min":2000}',
 '[{"kind":"s6_brief","note":"칸 이름·단어 수 2,000은 S6 지시문. 근거 자료 미연결"}]',
 true, '초안 — 단어 수 근거 검증 필요'),
(3, '기본 어휘 3,000',
 '["기본 어휘 약 3,000개 안팎의 뜻을 안다","한 단락 길이의 글에서 중심 내용을 짚는다"]',
 '{"criteria":["기본 어휘 묶음을 확인 문제로 점검한다"],"word_target":3000}',
 '[{"order":1,"label":"한 단락 읽기"},{"order":2,"label":"중심 내용 고르기"}]',
 '{"known_words_min":3000}',
 '[{"kind":"s6_brief","note":"칸 이름·단어 수 3,000은 S6 지시문. 근거 자료 미연결"}]',
 true, '초안 — 단어 수 근거 검증 필요'),
(4, '교과서 밖 첫 칸',
 '["교과서 밖의 짧은 글을 끝까지 읽어 본다","모르는 단어가 섞인 글에서 흐름을 이어 간다"]',
 '{"criteria":["교과서 밖 글 몇 편을 끝까지 읽는다"],"word_target":null}',
 '[{"order":1,"label":"쉬운 읽을거리 고르기"},{"order":2,"label":"끝까지 읽기"}]',
 '{"known_words_min":null}',
 '[{"kind":"s6_brief","note":"칸 이름은 S6 지시문. 근거 자료 미연결"}]',
 true, '초안 — 기준 미정'),
(5, '시험 지문 입문',
 '["시험 지문과 같은 형식의 글을 처음 접한다","문항 유형 이름과 묻는 방식을 구분한다"]',
 '{"criteria":["시험 지문 몇 편을 시간 제한 없이 읽는다"],"word_target":null}',
 '[{"order":1,"label":"지문 형식 살피기"},{"order":2,"label":"문항 유형 구분"}]',
 '{"known_words_min":null}',
 '[{"kind":"s6_brief","note":"칸 이름은 S6 지시문. 근거 자료 미연결"}]',
 true, '초안 — 기준 미정'),
(6, '시험 지문이 읽힌다',
 '["시험 지문을 끝까지 읽고 글의 흐름을 설명한다","근거 문장을 찾아 답을 고른다"]',
 '{"criteria":["시험 지문을 끝까지 읽고 근거 문장을 짚는다"],"word_target":null}',
 '[{"order":1,"label":"지문 읽기"},{"order":2,"label":"근거 문장 찾기"}]',
 '{"known_words_min":null}',
 '[{"kind":"s6_brief","note":"칸 이름은 S6 지시문. 근거 자료 미연결"}]',
 true, '초안 — 기준 미정'),
(7, '시험 지문이 편하다',
 '["시험 지문을 정해진 시간 안에 읽는다","헷갈리는 문항의 원인을 스스로 짚는다"]',
 '{"criteria":["시간을 재고 읽은 기록이 쌓인다"],"word_target":null}',
 '[{"order":1,"label":"시간 재고 읽기"},{"order":2,"label":"틀린 이유 짚기"}]',
 '{"known_words_min":null}',
 '[{"kind":"s6_brief","note":"칸 이름은 S6 지시문. 근거 자료 미연결"}]',
 true, '초안 — 기준 미정'),
(8, '수능 너머',
 '["시험 범위 밖의 긴 글을 읽는다","관심 분야의 원문을 골라 읽는다"]',
 '{"criteria":["시험 범위 밖 읽을거리를 스스로 고른다"],"word_target":null}',
 '[{"order":1,"label":"읽을거리 고르기"},{"order":2,"label":"끝까지 읽기"}]',
 '{"known_words_min":null}',
 '[{"kind":"s6_brief","note":"칸 이름은 S6 지시문. 근거 자료 미연결"}]',
 true, '초안 — 기준 미정');
-- 영향: INSERT 9행(새 테이블). 기존 테이블 변경 없음.

-- ═══ B. level_events ════════════════════════════════════════════════
-- 판단(권고): 새 테이블. 근거는 보고서 「level_events 권고」.
--   · 레벨이 바뀐 사건(placement · promotion · rediagnosis)은 이미 user_level_snapshots 에 기록된다(update_user_v_level 가 INSERT).
--     이 테이블은 그것을 복제하지 않고 snapshot_id 로 연결만 한다.
--   · 레벨이 안 바뀌는 사건(check · exam_input)은 snapshots 에 자리가 없다(snapshot_type='level_change'·v_level NOT NULL ·
--     트랙/도메인/스킬 전체 복사). 이쪽이 이 테이블의 실질 용도다.
CREATE TABLE public.level_events (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind        text        NOT NULL,
  from_level  smallint    REFERENCES public.vocaflow_levels(level) ON DELETE RESTRICT,
  to_level    smallint    REFERENCES public.vocaflow_levels(level) ON DELETE RESTRICT,
  evidence    jsonb       NOT NULL DEFAULT '{}'::jsonb,
  snapshot_id uuid        REFERENCES public.user_level_snapshots(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT level_events_kind_check CHECK (kind IN ('placement','promotion','check','exam_input','rediagnosis')),
  CONSTRAINT level_events_evidence_object CHECK (jsonb_typeof(evidence) = 'object')
);
COMMENT ON TABLE public.level_events IS
  '레벨 관련 사건 원장(추가만). 레벨이 바뀐 사건의 정본 상태 기록은 user_level_snapshots, 이 표는 사건 종류·근거 + 레벨이 안 바뀐 사건(check·exam_input).';
CREATE INDEX level_events_user_created ON public.level_events (user_id, created_at DESC);
CREATE INDEX level_events_snapshot ON public.level_events (snapshot_id) WHERE snapshot_id IS NOT NULL;

ALTER TABLE public.level_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY level_events_select_own ON public.level_events
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY level_events_admin_read ON public.level_events
  FOR SELECT TO authenticated USING (public.is_admin());

REVOKE ALL ON public.level_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.level_events TO authenticated;
-- 쓰기는 클라이언트에 열지 않는다 — SECURITY DEFINER 함수·서비스 롤만(후속 RPC). UPDATE/DELETE 는 누구에게도 부여하지 않는다.

COMMIT;

-- ─── 복구 SQL (새 테이블뿐이라 DROP 으로 완전 복구) ───
-- BEGIN;
--   DROP TABLE IF EXISTS public.level_events;
--   DROP TABLE IF EXISTS public.curriculum_rungs;
-- COMMIT;
