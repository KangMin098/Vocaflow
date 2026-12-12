-- scripts/kids/expansion/worksheet-registration-rollback.sql
-- Recovery only after exact conversation approval; retain every artifact and record.
BEGIN;
DO $guard$
BEGIN
 PERFORM 1 FROM public.play_bundle_releases WHERE channel='default' FOR UPDATE;
 IF NOT EXISTS (SELECT 1 FROM public.play_bundle_releases WHERE channel='default' AND bundle_id='sound-island-launch' AND bundle_revision IN ('1','2')) THEN
  RAISE EXCEPTION 'A different release is active; do not overwrite it';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.play_content_bundles WHERE id='sound-island-launch' AND revision='1' AND manifest_sha256='40c47676c49b5e4c4b9543b0c489f22e92ca469176fea529d9f4695c3fcbaaae') THEN
  RAISE EXCEPTION 'Audited prior release unavailable';
 END IF;
END $guard$;
UPDATE public.play_bundle_releases SET bundle_revision='1'
WHERE channel='default' AND bundle_id='sound-island-launch' AND bundle_revision='2';
COMMIT;
