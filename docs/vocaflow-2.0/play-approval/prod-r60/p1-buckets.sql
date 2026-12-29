-- docs/vocaflow-2.0/play-approval/prod-r60/p1-buckets.sql
-- 운영 · 미실행 · 승인 대기. 대상: 운영 프로젝트(개발 jajenrevcbmrpaliomxv 아님).
-- Play 버킷 셋을 개발과 같은 설정으로 만든다. 이미 있으면 건드리지 않는다.
-- 앞 검사: select id, public, file_size_limit, allowed_mime_types from storage.buckets where id in ('play-book-audio','play-story-anim','book-reader-assets');
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('play-book-audio', 'play-book-audio', true, 10485760, array['audio/mpeg','audio/mp4','audio/ogg','audio/webm','audio/wav']),
  ('play-story-anim', 'play-story-anim', true, 10485760, array['video/mp4']),
  ('book-reader-assets', 'book-reader-assets', true, 5000000, array['image/webp','image/jpeg','image/png','image/gif'])
on conflict (id) do nothing;
