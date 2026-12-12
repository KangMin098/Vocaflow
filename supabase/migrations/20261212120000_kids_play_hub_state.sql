-- supabase/migrations/20261212120000_kids_play_hub_state.sql
-- Play 성장 허브(동료·집·정원·시장·탐험·박물관·이벤트) 상태를 아이 한 명당 한 줄로 서버에 둔다 — 기기 간 이어 하기.
-- 성장 수치 자체는 여기 없다(학습 기록에서 계산). 여기는 꾸미기·쓴 금화·받은 선물·본 축하 같은 놀이 상태뿐이다.
-- 보호자 본인 아이의 줄만 읽고 쓴다. 삭제 정책 없음(아이 프로필 삭제 경로도 없다). 낙관적 동시성: revision 은 1씩만 오른다.
CREATE TABLE public.kids_play_hub_state (
  child_id uuid PRIMARY KEY,
  guardian_id uuid NOT NULL,
  state jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(state) = 'object' AND pg_column_size(state) <= 98304),
  revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
ALTER TABLE public.kids_play_hub_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY kids_play_hub_read ON public.kids_play_hub_state FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
CREATE POLICY kids_play_hub_create ON public.kids_play_hub_state FOR INSERT TO authenticated WITH CHECK (guardian_id = (SELECT auth.uid()) AND revision = 1);
CREATE POLICY kids_play_hub_update ON public.kids_play_hub_state FOR UPDATE TO authenticated USING (guardian_id = (SELECT auth.uid())) WITH CHECK (guardian_id = (SELECT auth.uid()));
GRANT SELECT, INSERT, UPDATE ON public.kids_play_hub_state TO authenticated;
REVOKE DELETE, TRUNCATE ON public.kids_play_hub_state FROM authenticated;
REVOKE ALL ON public.kids_play_hub_state FROM anon;

CREATE FUNCTION public.kids_play_hub_step() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.child_id <> OLD.child_id OR NEW.guardian_id <> OLD.guardian_id THEN
    RAISE EXCEPTION 'kids_play_hub_state owner is immutable' USING ERRCODE = '23514';
  END IF;
  IF NEW.revision <> OLD.revision + 1 THEN
    RAISE EXCEPTION 'kids_play_hub_state revision must advance by one' USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER kids_play_hub_step BEFORE UPDATE ON public.kids_play_hub_state FOR EACH ROW EXECUTE FUNCTION public.kids_play_hub_step();
