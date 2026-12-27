-- 승인 마 되돌리기: 위에서 넣은 행만 지운다(이 스크립트가 만든 source_id 접두사 · 다른 manual 책은 건드리지 않는다). 데이터 삭제이므로 실행 전 따로 승인.
delete from library_books where source = 'manual' and source_id like 'own-island1-%' and curation_metadata->'own_story'->>'round' = 'play-open-books-r3';
-- Storage: book-reader-assets 의 own-stories/ 아래 190개 객체(uploads.json 목록)를 지운다.
