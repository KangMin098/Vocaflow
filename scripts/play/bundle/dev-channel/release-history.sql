-- scripts/play/bundle/dev-channel/release-history.sql
-- 승인 바 2b단계(출시 이력): play_bundle_releases 는 채널당 지금 한 행뿐이라 「default 였던 적」을 알 수 없다.
-- 출시 행이 들어가거나 바뀔 때마다 (채널, 꾸러미 id, 개정) 을 덧붙이기만 하는 이력 표에 남긴다.
-- 앱(bundle-server.ts)은 default history 에서 「dev 로 나간 적이 있고 · default 로 나간 적이 없고 · 지금 default 가 아닌」 꾸러미만 뺀다.
-- dev 행을 rollback.sql 로 지워도 이력의 dev 행은 남으므로 그 꾸러미는 계속 빠진다.
-- 순서: functions(2) 뒤 · release(3) 앞 — 그래야 dev 출시 INSERT 가 트리거로 이력에 남는다. ddl(1) 과는 무관.
-- 백필(이 파일 안): 지금 출시 행 전부(그 채널 그대로) + 나머지 꾸러미를 예전 default 로(legacy).
--   예외 = 지금 dev 가 가리키고 · 지금 default 가 아니고 · created_by 가 빈 꾸러미(앱의 옛 규칙과 같음 — release 뒤에 적용할 때만 생김).
--   ddl 전에는 channel CHECK 가 'default' 만 허락했으므로 출시 행이 가리켰던 꾸러미는 모두 default 였다.
-- 권한: RLS 켬 · 정책 없음 · PUBLIC/anon/authenticated/service_role 쓰기 없음 · service_role SELECT 만(play_dev_channel_children 과 같은 틀).
--   쓰기는 SECURITY DEFINER 트리거 함수만. UPDATE·DELETE 는 트리거가 막는다(덧붙이기 전용).
-- 되돌리기: release-history.rollback.sql(표 DROP = 이력 데이터 삭제 · 따로 명시 승인).
begin;
create table public.play_bundle_release_log (
  id bigint generated always as identity primary key,
  channel text not null check (char_length(channel) between 1 and 40),
  bundle_id text not null,
  bundle_revision text not null,
  source text not null check (source in ('trigger', 'backfill')),
  logged_at timestamptz not null default clock_timestamp(),
  foreign key (bundle_id, bundle_revision) references public.play_content_bundles(id, revision)
);
create index play_bundle_release_log_bundle on public.play_bundle_release_log (bundle_id, bundle_revision);
alter table public.play_bundle_release_log enable row level security;
revoke all on public.play_bundle_release_log from public, anon, authenticated, service_role;
grant select on public.play_bundle_release_log to service_role;

-- 백필 1: 지금 출시 행 전부(채널 그대로)
insert into public.play_bundle_release_log (channel, bundle_id, bundle_revision, source)
select r.channel, r.bundle_id, r.bundle_revision, 'backfill'
from public.play_bundle_releases r
order by (r.channel = 'default') desc, r.channel;

-- 백필 2: 나머지 꾸러미 = 예전 default(legacy). dev 전용(옛 규칙)은 넣지 않는다.
insert into public.play_bundle_release_log (channel, bundle_id, bundle_revision, source, logged_at)
select 'default', b.id, b.revision, 'backfill', b.published_at
from public.play_content_bundles b
where not exists (
    select 1 from public.play_bundle_release_log l
    where l.channel = 'default' and l.bundle_id = b.id and l.bundle_revision = b.revision)
  and (b.created_by is not null or not exists (
    select 1 from public.play_bundle_releases r
    where r.channel <> 'default' and r.bundle_id = b.id and r.bundle_revision = b.revision))
order by b.published_at, b.id, b.revision;

create function public.play_bundle_release_log_write() returns trigger language plpgsql security definer set search_path = pg_catalog, public as $function$
begin
  insert into public.play_bundle_release_log (channel, bundle_id, bundle_revision, source)
  values (new.channel, new.bundle_id, new.bundle_revision, 'trigger');
  return null;
end
$function$;
revoke all on function public.play_bundle_release_log_write() from public, anon, authenticated;

create function public.play_bundle_release_log_append_only() returns trigger language plpgsql set search_path = pg_catalog, public as $function$
begin
  raise exception 'play_bundle_release_log is append-only';
end
$function$;
revoke all on function public.play_bundle_release_log_append_only() from public, anon, authenticated;

create trigger play_bundle_release_log_write after insert or update on public.play_bundle_releases
for each row execute function public.play_bundle_release_log_write();
create trigger play_bundle_release_log_append_only before update or delete on public.play_bundle_release_log
for each row execute function public.play_bundle_release_log_append_only();

do $check$
begin
  if exists (
    select 1 from public.play_bundle_releases r
    where r.channel = 'default' and not exists (
      select 1 from public.play_bundle_release_log l
      where l.channel = 'default' and l.bundle_id = r.bundle_id and l.bundle_revision = r.bundle_revision)) then
    raise exception 'current default release is not logged as default';
  end if;
  if exists (
    select 1 from public.play_content_bundles b
    where not exists (select 1 from public.play_bundle_release_log l where l.bundle_id = b.id and l.bundle_revision = b.revision)) then
    raise exception 'a bundle has no release log row';
  end if;
end $check$;
commit;
