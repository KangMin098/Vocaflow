-- supabase/migrations/20261208190000_play_worksheet_publication.sql
-- POST-body CAS avoids oversized PostgREST URLs. Service-only, one fixed volume.
-- Approval and status commit together; failed CAS writes neither.
BEGIN;
CREATE OR REPLACE FUNCTION public.set_play_worksheet_publication(
  p_expected_colophon jsonb, p_brand text, p_auto_passed integer,
  p_auto_total integer, p_decision text, p_by text, p_reason text,
  p_at timestamptz, p_evidence jsonb
) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp
AS $function$
DECLARE v public.textbook_volume_renders%ROWTYPE;
  publication_status text;
  reason_value text := nullif(btrim(p_reason), '');
BEGIN
  IF p_decision IS NULL OR p_decision NOT IN ('approved','withdrawn')
    OR nullif(btrim(p_by),'') IS NULL OR p_at IS NULL
    OR p_expected_colophon IS NULL OR jsonb_typeof(p_expected_colophon) <> 'object'
    OR p_brand IS NULL OR p_auto_passed IS NULL OR p_auto_total IS NULL
    OR p_evidence IS NULL OR jsonb_typeof(p_evidence) <> 'object' THEN
    RAISE EXCEPTION 'Invalid Play publication input';
  END IF;
  IF p_decision = 'withdrawn' AND (reason_value IS NULL OR length(reason_value) < 10) THEN
    RAISE EXCEPTION 'Withdrawal reason must contain at least ten characters';
  END IF;
  SELECT * INTO v FROM public.textbook_volume_renders
    WHERE series = 'everyen-play' AND band = 0 FOR UPDATE;
  IF NOT FOUND OR v.colophon IS DISTINCT FROM p_expected_colophon
    OR v.brand_fingerprint IS DISTINCT FROM p_brand
    OR v.auto_passed IS DISTINCT FROM p_auto_passed
    OR v.auto_total IS DISTINCT FROM p_auto_total THEN RETURN false; END IF;
  IF p_decision = 'approved' AND (v.failed_checks IS DISTINCT FROM ARRAY[]::text[]
    OR v.auto_total <= 0 OR v.auto_passed <> v.auto_total) THEN RETURN false; END IF;
  publication_status := CASE WHEN p_decision = 'approved' THEN 'published' ELSE 'withdrawn' END;
  INSERT INTO public.csat_pipeline_approvals(stage,subject_kind,subject_id,decision,reason,decided_by,evidence)
    VALUES ('press','volume','everyen-play:0',p_decision,reason_value,p_by,
      p_evidence || jsonb_build_object('items',v.items,
        'brandFingerprint',p_brand,'atomicWorksheetPublication',true));
  UPDATE public.textbook_volume_renders SET
    colophon = v.colophon || jsonb_build_object('publish',jsonb_build_object(
      'status',publication_status,'reason',reason_value,'at',p_at,'by',p_by)),
    status = publication_status, status_reason = reason_value,
    published_at = CASE WHEN p_decision = 'approved' THEN p_at ELSE v.published_at END
    WHERE series = 'everyen-play' AND band = 0;
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_play_worksheet_publication(jsonb,text,integer,integer,text,text,text,timestamptz,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_play_worksheet_publication(jsonb,text,integer,integer,text,text,text,timestamptz,jsonb) TO service_role;
COMMIT;
