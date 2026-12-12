-- supabase/migrations/20261205250000_register_act1_migrations.sql
-- 승인 대기 — 본문 재실행 없음
-- 1막 마이그레이션 4건은 본문이 이미 적용돼 있으나 schema_migrations 에 버전 행이 없다.
-- 이 파일은 버전 행만 기록한다(본문 SQL 을 다시 실행하지 않는다). 이미 있으면 건너뛴다.
INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES
  ('20261205210000', 'curriculum_rungs_can_do_readiness'),
  ('20261205220000', 'segment_supply_age_band_audit'),
  ('20261205230000', 'word_set_learn_v'),
  ('20261205233000', 'funnel_events_curriculum')
ON CONFLICT (version) DO NOTHING;
