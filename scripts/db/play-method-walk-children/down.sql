-- scripts/db/play-method-walk-children/down.sql
-- 되돌리기: 검사 아이 셋과 걷기 중 생긴 그 아이들의 기록을 지운다(데이터 삭제 — 실행 때 별도 명시 승인).
-- 대부분의 참조가 ON DELETE NO ACTION 이라 참조 표의 행을 먼저 지운다. 참조 표·칸은 pg_constraint 에서 읽는다(표가 늘어도 빠지지 않게).
do $$
declare
  r record;
  ids uuid[];
begin
  select array_agg(id) into ids from public.kids_child_profiles
   where guardian_id = '4820844c-7887-4209-9d0f-e66be804a8c5' and display_name like '검사2차-%';
  if ids is null then return; end if;
  for r in
    select c.conrelid::regclass as tbl, a.attname as col
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.confrelid = 'public.kids_child_profiles'::regclass and c.contype = 'f'
  loop
    execute format('delete from %s where %I = any($1)', r.tbl, r.col) using ids;
  end loop;
  delete from public.kids_child_profiles where id = any(ids);
end $$;
