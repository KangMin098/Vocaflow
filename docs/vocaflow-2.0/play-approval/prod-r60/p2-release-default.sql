-- docs/vocaflow-2.0/play-approval/prod-r60/p2-release-default.sql
-- 운영 · 미실행 · 승인 대기. 운영 default 채널을 story-island-release@2(판 isl12-e2)로 옮긴다.
-- 조건: 지금 default 가 colors-race-01-release@1 이고, @2 행이 같은 manifest sha 로 이미 들어 있을 때만. 아니면 0행.
update public.play_bundle_releases r
   set bundle_id = 'story-island-release', bundle_revision = '2'
 where r.channel = 'default'
   and r.bundle_id = 'colors-race-01-release' and r.bundle_revision = '1'
   and exists (select 1 from public.play_content_bundles b
                where b.id = 'story-island-release' and b.revision = '2'
                  and b.manifest_sha256 = 'e0df7d6398276917e1749ccde46d991d55717c98b3676f2535bc16c088222d7a');
