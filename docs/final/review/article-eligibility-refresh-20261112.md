# 원문 적격 캐시 재결속 — 연습 지문 4편 (2026-11-12)

- 증상: `article_practice_availability()` 0편. 대상 4편(267ef969·9c168596·9eb7e569·62fd54db)의 `csat_source_is_gradeable` 이 false.
- 원인: 2026-11-11 07:29:55.700384+00 `category_tags` 일괄 갱신(Vocaflow-bulk-20261111/article-tags, forward sha 2751e957…, published 250행)이 `trg_la_set_updated_at` 으로 `updated_at` 을 올렸다. 함수는 `e.source_updated_at = a.updated_at` 을 요구한다.
- 재판정: `source-policy-refresh.mjs --ids-file`(policy v4) → `--plan` dry-run. 변경 필드는 `source_updated_at`(9c168596 은 `linked_items` 3→5 추가)뿐, grade usable·blockers [] 동일. `content_hash`·`md5(content)` 가 갱신 전 스냅숏과 같다.
- 적용 SQL: `article-eligibility-refresh-20261112.sql` (UPDATE 4행, 가드·롤백 포함). 적용은 승인 후 Team Lead.
- 재발 위험: 비내용 컬럼 UPDATE 마다 재발한다. 현재 ready/published 중 캐시 불일치 15,991행(차단 없음 1,281행).
- 후속 제안(미적용): 신선도 비교를 `updated_at` 대신 내용 지문(`content_hash` + 판정 입력 해시)으로. `csat_source_eligibility.source_content_hash` 컬럼 추가 → 함수 조건을 `e.source_content_hash = a.content_hash` 로, 또는 `content_revised_at` 컬럼을 `content`/판정 입력 컬럼 UPDATE 때만 올리는 트리거로 분리.

## 근본 대책 적용 (2026-11-12 · 사용자 승인)

- 마이그레이션 20261112130000(SHA 40b7c217…): 적격 신선도를 `updated_at` 대신 판정 입력 지문(`csat_source_input_fingerprint` = 판정 입력 컬럼 md5 + 본문 md5)으로 결속. 지문 없는 옛 행은 기존 timestamp 규칙 그대로.
- 적용 경위: 단일 트랜잭션 1차 적용이 statement_timeout(120s)으로 실패 → **전체 롤백 확인**(컬럼 0 · 함수 0). 2차: 스키마·함수만 적용 → 백필을 5배치로 실행(트리거가 지문을 계산), 합계 **48,077**(예상과 일치) · placeholder 잔여 0 · 연습 기사 4편 적격 유지.
- 후속: 이미 낡은 ready/published 15,987행(차단 없음 1,394행)은 `source-policy-refresh.mjs` 재판정 대상(트리거가 지문 자동 기록).
