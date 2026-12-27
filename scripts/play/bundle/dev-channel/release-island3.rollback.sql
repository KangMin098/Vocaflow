-- scripts/play/bundle/dev-channel/release-island3.rollback.sql
-- 섬 3 개발 출시 되돌리기: dev 채널을 섬 2 꾸러미(letter-island-release@1)로 되돌린다. 고치기만(삭제 없음).
-- phonics-island-release@1 꾸러미 행은 바뀌지 않는 행이라 그대로 둔다(지우기는 따로 승인).
update public.play_bundle_releases
   set bundle_id = 'letter-island-release', bundle_revision = '1'
 where channel = 'dev' and bundle_id = 'phonics-island-release' and bundle_revision = '1';
