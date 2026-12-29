-- docs/vocaflow-2.0/play-approval/prod-r60/p2-release-default.rollback.sql
-- 운영 · 미실행 · 승인 대기. p2 되돌리기 — default 를 colors-race-01-release@1 로. 고치기만 · 지우기 0.
update public.play_bundle_releases
   set bundle_id = 'colors-race-01-release', bundle_revision = '1'
 where channel = 'default' and bundle_id = 'story-island-release' and bundle_revision = '2';
