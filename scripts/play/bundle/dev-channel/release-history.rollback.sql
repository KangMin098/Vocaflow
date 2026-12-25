-- scripts/play/bundle/dev-channel/release-history.rollback.sql
-- 2b단계 되돌리기: 출시 이력 트리거·함수·표를 지운다. 표 DROP = 이력 데이터 삭제 — 내용을 밝혀 따로 명시 승인받는다.
-- 지운 이력은 되살릴 수 없다(다시 적용하면 그때의 출시 행으로 새로 백필된다 — 그 사이 dev 행이 지워졌다면 그 꾸러미의 dev 이력은 없다).
-- 앱은 표가 없으면 옛 규칙(지금 dev 행 · created_by)으로 돌아간다. play_bundle_releases 의 행·제약은 바꾸지 않는다.
begin;
drop trigger play_bundle_release_log_write on public.play_bundle_releases;
drop table public.play_bundle_release_log;
drop function public.play_bundle_release_log_write();
drop function public.play_bundle_release_log_append_only();
commit;
