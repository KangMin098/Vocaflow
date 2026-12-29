-- scripts/play/bundle/dev-channel/assign-da.sql
-- 승인 바 5단계(다 위치): 앱의 setPlayLevel(child, 'letter-level-1', 81a7ea95-e26e-408c-9ccf-cc7a4148083d) 과 같은 DB 길.
-- 앱 길: expansion-actions.ts setPlayLevel -> write() -> service.rpc('play_expansion_write', {p_guardian, p_child, p_operation:'level', p_key, p_request}).
-- 함수는 auth.role()='service_role' 만 받는다 -> 이 트랜잭션 안에서만 request.jwt.claims 의 role 을 service_role 로 둔다(set_config 지역값).
-- 함수가 하는 일: 아이 소유 확인 -> play_active_manifest(아이) 에서 letter-level-1 찾기 -> 첫 유닛 i2-l06-u1 의 첫 코스 ordinal(155)로
--   play_level_assignments 한 행(source 'guardian') 넣기. 학습 기록·영수증·숙달·FSRS 는 바꾸지 않는다. 같은 request id 로 다시 부르면 넣지 않는다.
-- 전제: ddl · functions · release(dev 행) · dev-children 적용 뒤. 아니면 처음 검사에서 멈춘다.
-- 되돌리기: assign-da.rollback.sql(이 한 행 삭제 = 데이터 삭제 · 따로 승인).
begin;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
do $pre$
begin
  if not exists (select 1 from public.kids_child_profiles where id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381' and guardian_id = '4820844c-7887-4209-9d0f-e66be804a8c5') then
    raise exception 'child/guardian mismatch';
  end if;
  if not exists (select 1 from public.play_dev_channel_children where child_id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381') then
    raise exception 'dev channel child required';
  end if;
  if not exists (select 1 from public.play_bundle_releases where channel = 'dev' and bundle_id = 'letter-island-release' and bundle_revision = '1') then
    raise exception 'dev release letter-island-release@1 required';
  end if;
  if (public.play_active_manifest('eae65f0b-c39d-4b0b-81b7-27dbfbcf2381') ->> 'id') is distinct from 'letter-island-release' then
    raise exception 'active manifest is not letter-island-release';
  end if;
end $pre$;
select public.play_expansion_write('4820844c-7887-4209-9d0f-e66be804a8c5'::uuid, 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381'::uuid, 'level', 'letter-level-1', '81a7ea95-e26e-408c-9ccf-cc7a4148083d'::uuid);
do $post$
begin
  if not exists (select 1 from public.play_level_assignments where id = '81a7ea95-e26e-408c-9ccf-cc7a4148083d' and child_id = 'eae65f0b-c39d-4b0b-81b7-27dbfbcf2381' and level_id = 'letter-level-1' and source = 'guardian' and start_ordinal = 155) then
    raise exception 'level assignment not written as expected';
  end if;
end $post$;
commit;
