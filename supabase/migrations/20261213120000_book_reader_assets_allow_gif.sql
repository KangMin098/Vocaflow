-- supabase/migrations/20261213120000_book_reader_assets_allow_gif.sql
-- 그림책 쪽 그림 보관 버킷이 GIF 를 거부해 StoryWeaver 5권이 failed 로 멈췄다
-- (「삽화 업로드 실패(... .gif): mime type image/gif is not supported」, 2026-12-08).
-- archiveBookImages 는 gif 를 인식하므로 버킷 허용 목록에 image/gif 만 더한다. 삭제 없음.
-- 되돌리기: update storage.buckets set allowed_mime_types = array['image/webp','image/jpeg','image/png'] where id = 'book-reader-assets';
update storage.buckets
   set allowed_mime_types = array['image/webp','image/jpeg','image/png','image/gif']
 where id = 'book-reader-assets';
