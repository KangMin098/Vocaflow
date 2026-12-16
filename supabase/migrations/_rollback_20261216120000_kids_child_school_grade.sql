-- supabase/migrations/_rollback_20261216120000_kids_child_school_grade.sql
alter table public.kids_child_profiles drop column if exists school_grade;
