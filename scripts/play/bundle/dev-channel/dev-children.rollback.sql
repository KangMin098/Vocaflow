-- scripts/play/bundle/dev-channel/dev-children.rollback.sql
-- 4단계 되돌리기: 개발 아이 한 명을 명단에서 뺀다. 데이터 삭제(행 1개) — 내용을 밝혀 따로 명시 승인받는다.
-- 주의: 이 아이가 섬 2(ordinal 155 이상)를 시작했으면 default 꾸러미에 그 코스가 없어 쓰기 함수가 막을 수 있다. assign-da 를 먼저 되돌린다.
delete from public.play_dev_channel_children where child_id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381';
