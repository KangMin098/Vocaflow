-- supabase/migrations/_rollback_20261212120000_kids_play_hub_state.sql
-- 복구용(적용하지 않는다): 서버에 둔 성장 허브 상태를 지운다 — 데이터 삭제이므로 실행 전 별도 명시 승인 필요.
-- 기기의 localStorage 사본은 남으므로 아이 화면은 기기별 저장으로 돌아간다.
DROP TRIGGER IF EXISTS kids_play_hub_step ON public.kids_play_hub_state;
DROP FUNCTION IF EXISTS public.kids_play_hub_step();
DROP TABLE IF EXISTS public.kids_play_hub_state;
