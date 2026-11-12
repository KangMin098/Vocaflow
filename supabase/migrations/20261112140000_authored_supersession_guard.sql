-- supabase/migrations/20261112140000_authored_supersession_guard.sql
-- R0 Cycle 5 — 대체된 저작 문항 ref 의 DB 이중 방어(2026-11-12 사용자 승인 · 적용은 팀 리드).
-- 지금까지 대체(v4.2 authored:r5-cm-teach-1 → v4.3 authored:r5-cm-teach-1-v43)는 TS 쪽
--   (knowledge/authored/authored-items.ts SUPERSEDED_AUTHORED_REFS · authoredStock 후보 제외)만 막았다.
--   승인된 옛 판본의 자격 · 승인 id 로 workspace_delivery_record 를 직접 부르면 SQL 은 받아들였다.
-- 변경:
--   1. public.authored_item_supersession(ref → superseded_by) — DB 쪽 대체 정본. 행 1개(teach-1 → teach-1-v43).
--      RLS 켜고 정책 없음 · anon/authenticated 권한 회수 — security definer 함수만 읽는다.
--   2. workspace_delivery_record 를 한 겹 더 감싼다(기존 정의 → workspace_delivery_record_pre_supersession).
--      authored_item 자격의 artifact_ref 가 대체 표에 있으면 'delivery: authored ref superseded' 로 거절한다.
--      같은 사용자 · 같은 요청 키의 기존 납품 재전송은 아래 함수의 멱등 판정으로 넘긴다(이미 받은 결과는 그대로).
--      시그니처 · security definer · search_path · 권한(public/anon 회수, authenticated 실행)은 기존과 같다.
--   기존 납품 행 · 대체되지 않은 문항의 동작은 바뀌지 않는다. 데이터 삭제 없음.
-- 롤백(이 순서로):
--   drop function public.workspace_delivery_record(uuid,uuid,uuid,uuid,uuid);
--   alter function public.workspace_delivery_record_pre_supersession(uuid,uuid,uuid,uuid,uuid) rename to workspace_delivery_record;
--   revoke all on function public.workspace_delivery_record(uuid,uuid,uuid,uuid,uuid) from public, anon;
--   grant execute on function public.workspace_delivery_record(uuid,uuid,uuid,uuid,uuid) to authenticated;
--   drop table public.authored_item_supersession;

create table public.authored_item_supersession (
  ref text primary key check (ref ~ '^authored:[a-z0-9][a-z0-9.-]{2,80}$'),
  superseded_by text not null check (superseded_by ~ '^authored:[a-z0-9][a-z0-9.-]{2,80}$'),
  reason text not null,
  created_at timestamptz not null default now(),
  check (ref <> superseded_by)
);
alter table public.authored_item_supersession enable row level security;
revoke all on table public.authored_item_supersession from public, anon, authenticated;

insert into public.authored_item_supersession (ref, superseded_by, reason) values
  ('authored:r5-cm-teach-1', 'authored:r5-cm-teach-1-v43', 'R5 v4.3 teach-1 replaces v4.2 (SUPERSEDED_AUTHORED_REFS)');

alter function public.workspace_delivery_record(uuid, uuid, uuid, uuid, uuid) rename to workspace_delivery_record_pre_supersession;
revoke all on function public.workspace_delivery_record_pre_supersession(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;
create function public.workspace_delivery_record(p_line uuid, p_order uuid, p_qualification uuid, p_approval uuid, p_request_key uuid)
returns uuid language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if exists (select 1 from content_qualification q join authored_item_supersession s on s.ref = q.artifact_ref
              where q.id = p_qualification and q.artifact_kind = 'authored_item')
     and not exists (select 1 from workspace_content_delivery w where w.request_key = p_request_key and w.user_id = auth.uid()) then
    raise exception 'delivery: authored ref superseded';
  end if;
  return public.workspace_delivery_record_pre_supersession(p_line, p_order, p_qualification, p_approval, p_request_key);
end $$;
revoke all on function public.workspace_delivery_record(uuid, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.workspace_delivery_record(uuid, uuid, uuid, uuid, uuid) to authenticated;
