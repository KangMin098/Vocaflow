-- supabase/migrations/20261205130004_s6_d4_guardian_consents.sql
-- S6 D4 — 보호자 연결(guardian_links) · 동의 기록(user_consents) (테이블만)
--
-- 범위: 테이블 + RLS + 불변 트리거만. 화면·가입 흐름·보호자 초대 RPC 는 만들지 않는다.
--       user_profiles.role 에 guardian 을 더하지 않는다(CHECK user·admin·curator 그대로).
-- 사실(실측 2026-12-05): guardian_links · user_consents 둘 다 to_regclass NULL(없음). is_admin() = user_profiles.role='admin' (SECURITY DEFINER).
-- 영향: 새 테이블 2개 · 기존 테이블 변경 0 · 행 0.
-- 법적 메모(추정, 확인 안 됨): 만 14세 미만 동의의 법정대리인 확인 요건은 이 스키마가 충족한다고 주장하지 않는다 —
--       guardian_links.status='active' 로 만드는 확인 절차(검증)가 후속 흐름에서 정해져야 한다.

BEGIN;

-- ═══ A. guardian_links ══════════════════════════════════════════════
CREATE TABLE public.guardian_links (
  id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  guardian_user_id uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  child_user_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  relation         text        NOT NULL,
  status           text        NOT NULL DEFAULT 'pending',
  confirmed_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT guardian_links_relation_check CHECK (relation IN ('parent','legal_guardian')),
  CONSTRAINT guardian_links_status_check  CHECK (status IN ('pending','active','revoked')),
  CONSTRAINT guardian_links_not_self      CHECK (guardian_user_id <> child_user_id),
  CONSTRAINT guardian_links_confirmed_when_active CHECK (status <> 'active' OR confirmed_at IS NOT NULL),
  CONSTRAINT guardian_links_pair_unique   UNIQUE (guardian_user_id, child_user_id)
);
COMMENT ON TABLE public.guardian_links IS
  '보호자-자녀 연결. status active 가 되려면 확인 절차(후속)를 거쳐야 한다. 클라이언트 쓰기 없음 — 서버 RPC/서비스 롤 전용.';
CREATE INDEX guardian_links_child ON public.guardian_links (child_user_id) WHERE status = 'active';

CREATE TRIGGER trg_guardian_links_updated
  BEFORE UPDATE ON public.guardian_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.guardian_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY guardian_links_select_party ON public.guardian_links
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) IN (guardian_user_id, child_user_id));
CREATE POLICY guardian_links_admin_read ON public.guardian_links
  FOR SELECT TO authenticated USING (public.is_admin());

REVOKE ALL ON public.guardian_links FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.guardian_links TO authenticated;

-- ═══ B. user_consents ═══════════════════════════════════════════════
CREATE TABLE public.user_consents (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item       text        NOT NULL,                       -- 예: terms · privacy · guardian_consent (후속 흐름이 정함)
  version    text        NOT NULL,                       -- 동의한 문서 버전
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  granted_by uuid        NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,  -- 본인 또는 보호자
  CONSTRAINT user_consents_item_format CHECK (item ~ '^[a-z][a-z0-9_]{1,63}$'),
  CONSTRAINT user_consents_version_nonempty CHECK (length(btrim(version)) > 0),
  CONSTRAINT user_consents_revoked_after_granted CHECK (revoked_at IS NULL OR revoked_at >= granted_at)
);
-- ※ granted_by 를 RESTRICT 로 둔 이유: 보호자가 탈퇴하면 자녀의 동의 기록의 「누가」가 사라지지 않게. 보호자 계정 삭제 시 먼저 처리 정책 필요(후속).
CREATE UNIQUE INDEX user_consents_one_active ON public.user_consents (user_id, item, version) WHERE revoked_at IS NULL;
CREATE INDEX user_consents_user ON public.user_consents (user_id, granted_at DESC);

-- 불변: UPDATE 는 revoked_at 이 NULL → 값으로 바뀌는 경우에만. 그 밖의 컬럼 변경·철회 번복·이중 철회 차단(소유자 포함).
CREATE OR REPLACE FUNCTION public.user_consents_revoke_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF OLD.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'user_consents: 이미 철회된 동의는 바꿀 수 없습니다' USING ERRCODE = '42501';
  END IF;
  IF NEW.revoked_at IS NULL THEN
    RAISE EXCEPTION 'user_consents: UPDATE 는 철회(revoked_at 기록)만 허용됩니다' USING ERRCODE = '42501';
  END IF;
  IF (NEW.id, NEW.user_id, NEW.item, NEW.version, NEW.granted_at, NEW.granted_by)
     IS DISTINCT FROM (OLD.id, OLD.user_id, OLD.item, OLD.version, OLD.granted_at, OLD.granted_by) THEN
    RAISE EXCEPTION 'user_consents: 동의 내용은 바꿀 수 없습니다(철회만 가능)' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_user_consents_revoke_only
  BEFORE UPDATE ON public.user_consents
  FOR EACH ROW EXECUTE FUNCTION public.user_consents_revoke_only();

ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

-- 읽기: 본인 · 활성 연결된 보호자 · admin
CREATE POLICY user_consents_select ON public.user_consents
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (SELECT 1 FROM public.guardian_links g
               WHERE g.guardian_user_id = (SELECT auth.uid()) AND g.child_user_id = user_consents.user_id AND g.status = 'active')
    OR public.is_admin()
  );

-- 기록 주체: 본인 또는 활성 보호자. granted_by 는 항상 호출자.
CREATE POLICY user_consents_insert ON public.user_consents
  FOR INSERT TO authenticated
  WITH CHECK (
    granted_by = (SELECT auth.uid())
    AND (user_id = (SELECT auth.uid())
         OR EXISTS (SELECT 1 FROM public.guardian_links g
                    WHERE g.guardian_user_id = (SELECT auth.uid()) AND g.child_user_id = user_consents.user_id AND g.status = 'active'))
  );

-- 철회: 본인 · 활성 보호자 (내용 불변은 트리거가 보장)
CREATE POLICY user_consents_revoke ON public.user_consents
  FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR EXISTS (SELECT 1 FROM public.guardian_links g
               WHERE g.guardian_user_id = (SELECT auth.uid()) AND g.child_user_id = user_consents.user_id AND g.status = 'active')
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    OR EXISTS (SELECT 1 FROM public.guardian_links g
               WHERE g.guardian_user_id = (SELECT auth.uid()) AND g.child_user_id = user_consents.user_id AND g.status = 'active')
  );

REVOKE ALL ON public.user_consents FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_consents TO authenticated;
-- granted_at 은 기본값(now())만 — 클라이언트가 과거 시각을 쓰지 못하게 INSERT 컬럼에서 뺀다. DELETE 권한 없음(사용자 삭제의 CASCADE 는 소유자 권한이라 영향 없음).
GRANT INSERT (user_id, item, version, granted_by) ON public.user_consents TO authenticated;
GRANT UPDATE (revoked_at) ON public.user_consents TO authenticated;

COMMIT;

-- ─── 복구 SQL (새 테이블뿐 — 기록이 쌓인 뒤 DROP 하면 동의 기록이 사라지므로 주의) ───
-- BEGIN;
--   DROP TABLE IF EXISTS public.user_consents;
--   DROP FUNCTION IF EXISTS public.user_consents_revoke_only();
--   DROP TABLE IF EXISTS public.guardian_links;
-- COMMIT;
