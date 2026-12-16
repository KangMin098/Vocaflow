-- supabase/migrations/20261216130000_kids_set_child_grade_rpc.sql
-- 보호자가 자기 아이의 학년만 바꾸는 함수(kids_child_profiles 에 보호자 쓰기 정책이 없으므로). 2026-12-16 사용자 승인·적용.
create or replace function public.set_kids_child_grade(p_child uuid, p_grade smallint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_grade is not null and (p_grade < 0 or p_grade > 12) then raise exception 'bad grade'; end if;
  update public.kids_child_profiles set school_grade = p_grade
   where id = p_child and guardian_id = auth.uid();
  if not found then raise exception 'not owner'; end if;
end $$;
revoke all on function public.set_kids_child_grade(uuid, smallint) from public, anon;
grant execute on function public.set_kids_child_grade(uuid, smallint) to authenticated;
