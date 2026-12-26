-- 승인 바 되돌리기: dev 채널 행을 지우고(운영 default 그대로) 제약을 원래대로. 꾸러미 행 삭제는 따로 승인(데이터 삭제).
delete from public.play_bundle_releases where channel = 'dev';
alter table public.play_bundle_releases drop constraint play_bundle_releases_channel_check;
alter table public.play_bundle_releases add constraint play_bundle_releases_channel_check check (channel = 'default');
