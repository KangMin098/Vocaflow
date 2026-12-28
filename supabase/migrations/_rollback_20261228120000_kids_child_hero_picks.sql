-- supabase/migrations/_rollback_20261228120000_kids_child_hero_picks.sql
-- 되돌림(삭제 — 별도 명시 승인 필요): 함수와 칸을 지운다. 그 칸의 값이 함께 사라진다(기기 저장은 그대로).
-- 지우지 않고 멈추는 길(상시 승인 안): 앱의 서버 동기화를 끄면 칸은 남고 읽거나 쓰지 않는다.
drop function if exists public.set_kids_child_hero_picks(uuid, jsonb);
alter table public.kids_child_profiles drop column if exists hero_picks;
