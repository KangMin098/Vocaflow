-- supabase/migrations/20261207140000_kids_profiles_progress.sql
-- Additive Kids guardian-owned profiles and exposure/course position only.
-- No mastery, audio, birth date, child login, existing-row mutation, or DELETE policy.
CREATE TABLE public.kids_child_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guardian_id uuid NOT NULL REFERENCES auth.users(id),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 20),
  avatar text NOT NULL CHECK (avatar IN ('seed', 'shell', 'leaf')),
  guardian_consent_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, guardian_id)
);
ALTER TABLE public.kids_child_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY kids_profiles_read ON public.kids_child_profiles FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
GRANT SELECT ON public.kids_child_profiles TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.kids_child_profiles FROM authenticated;
REVOKE ALL ON public.kids_child_profiles FROM anon;

-- Consent records an explicit account-holder assertion, not verified legal guardianship.
-- Direct profile writes are revoked. Only this bounded function can create a profile.
CREATE FUNCTION public.create_kids_child_profile(p_display_name text, p_avatar text, p_guardian_consent boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE child_uuid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_guardian_consent IS DISTINCT FROM true THEN RAISE EXCEPTION 'Explicit guardian acknowledgement required'; END IF;
  IF char_length(btrim(p_display_name)) NOT BETWEEN 1 AND 20 OR p_display_name IS NULL OR p_avatar NOT IN ('seed', 'shell', 'leaf') OR p_avatar IS NULL THEN RAISE EXCEPTION 'Invalid profile'; END IF;
  INSERT INTO public.kids_child_profiles(guardian_id, display_name, avatar, guardian_consent_at)
  VALUES (auth.uid(), btrim(p_display_name), p_avatar, clock_timestamp()) RETURNING id INTO child_uuid;
  RETURN child_uuid;
END;
$$;
REVOKE ALL ON FUNCTION public.create_kids_child_profile(text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_kids_child_profile(text, text, boolean) TO authenticated;

CREATE TABLE public.kids_course_progress (
  child_id uuid NOT NULL,
  guardian_id uuid NOT NULL,
  course_id text NOT NULL CHECK (char_length(course_id) BETWEEN 1 AND 100),
  revision text NOT NULL CHECK (char_length(revision) BETWEEN 1 AND 100),
  activity_index smallint NOT NULL CHECK (activity_index BETWEEN 0 AND 5),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (child_id, course_id, revision),
  FOREIGN KEY (child_id, guardian_id) REFERENCES public.kids_child_profiles(id, guardian_id)
);
ALTER TABLE public.kids_course_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY kids_progress_read ON public.kids_course_progress FOR SELECT TO authenticated USING (guardian_id = (SELECT auth.uid()));
CREATE POLICY kids_progress_create ON public.kids_course_progress FOR INSERT TO authenticated WITH CHECK (guardian_id = (SELECT auth.uid()));
CREATE POLICY kids_progress_update ON public.kids_course_progress FOR UPDATE TO authenticated USING (guardian_id = (SELECT auth.uid())) WITH CHECK (guardian_id = (SELECT auth.uid()));
GRANT SELECT, INSERT, UPDATE ON public.kids_course_progress TO authenticated;
REVOKE ALL ON public.kids_course_progress FROM anon;
CREATE INDEX kids_child_profiles_guardian_idx ON public.kids_child_profiles(guardian_id);
CREATE INDEX kids_course_progress_guardian_idx ON public.kids_course_progress(guardian_id);
COMMENT ON TABLE public.kids_course_progress IS 'Kids course position/exposure only; not vocabulary mastery or pronunciation evidence.';

CREATE FUNCTION public.kids_progress_monotonic() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF (NEW.child_id, NEW.guardian_id, NEW.course_id, NEW.revision) IS DISTINCT FROM (OLD.child_id, OLD.guardian_id, OLD.course_id, OLD.revision) THEN RAISE EXCEPTION 'Progress identity cannot change'; END IF;
  NEW.activity_index := greatest(OLD.activity_index, NEW.activity_index);
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;
CREATE TRIGGER kids_progress_monotonic BEFORE UPDATE ON public.kids_course_progress FOR EACH ROW EXECUTE FUNCTION public.kids_progress_monotonic();
