-- scripts/play/edition/isl12-e2/release.rollback.sql — dev 채널을 story-island-release@1 로 되돌린다(고치기만). @2 행은 불변 행이라 남는다(지우기는 따로 승인).
update public.play_bundle_releases set bundle_revision = '1'
 where channel = 'dev' and bundle_id = 'story-island-release' and bundle_revision = '2';
