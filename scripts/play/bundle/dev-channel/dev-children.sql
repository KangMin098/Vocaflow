-- scripts/play/bundle/dev-channel/dev-children.sql
-- 승인 바 4단계(개발 아이 명단): 개발 아이 한 명을 dev 채널 명단에 넣는다. 이 아이만 dev 꾸러미(letter-island-release@1)를 쓴다.
-- 전제: functions.sql(명단 표) · release.sql(dev 행) 적용 뒤. 다른 아이·default 행·학습 기록은 바꾸지 않는다.
-- 되돌리기: dev-children.rollback.sql(이 한 행 삭제 = 데이터 삭제 · 따로 승인).
insert into public.play_dev_channel_children (child_id, note)
values ('eae65f0b-c39d-4b0b-81b7-27dbfbcf2381', 'letter-island dev channel (island 2 dev open)')
on conflict (child_id) do nothing;
