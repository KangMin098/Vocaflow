-- 11차 되돌리기: 위에서 넣은 행만 지운다(source_id 접두사 + round). 데이터 삭제이므로 실행 전 따로 승인.
delete from library_books where source = 'manual' and source_id like 'own-unitfit2-%' and curation_metadata->'own_story'->>'round' = 'play-open-books-r11';
-- Storage: book-reader-assets 의 own-stories/unit-fit2-*/ 아래 231개 객체(uploads.json 목록)를 지운다.
