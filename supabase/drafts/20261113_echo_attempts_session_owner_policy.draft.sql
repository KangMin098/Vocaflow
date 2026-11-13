-- supabase/drafts/20261113_echo_attempts_session_owner_policy.draft.sql
-- DRAFT — 적용하지 않음(사용자 승인 필요). 독립 리뷰 P2-4: 시도 행이 남의 세션을 가리킬 수 없게 한다.
-- 현행 정책 "own attempts"(ALL, user_id = auth.uid()) 은 session_id 의 소유를 보지 않는다.
drop policy if exists "own attempts" on public.echo_match_attempts;
create policy "own attempts" on public.echo_match_attempts
  for all
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.echo_match_sessions s
       where s.id = echo_match_attempts.session_id and s.user_id = (select auth.uid())
    )
  );
-- 복구:
-- drop policy if exists "own attempts" on public.echo_match_attempts;
-- create policy "own attempts" on public.echo_match_attempts for all
--   using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
