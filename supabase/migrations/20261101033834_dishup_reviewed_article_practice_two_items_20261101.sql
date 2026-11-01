-- .vfc-runs/execution-control/dishup-r0-eligibility-prep/eligibility-apply.sql
-- LOCAL PROPOSAL ONLY. NOT EXECUTED. Exact full-file SHA and explicit user DB approval required.
-- ADD only the two exact existing DishUp tuples to both installed getter and availability.
-- No article/item/answer/word/learner rows are deleted or modified. No owner/ACL/config changes.
-- One DO statement: transactional function changes abort together on any CAS/postcheck failure.
-- IMPORTANT NONTRANSACTIONAL EFFECT: two CREATE OR REPLACE commands invoke the existing
-- graphql_watch_ddl -> nextval(graphql.seq_schema_version) twice. These calls are NOT rolled
-- back, including a later failed statement/outer transaction; no sequence reset is proposed.
-- Existing pgrst_ddl_watch queues reload-schema NOTIFY per DDL; equal payloads can coalesce
-- and are delivered only on commit. Rollback suppresses notification delivery, not nextval.
-- DROP watchers are not invoked. The GraphQL access trigger must take its no-extension branch.
-- Require a single approved DDL writer; advisory lock is cooperative, not global protection.
-- A pre-DDL guard failure makes0 function changes; after1/2DDLs a failure can leave1/2
-- schema-sequence advances even though transactional function changes roll back.
DO $dishup_apply$
DECLARE
  r record; v_def text; v_src text; v_meta jsonb; v_count integer;
  v_before jsonb := '{}'::jsonb; v_events jsonb;
BEGIN
  IF current_setting('check_function_bodies') <> 'on' THEN
    RAISE EXCEPTION 'DISHUP_CHECK_FUNCTION_BODIES_MUST_BE_ON';
  END IF;
  IF current_setting('session_replication_role') <> 'origin' THEN
    RAISE EXCEPTION 'DISHUP_ORIGIN_TRIGGER_MODE_REQUIRED';
  END IF;
  IF NOT pg_try_advisory_xact_lock(1869440428,20261101) THEN
    RAISE EXCEPTION 'DISHUP_ELIGIBILITY_DDL_WRITER_BUSY';
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'name',e.evtname,'event',e.evtevent,'enabled',e.evtenabled,
    'tags',e.evttags,'function_definition_sha256',
    encode(sha256(convert_to(pg_get_functiondef(e.evtfoid),'UTF8')),'hex')
  ) ORDER BY e.evtname),'[]'::jsonb) INTO v_events
  FROM pg_catalog.pg_event_trigger e
  WHERE e.evtenabled <> 'D' AND (e.evttags IS NULL OR
    e.evttags && ARRAY['CREATE FUNCTION','ALTER FUNCTION','CREATE OR REPLACE FUNCTION']::text[]);
  IF v_events IS DISTINCT FROM $event_expected$[{"name":"graphql_watch_ddl","event":"ddl_command_end","enabled":"O","tags":null,"function_definition_sha256":"0e461d6c599638cc70f1e14d4175b3f002709e08b55e27b16b7b17245e9f00b8"},{"name":"graphql_watch_drop","event":"sql_drop","enabled":"O","tags":null,"function_definition_sha256":"0e461d6c599638cc70f1e14d4175b3f002709e08b55e27b16b7b17245e9f00b8"},{"name":"issue_pg_graphql_access","event":"ddl_command_end","enabled":"O","tags":["CREATE FUNCTION"],"function_definition_sha256":"9ec845adab4ba00bbf7740458b6c4461094697023f0f7adc693b373e2ea54f68"},{"name":"pgrst_ddl_watch","event":"ddl_command_end","enabled":"O","tags":null,"function_definition_sha256":"2b4b5d702ddf70fbd1a05c9825f9f9016d5c0ef97dd3df5f5b012ea23d9b94b1"},{"name":"pgrst_drop_watch","event":"sql_drop","enabled":"O","tags":null,"function_definition_sha256":"3a2696133853e17a0456cbfbb233a03815f50895492143e84df983b558d76593"}]$event_expected$::jsonb THEN
    RAISE EXCEPTION 'DISHUP_EVENT_TRIGGER_PREIMAGE_MISMATCH';
  END IF;

  FOR r IN SELECT * FROM (VALUES
      ('article_practice_availability()', '81ddb9a63d25b91b71d1d9d203153bcf6fd09e2f131a72743daca073e15f785d', '667004d7799f3593d715f564d2fe429750dc3051ee72074217d526d65d448218', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, pg_temp"]'::jsonb),
      ('article_practice_items(uuid)', '9d3e484d446be8e6b5e816e18a607a087884722457eb0d5e73a8270ffdd4f5d2', 'c00faf242bbf99397cfb1660b29d53acd769c50482549513a6ed2fa82cf90f4e', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, pg_temp"]'::jsonb),
      ('csat_source_is_eligible(uuid)', '30ba397b9e44382256705835a7b06fdf73f871df41b72691470f69d5d8f7991a', '25b66dcd32ad783fabd4a0a48690f5c589cefeef8c1cb562b783485bcc8c72e4', '["postgres=X/postgres","service_role=X/postgres"]'::jsonb, '["search_path=public"]'::jsonb),
      ('csat_source_is_gradeable(uuid)', '5060074193faa1299522a677c1c5d90876b70675a8bbc6f8e35bfdd96ad31c04', 'b177d5b61efc652024eb2e6b488b19a7e98b7c23500d49efd2925651a704819c', '["postgres=X/postgres","service_role=X/postgres"]'::jsonb, '["search_path=public"]'::jsonb),
      ('get_chapter_content(uuid)', 'ef5a50759e545c2aaa187018ad0205ffd79a6585be3d6e095f294d09e5df7311', '17bff846aa21d6dbb37eea1bd7d6ba1465dbaad057517f5114d081bd8780dd55', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, auth, extensions"]'::jsonb),
      ('grade_dcp_item(uuid,jsonb)', '145aacf90b921a57963816ef8fbca7defb8f96adbed3a2970969c7ca95d5a9ea', '7ff028fff95202281b3e2ef783075cee5e4d6273ef1db39b6336bd79b2e5d4e6', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public"]'::jsonb),
      ('is_admin_or_curator()', '17f1cd2610656733f872c82ef6416f0d544bd5ab546447845ceb0614fa8f3234', '65d343d2a330cf8efc7eca1254a40af4f2dc00ae1678f6dcd4dc74a89e75795b', '["postgres=X/postgres","service_role=X/postgres","anon=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, auth, pg_temp"]'::jsonb),
      ('submit_article_practice(uuid,uuid,uuid,integer)', 'eb42f324d196c0a958c8e0b78842605a25eaad88dd85bac0de5ad02f07db0302', '7c544e3db53cc0b503d301f9f415ce0b6e83d400773bdf0a9298b20ea7feafd3', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, pg_temp"]'::jsonb)
  ) AS expected(signature,definition_sha,prosrc_sha,acl_json,config_json) LOOP
    SELECT encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex'),
           encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
           to_jsonb(p) - 'prosrc' - 'prosqlbody'
      INTO v_def,v_src,v_meta
      FROM pg_catalog.pg_proc p WHERE p.oid=to_regprocedure('public.' || r.signature);
    IF NOT FOUND OR v_def IS DISTINCT FROM r.definition_sha
       OR v_src IS DISTINCT FROM r.prosrc_sha
       OR v_meta->'proacl' IS DISTINCT FROM r.acl_json
       OR v_meta->'proconfig' IS DISTINCT FROM r.config_json THEN
      RAISE EXCEPTION 'DISHUP_FUNCTION_PREIMAGE_MISMATCH: %',r.signature;
    END IF;
    v_before := v_before || jsonb_build_object(r.signature,v_meta);
  END LOOP;

  -- grant_pg_graphql_access joins object OID to pg_extension; prove no extension-object match.
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_extension e WHERE e.extname='pg_graphql'
      AND e.oid IN (to_regprocedure('public.article_practice_items(uuid)')::oid,
                    to_regprocedure('public.article_practice_availability()')::oid)) THEN
    RAISE EXCEPTION 'DISHUP_UNEXPECTED_EXTENSION_OBJECT_COLLISION';
  END IF;

  -- Hold only this article, its two existing items, and its eligibility row through this statement.
  PERFORM 1 FROM public.library_articles a
   WHERE a.id='62fd54db-ce5d-479a-b897-f0732c0da664'::uuid
     AND a.status='published' AND a.copyright_safe_in_kr IS TRUE
     AND a.updated_at='2026-09-07T14:03:29.569569+00:00'::timestamptz
     AND encode(sha256(convert_to(a.content,'UTF8')),'hex')='dc8c20437508bf8430ee039e731176fe9751680e1b14458472f0fdce74ffe4df'
   FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DISHUP_ARTICLE_PREIMAGE_MISMATCH'; END IF;
  FOR r IN SELECT * FROM (VALUES
    ('6c9cc335-bbdc-4bd4-b1d4-465ce41ae6b7'::uuid, 'blank', 'ca29d698885fe8d25f8da3e4e642456033541d3fb3ad5c7274018526632fcf5f', '6e63fcfb95955d65592629fd7cf63ee6c3885415ccf62499d14d56b561ddb1b7'),
    ('f48c06f0-fa00-4a1c-bd95-256836c0f2d7'::uuid, 'content_match', 'ac05fc2aac0dc376e064d9364df6dc565dd2e11f5e049e95e83e0433728171e1', '6f787294d43ffa7017d6fa675ec0181f93ddb4953b23b2b8e91356b2bb646512')
  ) AS expected(item_id,item_type,payload_sha,key_sha) LOOP
    PERFORM 1 FROM public.csat_dcp_items d
     WHERE d.id=r.item_id AND d.kind='article' AND d.type=r.item_type
       AND d.ref_id='62fd54db-ce5d-479a-b897-f0732c0da664'::uuid
       AND encode(sha256(convert_to(d.payload::text,'UTF8')),'hex')=r.payload_sha
       AND encode(sha256(convert_to(d.answer_key::text,'UTF8')),'hex')=r.key_sha
     FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'DISHUP_ITEM_PREIMAGE_MISMATCH: %',r.item_id; END IF;
  END LOOP;
  PERFORM 1 FROM public.csat_source_eligibility e
   WHERE e.article_id='62fd54db-ce5d-479a-b897-f0732c0da664'::uuid
     AND e.policy_version=4
     AND e.source_updated_at='2026-09-07T14:03:29.569569+00:00'::timestamptz
     AND e.result->>'grade'='usable' AND e.result->'blockers'='[]'::jsonb
   FOR SHARE;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN RAISE EXCEPTION 'DISHUP_ELIGIBILITY_PREIMAGE_MISMATCH'; END IF;

  -- Recheck immediately before replacing this existing function.
  SELECT encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex'),
         encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
         to_jsonb(p) - 'prosrc' - 'prosqlbody'
    INTO v_def,v_src,v_meta FROM pg_catalog.pg_proc p
    WHERE p.oid=to_regprocedure('public.article_practice_availability()');
  IF v_def IS DISTINCT FROM '81ddb9a63d25b91b71d1d9d203153bcf6fd09e2f131a72743daca073e15f785d'
     OR v_src IS DISTINCT FROM '667004d7799f3593d715f564d2fe429750dc3051ee72074217d526d65d448218'
     OR v_meta IS DISTINCT FROM v_before->'article_practice_availability()' THEN
    RAISE EXCEPTION 'DISHUP_IMMEDIATE_FUNCTION_CAS_MISMATCH: article_practice_availability()';
  END IF;
  EXECUTE $exact_ddl_0$CREATE OR REPLACE FUNCTION public.article_practice_availability()
 RETURNS TABLE(article_id uuid, item_count integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH reviewed(item_id, item_type, article_id, body_sha, payload_sha, key_sha) AS (
    VALUES
      ('b69f287f-7d20-4770-8b88-8dfe0050ad0f'::uuid, 'title', '267ef969-2a3a-4dc9-b6b7-a85246df543f'::uuid, 'f6fce3159b15c2c0cb8c6795d5e6e51f02240eb3725d14f40601b119c195f1df', 'f00480d38a3a5042d7a70823886f193817d9d58114973b78b4cb3b89ccf9044d', '78594a08b016ccb1c269b79f6d01f8b2be856474379b0a3befa38fc85805cdb1'),
      ('b72011b0-91e1-46bc-bf35-d2ef20f1aaea'::uuid, 'topic', '267ef969-2a3a-4dc9-b6b7-a85246df543f'::uuid, 'f6fce3159b15c2c0cb8c6795d5e6e51f02240eb3725d14f40601b119c195f1df', '13c5414752828db377842a92afbd76674b5135e6df2fe18c91b56499b6aff4e2', '2b58349b5f86fbdd8466e71a6970ca4d7e63241aaeba0978bdd0cf1750e13817'),
      ('ee5a3e66-ee79-489f-b639-5a74c9b97a71'::uuid, 'title', '9c168596-028f-4517-a2f1-e97c942590a9'::uuid, '094e6793032672f3d8a4d9761841d8ff41303285a5eea0c4ef1ec67a9e0f4b3a', '2544914b779a736e3f2f8960d646d623cc07c0df6d594781c5363df61966ca01', '846c34400883a2fa747cde2cc7374ea29ba6466659b5e298c8c646b5e44d24df'),
      ('417b9e52-a732-40ab-ab07-973c14455533'::uuid, 'topic', '9c168596-028f-4517-a2f1-e97c942590a9'::uuid, '094e6793032672f3d8a4d9761841d8ff41303285a5eea0c4ef1ec67a9e0f4b3a', 'f26812fd074336ab898fe6e236b015b66575b4a19a12951bee7933b5f94412a0', '06f2e9b12f8c2f452ea27b2daade109d818d5f502b06d9d24998aa626dec86c7'),
      ('f236272e-e139-4a08-af64-dad4e59b76f5'::uuid, 'title', '9eb7e569-b9de-40ab-b45d-5e4eb1a77626'::uuid, '1bd1594063df20588d8ba9d2aecfb3187bed3659f5a3688ef5216f3481f54e13', 'e30e5724709c50215e46a9f7c840988cf6f8368a5a643d670970cd0cd540c4cd', 'd473f5382582ea6b11fa4ef0d383734d86e211970ed98fd9c056bec4de91747e'),
      ('6c9cc335-bbdc-4bd4-b1d4-465ce41ae6b7'::uuid, 'blank', '62fd54db-ce5d-479a-b897-f0732c0da664'::uuid, 'dc8c20437508bf8430ee039e731176fe9751680e1b14458472f0fdce74ffe4df', 'ca29d698885fe8d25f8da3e4e642456033541d3fb3ad5c7274018526632fcf5f', '6e63fcfb95955d65592629fd7cf63ee6c3885415ccf62499d14d56b561ddb1b7'),
      ('f48c06f0-fa00-4a1c-bd95-256836c0f2d7'::uuid, 'content_match', '62fd54db-ce5d-479a-b897-f0732c0da664'::uuid, 'dc8c20437508bf8430ee039e731176fe9751680e1b14458472f0fdce74ffe4df', 'ac05fc2aac0dc376e064d9364df6dc565dd2e11f5e049e95e83e0433728171e1', '6f787294d43ffa7017d6fa675ec0181f93ddb4953b23b2b8e91356b2bb646512')
  )
  SELECT r.article_id, count(*)::integer AS item_count
    FROM reviewed r
    JOIN public.csat_dcp_items d ON d.id = r.item_id
    JOIN public.library_articles a ON a.id = d.ref_id
   WHERE auth.uid() IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.user_profiles up
        WHERE up.user_id = auth.uid() AND up.status IN ('suspended', 'deleted'))
     AND d.ref_id = r.article_id
     AND d.kind = 'article'
     AND d.type = r.item_type
     AND a.status = 'published'
     AND a.copyright_safe_in_kr IS TRUE
     AND encode(sha256(convert_to(a.content, 'UTF8')), 'hex') = r.body_sha
     AND encode(sha256(convert_to(d.payload::text, 'UTF8')), 'hex') = r.payload_sha
     AND encode(sha256(convert_to(d.answer_key::text, 'UTF8')), 'hex') = r.key_sha
     AND public.csat_source_is_gradeable(d.ref_id)
   GROUP BY r.article_id
   ORDER BY r.article_id
$function$
$exact_ddl_0$;

  -- Recheck immediately before replacing this existing function.
  SELECT encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex'),
         encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
         to_jsonb(p) - 'prosrc' - 'prosqlbody'
    INTO v_def,v_src,v_meta FROM pg_catalog.pg_proc p
    WHERE p.oid=to_regprocedure('public.article_practice_items(uuid)');
  IF v_def IS DISTINCT FROM '9d3e484d446be8e6b5e816e18a607a087884722457eb0d5e73a8270ffdd4f5d2'
     OR v_src IS DISTINCT FROM 'c00faf242bbf99397cfb1660b29d53acd769c50482549513a6ed2fa82cf90f4e'
     OR v_meta IS DISTINCT FROM v_before->'article_practice_items(uuid)' THEN
    RAISE EXCEPTION 'DISHUP_IMMEDIATE_FUNCTION_CAS_MISMATCH: article_practice_items(uuid)';
  END IF;
  EXECUTE $exact_ddl_1$CREATE OR REPLACE FUNCTION public.article_practice_items(p_article_id uuid)
 RETURNS TABLE(id uuid, type text, paragraph_idx integer, payload jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH reviewed(item_id, item_type, article_id, body_sha, payload_sha, key_sha) AS (
    VALUES
      ('b69f287f-7d20-4770-8b88-8dfe0050ad0f'::uuid, 'title', '267ef969-2a3a-4dc9-b6b7-a85246df543f'::uuid, 'f6fce3159b15c2c0cb8c6795d5e6e51f02240eb3725d14f40601b119c195f1df', 'f00480d38a3a5042d7a70823886f193817d9d58114973b78b4cb3b89ccf9044d', '78594a08b016ccb1c269b79f6d01f8b2be856474379b0a3befa38fc85805cdb1'),
      ('b72011b0-91e1-46bc-bf35-d2ef20f1aaea'::uuid, 'topic', '267ef969-2a3a-4dc9-b6b7-a85246df543f'::uuid, 'f6fce3159b15c2c0cb8c6795d5e6e51f02240eb3725d14f40601b119c195f1df', '13c5414752828db377842a92afbd76674b5135e6df2fe18c91b56499b6aff4e2', '2b58349b5f86fbdd8466e71a6970ca4d7e63241aaeba0978bdd0cf1750e13817'),
      ('ee5a3e66-ee79-489f-b639-5a74c9b97a71'::uuid, 'title', '9c168596-028f-4517-a2f1-e97c942590a9'::uuid, '094e6793032672f3d8a4d9761841d8ff41303285a5eea0c4ef1ec67a9e0f4b3a', '2544914b779a736e3f2f8960d646d623cc07c0df6d594781c5363df61966ca01', '846c34400883a2fa747cde2cc7374ea29ba6466659b5e298c8c646b5e44d24df'),
      ('417b9e52-a732-40ab-ab07-973c14455533'::uuid, 'topic', '9c168596-028f-4517-a2f1-e97c942590a9'::uuid, '094e6793032672f3d8a4d9761841d8ff41303285a5eea0c4ef1ec67a9e0f4b3a', 'f26812fd074336ab898fe6e236b015b66575b4a19a12951bee7933b5f94412a0', '06f2e9b12f8c2f452ea27b2daade109d818d5f502b06d9d24998aa626dec86c7'),
      ('f236272e-e139-4a08-af64-dad4e59b76f5'::uuid, 'title', '9eb7e569-b9de-40ab-b45d-5e4eb1a77626'::uuid, '1bd1594063df20588d8ba9d2aecfb3187bed3659f5a3688ef5216f3481f54e13', 'e30e5724709c50215e46a9f7c840988cf6f8368a5a643d670970cd0cd540c4cd', 'd473f5382582ea6b11fa4ef0d383734d86e211970ed98fd9c056bec4de91747e'),
      ('6c9cc335-bbdc-4bd4-b1d4-465ce41ae6b7'::uuid, 'blank', '62fd54db-ce5d-479a-b897-f0732c0da664'::uuid, 'dc8c20437508bf8430ee039e731176fe9751680e1b14458472f0fdce74ffe4df', 'ca29d698885fe8d25f8da3e4e642456033541d3fb3ad5c7274018526632fcf5f', '6e63fcfb95955d65592629fd7cf63ee6c3885415ccf62499d14d56b561ddb1b7'),
      ('f48c06f0-fa00-4a1c-bd95-256836c0f2d7'::uuid, 'content_match', '62fd54db-ce5d-479a-b897-f0732c0da664'::uuid, 'dc8c20437508bf8430ee039e731176fe9751680e1b14458472f0fdce74ffe4df', 'ac05fc2aac0dc376e064d9364df6dc565dd2e11f5e049e95e83e0433728171e1', '6f787294d43ffa7017d6fa675ec0181f93ddb4953b23b2b8e91356b2bb646512')
  )
  SELECT d.id, d.type, d.paragraph_idx,
         jsonb_strip_nulls(jsonb_build_object(
           'passage', d.payload->'passage',
           'stem_ko', d.payload->'stem_ko',
           'choices', d.payload->'choices',
           'choice_language', d.payload->'choice_language'
         ))
    FROM reviewed r
    JOIN public.csat_dcp_items d ON d.id = r.item_id
    JOIN public.library_articles a ON a.id = d.ref_id
   WHERE auth.uid() IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.user_profiles up
        WHERE up.user_id = auth.uid() AND up.status IN ('suspended', 'deleted'))
     AND p_article_id = r.article_id
     AND d.ref_id = p_article_id
     AND d.kind = 'article'
     AND d.type = r.item_type
     AND a.status = 'published'
     AND a.copyright_safe_in_kr IS TRUE
     AND encode(sha256(convert_to(a.content, 'UTF8')), 'hex') = r.body_sha
     AND encode(sha256(convert_to(d.payload::text, 'UTF8')), 'hex') = r.payload_sha
     AND encode(sha256(convert_to(d.answer_key::text, 'UTF8')), 'hex') = r.key_sha
     AND public.csat_source_is_gradeable(d.ref_id)
   ORDER BY d.type, d.id
$function$
$exact_ddl_1$;

  FOR r IN SELECT * FROM (VALUES
      ('article_practice_availability()', '6305f6f5859efad899d55816bab826c0d1a5361fcc4e342813b710feac1a26c5', '14bf45f1f8dabc379cb0e3098d2cdf1022731f0bf4eef33523f72851e9e4845e', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, pg_temp"]'::jsonb),
      ('article_practice_items(uuid)', '767cdfb3a8f3eb68ed2cbd07f277498194dbc57164e07c2502cab65fe479af65', '3a8bf709af1c75feebe177ac2bfc9ddc28b69c62358542fc40106795a01c9d50', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, pg_temp"]'::jsonb),
      ('csat_source_is_eligible(uuid)', '30ba397b9e44382256705835a7b06fdf73f871df41b72691470f69d5d8f7991a', '25b66dcd32ad783fabd4a0a48690f5c589cefeef8c1cb562b783485bcc8c72e4', '["postgres=X/postgres","service_role=X/postgres"]'::jsonb, '["search_path=public"]'::jsonb),
      ('csat_source_is_gradeable(uuid)', '5060074193faa1299522a677c1c5d90876b70675a8bbc6f8e35bfdd96ad31c04', 'b177d5b61efc652024eb2e6b488b19a7e98b7c23500d49efd2925651a704819c', '["postgres=X/postgres","service_role=X/postgres"]'::jsonb, '["search_path=public"]'::jsonb),
      ('get_chapter_content(uuid)', 'ef5a50759e545c2aaa187018ad0205ffd79a6585be3d6e095f294d09e5df7311', '17bff846aa21d6dbb37eea1bd7d6ba1465dbaad057517f5114d081bd8780dd55', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, auth, extensions"]'::jsonb),
      ('grade_dcp_item(uuid,jsonb)', '145aacf90b921a57963816ef8fbca7defb8f96adbed3a2970969c7ca95d5a9ea', '7ff028fff95202281b3e2ef783075cee5e4d6273ef1db39b6336bd79b2e5d4e6', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public"]'::jsonb),
      ('is_admin_or_curator()', '17f1cd2610656733f872c82ef6416f0d544bd5ab546447845ceb0614fa8f3234', '65d343d2a330cf8efc7eca1254a40af4f2dc00ae1678f6dcd4dc74a89e75795b', '["postgres=X/postgres","service_role=X/postgres","anon=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, auth, pg_temp"]'::jsonb),
      ('submit_article_practice(uuid,uuid,uuid,integer)', 'eb42f324d196c0a958c8e0b78842605a25eaad88dd85bac0de5ad02f07db0302', '7c544e3db53cc0b503d301f9f415ce0b6e83d400773bdf0a9298b20ea7feafd3', '["postgres=X/postgres","service_role=X/postgres","authenticated=X/postgres"]'::jsonb, '["search_path=public, pg_temp"]'::jsonb)
  ) AS expected(signature,definition_sha,prosrc_sha,acl_json,config_json) LOOP
    SELECT encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex'),
           encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),
           to_jsonb(p) - 'prosrc' - 'prosqlbody'
      INTO v_def,v_src,v_meta
      FROM pg_catalog.pg_proc p WHERE p.oid=to_regprocedure('public.' || r.signature);
    IF NOT FOUND OR v_def IS DISTINCT FROM r.definition_sha
       OR v_src IS DISTINCT FROM r.prosrc_sha
       OR v_meta->'proacl' IS DISTINCT FROM r.acl_json
       OR v_meta->'proconfig' IS DISTINCT FROM r.config_json THEN
      RAISE EXCEPTION 'DISHUP_FUNCTION_POSTIMAGE_MISMATCH: %',r.signature;
    END IF;
    IF v_meta IS DISTINCT FROM v_before->r.signature THEN
      RAISE EXCEPTION 'DISHUP_FUNCTION_METADATA_CHANGED: %',r.signature;
    END IF;
  END LOOP;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'name',e.evtname,'event',e.evtevent,'enabled',e.evtenabled,
    'tags',e.evttags,'function_definition_sha256',
    encode(sha256(convert_to(pg_get_functiondef(e.evtfoid),'UTF8')),'hex')
  ) ORDER BY e.evtname),'[]'::jsonb) INTO v_events
  FROM pg_catalog.pg_event_trigger e
  WHERE e.evtenabled <> 'D' AND (e.evttags IS NULL OR
    e.evttags && ARRAY['CREATE FUNCTION','ALTER FUNCTION','CREATE OR REPLACE FUNCTION']::text[]);
  IF v_events IS DISTINCT FROM $event_expected$[{"name":"graphql_watch_ddl","event":"ddl_command_end","enabled":"O","tags":null,"function_definition_sha256":"0e461d6c599638cc70f1e14d4175b3f002709e08b55e27b16b7b17245e9f00b8"},{"name":"graphql_watch_drop","event":"sql_drop","enabled":"O","tags":null,"function_definition_sha256":"0e461d6c599638cc70f1e14d4175b3f002709e08b55e27b16b7b17245e9f00b8"},{"name":"issue_pg_graphql_access","event":"ddl_command_end","enabled":"O","tags":["CREATE FUNCTION"],"function_definition_sha256":"9ec845adab4ba00bbf7740458b6c4461094697023f0f7adc693b373e2ea54f68"},{"name":"pgrst_ddl_watch","event":"ddl_command_end","enabled":"O","tags":null,"function_definition_sha256":"2b4b5d702ddf70fbd1a05c9825f9f9016d5c0ef97dd3df5f5b012ea23d9b94b1"},{"name":"pgrst_drop_watch","event":"sql_drop","enabled":"O","tags":null,"function_definition_sha256":"3a2696133853e17a0456cbfbb233a03815f50895492143e84df983b558d76593"}]$event_expected$::jsonb THEN
    RAISE EXCEPTION 'DISHUP_EVENT_TRIGGER_PREIMAGE_MISMATCH';
  END IF;
  RAISE NOTICE 'DISHUP_APPLY_EXACT_POSTIMAGE_VERIFIED;2_FUNCTIONS;NO_ROW_DML;GRAPHQL_NEXTVAL_AND_PGRST_NOTIFY_EFFECTS_DISCLOSED';
END;
$dishup_apply$;
