-- docs/vocaflow-2.0/play-approval/prod-r60/p3-revoke.rollback.sql
-- 운영 · 미실행 · 승인 대기. p3 되돌리기 — 거둔 권한을 그대로 돌려준다.
grant insert, update, delete on public.kids_course_progress to authenticated;
grant insert, update on public.kids_play_hub_state to authenticated;
grant insert, update, delete on public.play_guide_moments to authenticated;
grant insert on public.play_output_confirmations to authenticated;
grant references, trigger on public.kids_child_profiles, public.kids_course_progress, public.kids_play_hub_state,
  public.play_book_reads, public.play_guide_moments, public.play_output_confirmations, public.play_unit_checks to authenticated;
