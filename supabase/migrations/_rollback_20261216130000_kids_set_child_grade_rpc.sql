-- supabase/migrations/_rollback_20261216130000_kids_set_child_grade_rpc.sql
drop function if exists public.set_kids_child_grade(uuid, smallint);
