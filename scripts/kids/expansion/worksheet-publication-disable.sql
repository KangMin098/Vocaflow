-- scripts/kids/expansion/worksheet-publication-disable.sql
-- If published delivery fails, first withdraw using the approved existing admin UI.
-- Then disable new writes while preserving the function, artifacts and all records.
REVOKE EXECUTE ON FUNCTION public.set_play_worksheet_publication(jsonb,text,integer,integer,text,text,text,timestamptz,jsonb) FROM service_role;
