-- scripts/play/bundle/dev-channel/m7-15-record-migration.sql — M7 #15(2026-12-27 사용자 승인): 이미 적용된 20261221100000 을 기록만 한다
insert into supabase_migrations.schema_migrations(version, name) values ('20261221100000', 'play_method_alignment') on conflict (version) do nothing;
