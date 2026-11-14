-- supabase/migrations/20261114150000_csat_item_response_stats_server_only.sql
-- 응시자 정답률 표를 서버 전용으로(2026-11-14 사용자 승인 · 개발 DB 한정).
-- 대상: public.csat_item_response_stats (데이터 변경 없음)
-- 영향: authenticated 역할의 직접 SELECT 차단. service_role(서버 로더 lib/csat/diagnosis/record-summary.ts)은 RLS 를 우회하므로 영향 없음.
-- 근거: 선택률·정답률은 서버가 정렬·주 오답 지정에만 쓰고 학습자에게 숫자를 보내지 않는다(권리 결정 전).
-- 복구:
--   grant select on public.csat_item_response_stats to authenticated;
--   create policy csat_item_response_stats_read on public.csat_item_response_stats for select to authenticated using (true);

drop policy if exists csat_item_response_stats_read on public.csat_item_response_stats;
revoke select on public.csat_item_response_stats from authenticated;
