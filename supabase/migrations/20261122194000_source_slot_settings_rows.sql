-- supabase/migrations/20261122194000_source_slot_settings_rows.sql
-- 작업 S · 화면 계약 정렬: admin_source_slot_settings() 의 반환을 (key, value, updated_at) 행 목록으로 바꾼다.
-- 반환형이 바뀌어 함수만 다시 만든다(같은 날 만든 함수 · 아직 쓰는 곳 없음 · 표 · 행은 그대로).
drop function if exists public.admin_source_slot_settings();
create function public.admin_source_slot_settings()
returns table(key text, value jsonb, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin_or_curator() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select s.key, s.value, s.updated_at from public.source_slot_settings s order by s.key;
end $$;
revoke all on function public.admin_source_slot_settings() from public, anon;
grant execute on function public.admin_source_slot_settings() to authenticated;
