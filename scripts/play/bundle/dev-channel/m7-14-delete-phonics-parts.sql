-- scripts/play/bundle/dev-channel/m7-14-delete-phonics-parts.sql — M7 #14(2026-12-27 사용자 승인): 섬 3 꾸러미 올림 조각 4행만 지운다
delete from public.play_bundle_upload_parts where bundle_id = 'phonics-island-release' and bundle_revision = '1' and part between 1 and 4;
