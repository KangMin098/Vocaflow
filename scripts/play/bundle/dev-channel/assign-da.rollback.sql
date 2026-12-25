-- scripts/play/bundle/dev-channel/assign-da.rollback.sql
-- 5단계 되돌리기: 다 위치 지정 한 행을 지운다. 데이터 삭제(행 1개) — 내용을 밝혀 따로 명시 승인받는다.
-- 지우면 이 아이의 위치는 앞선 지정(4b4748fa-… sound-level-1 placement)으로 돌아간다. 그 사이 쌓인 학습 기록은 남는다.
delete from public.play_level_assignments
where id = '81a7ea95-e26e-408c-9ccf-cc7a4148083d' and child_id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381' and level_id = 'letter-level-1';
