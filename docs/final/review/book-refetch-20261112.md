# 발행 도서 원문 재수집 대조 — 2026-11-12 (R0 Cycle 7)

사용자 결정 「재수집 대조 후 기록」. 대상: `status='published' AND source_fetched_at IS NULL AND lineage.source_fetched_at_status='underivable'` 261권(standard_ebooks 260 · gutenberg 1).

- 방법: `scripts/lcp/book-refetch-compare.mjs` — 기존 ingest(`ingestFromStandardEbooks`/`ingestFromGutenberg`) → `normalizeBook` → `segmentBook` → 챕터 본문 sha256(= `store_content_chunk`) → `library_chapters_master.content_hash` 위치별 대조. DB 는 SELECT 만. 외부 요청 간격 ≥1.2초, 일반 UA.
- 결과: **match_all 211 · partial 43 · mismatch 7 · source_unavailable 0**. `fetched_at` = 각 책 대조 재수집 시각(UTC).
- partial: 챕터 수 동일, 일부 챕터 본문 차이(예 Bleak House 1/67, Captain Blood 4/31, Fathers and Children 10/28) — SE 원문 개정 뒤 미재처리로 추정.
- mismatch: Sophocles 4편·Aeschylus Agamemnon(저장 3챕터 → 현재 분할 1챕터), Roswitha Plays(53→54), Pride and Prejudice(gutenberg 1342, 61→60) — 분할 규칙/원문 변경.
- SQL: `book-refetch-20261112.sql`(match_all 211권만, 미적용) · 롤백 `book-refetch-20261112-rollback.sql`. partial/mismatch 는 표식 유지.
- 트리거 `trg_lb_lineage_forward_required`: 표식 키 제거는 허용, status 불변이라 공개 차단 분기 미발동. 롤백은 표식 재부착이라 트리거를 트랜잭션 안에서 잠시 끈다.
