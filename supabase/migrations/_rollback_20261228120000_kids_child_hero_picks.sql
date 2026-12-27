-- supabase/migrations/_rollback_20261228120000_kids_child_hero_picks.sql
-- 되돌림: 칸을 지운다(그 칸에 들어간 고른 주인공 값이 함께 사라진다 — 기기 저장은 그대로).
alter table public.kids_child_profiles drop column if exists hero_picks;
