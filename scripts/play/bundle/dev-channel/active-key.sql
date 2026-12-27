-- scripts/play/bundle/dev-channel/active-key.sql
-- play_active_manifest 와 같은 고르기(같은 WHERE · ORDER)로 꾸러미 열쇠(id · revision)만 돌려준다.
-- 화면이 7.5 MB 꾸러미 본문을 요청마다 받다가 statement timeout(57014)에 걸려서 만든 가벼운 짝(55차). 쓰기 함수들은 그대로 play_active_manifest 를 쓴다.
-- 되돌리기: active-key.rollback.sql(함수 DROP — 삭제라 따로 승인). 앱은 이 함수가 없으면(PGRST202) 옛 RPC 로 돌아간다.
BEGIN;
CREATE OR REPLACE FUNCTION public.play_active_bundle_key(p_child uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
SELECT jsonb_build_object('id', b.id, 'revision', b.revision)
FROM public.play_bundle_releases r
JOIN public.play_content_bundles b ON b.id=r.bundle_id AND b.revision=r.bundle_revision
WHERE r.channel='default'
   OR (r.channel='dev' AND EXISTS(SELECT 1 FROM public.play_dev_channel_children d WHERE d.child_id=p_child))
ORDER BY (r.channel='dev') DESC
LIMIT 1
$function$;
REVOKE ALL ON FUNCTION public.play_active_bundle_key(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.play_active_bundle_key(uuid) TO service_role;
COMMIT;
