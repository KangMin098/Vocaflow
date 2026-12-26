-- 승인 바 1단계(DDL): play_bundle_releases 에 개발 전용 채널 'dev' 를 허락한다. 운영 'default' 행·값은 그대로.
alter table public.play_bundle_releases drop constraint play_bundle_releases_channel_check;
alter table public.play_bundle_releases add constraint play_bundle_releases_channel_check check (channel in ('default', 'dev'));
