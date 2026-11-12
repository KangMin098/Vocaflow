-- Supabase advisor CRITICAL: public.textbook_shelf_stats_meta RLS 꺼짐.
-- 현황(2026-11-12 조회): 1행(id boolean, refreshed_at) · anon/authenticated 권한 0(20260831090000 에서 REVOKE ALL) · SECURITY DEFINER 함수(갱신·조회)만 접근.
-- 조치: RLS 켜기(정책 없음 — 소유자 정의 함수는 RLS 를 거치지 않아 기존 동작 불변). 되돌리기: alter table ... disable row level security;
alter table public.textbook_shelf_stats_meta enable row level security;
