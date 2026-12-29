-- docs/vocaflow-2.0/play-approval/prod-r60/p3-revoke.sql
-- 운영 · 미실행 · 승인 대기 · 막힘: 앱이 아래 네 표 쓰기를 RPC 로 옮긴 뒤에만(M7 13).
-- authenticated 의 직접 쓰기 · 기타 권한을 거둔다. 읽기(SELECT)와 RLS 정책은 그대로.
revoke insert, update, delete on public.kids_course_progress from authenticated;
revoke insert, update on public.kids_play_hub_state from authenticated;
revoke insert, update, delete on public.play_guide_moments from authenticated;
revoke insert on public.play_output_confirmations from authenticated;
revoke references, trigger on public.kids_child_profiles, public.kids_course_progress, public.kids_play_hub_state,
  public.play_book_reads, public.play_guide_moments, public.play_output_confirmations, public.play_unit_checks from authenticated;
