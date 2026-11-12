# 2026-11-12 적용 마이그레이션 독립 검토 (ai_review · codex)

- 검토자: Codex CLI(`codex exec -s workspace-write`, 비 git 폴더 `D:/workspace/vf-migration-review-20261112`) · 제작 세션과 분리 · ai_review/ai_model 기록이며 human review 아님
- 대상: 마이그레이션 5(20261112031715·120000·130000·140000·150000) + 데이터 SQL 4(article-eligibility-refresh · lineage-backfill · lineage-underivable-markers · r0core-account-cleanup) + 읽기 전용 라이브 덤프(함수 본문·ACL·RLS·트리거·인덱스)
- 결과: P0 1 · P1 6 · P2 1 · 파일/라이브 정의 드리프트 0. 원본 JSON: `migration-review-codex-20261112.json`
- 수정은 적용하지 않음(읽기 전용 검토)

| ID | 심각도 | 위치 | 요지 |
|---|---|---|---|
| F1 | P0 | live ACL | anon/authenticated 의 TRUNCATE 테이블 권한(RLS 우회 전체 삭제). 오늘 마이그레이션이 만든 것이 아닌 기존 Supabase 기본 grant — 별도 승인 DB 작업으로 회수 검토 |
| F2 | P1 | article-eligibility-refresh-20261112.sql:52 | 복구 SQL 이 freshness 트리거에 거부되어 실행 불가 |
| F3 | P1 | 20261112150000_lineage_forward_required.sql:30 | `underivable` 표식이 신규 INSERT 에도 예외로 통과 |
| F4 | P1 | lineage-backfill-20261112.sql:77 | 복구가 후속 underivable 표식까지 삭제 |
| F5 | P1 | 20261112150000_lineage_forward_required.sql:241 | publish_article_word_set 이 cap 0/NULL 에서 빈 단어장 공개 |
| F6 | P1 | 20261112120000_funnel_events_client_event_id.sql:68 | dedup 뷰가 서로 다른 client_event_id 이벤트까지 합침 |
| F7 | P2 | 20261112120000_funnel_events_client_event_id.sql:38 | SECURITY DEFINER 의 비한정 관계명 + search_path 에 pg_temp 미명시 |
| F8 | P1 | 20261112150000_lineage_forward_required.sql:105 | `DROP TABLE IF EXISTS _sel` 이 동명 영구 테이블을 지울 수 있음 → `pg_temp._sel` 로 한정 |
