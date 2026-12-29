-- docs/vocaflow-2.0/play-approval/r28/play-story-anim-bucket.sql
-- Play 「보는 이야기」 mp4 버킷(28차 계획 · 승인 전 적용 금지). 대상: 개발 DB jajenrevcbmrpaliomxv.
-- 공개 버킷이라 공개 주소 읽기에는 정책이 필요 없다. 쓰기(올리기)는 서비스 역할만 — RLS 를 우회하는 그 키로만 올린다.
-- 앞 검사: select count(*) from storage.buckets where id = 'play-story-anim';  → 0
-- 뒤 검사: select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'play-story-anim';
--          → play-story-anim | true | 10485760 | {video/mp4}
-- 되돌리기는 SQL 이 아니다: (가) 앱 env PLAY_STORY_VIDEO_BASE 를 지운다(즉시 · 손실 없음).
--   (나) 객체 지우기 · (다) 버킷 지우기는 Storage API 로 한다(삭제 · 따로 명시 승인).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('play-story-anim', 'play-story-anim', true, 10485760, array['video/mp4'])
on conflict (id) do nothing;
