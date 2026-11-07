# T-0002 마이그레이션 대조 (dev DB ↔ 로컬 main)

- 기준: dev DB `jajenrevcbmrpaliomxv` `supabase_migrations.schema_migrations` (2026-10-28 MCP SELECT, 741행) ↔ 브랜치 `docs/t0002-migration-diff`(로컬 main `2de055ceb`) `supabase/migrations/` 558개 파일.
- 생성: `node build-table.mjs <dump>` → [TABLE.md](./TABLE.md). dump 는 `select string_agg(version||'|'||coalesce(name,''), ',' order by version) from supabase_migrations.schema_migrations` 결과.
- 이전 판: `git log --all -- docs/platform-audit/step3/migration-diff` 결과 없음 — 첫 판이다.

## 상태 정의

| 상태 | 뜻 |
|---|---|
| MATCH | 같은 버전·같은 이름이 DB 와 main 에 있다 |
| NAME_DIFF | 같은 버전, 다른 이름(버전 충돌) |
| DB_ONLY_SHIFTED | DB 에만 있는 버전이지만 같은 이름의 파일이 main 에 다른 버전으로 있다(MCP apply 가 적용 시각으로 버전을 다시 찍은 경우) |
| MAIN_ONLY_SHIFTED | 위의 반대편 — main 파일 버전은 DB 에 없지만 이름은 DB 에 있다 |
| DB_ONLY | DB 에 적용됐고 main 에 같은 버전·이름의 파일이 없다. 마지막 열에 그 버전 파일을 가진 git ref |
| MAIN_ONLY | main 파일인데 DB 에 버전도 이름도 없다(미적용 후보) |

## 요약 (2026-10-28, 파서 수정 후)

파일명 형식: 14자리 `YYYYMMDDHHMMSS_name.sql` · 8+6자리 `YYYYMMDD_HHMMSS_name.sql`(22개, 버전은 두 숫자를 이어 붙인 값) · `_pending_*.sql`(23개, 버전 없음 → 대조 제외, TABLE.md 머리에 목록). 대조 대상 535파일 / 515버전.

MATCH 167 · DB_ONLY_SHIFTED 333 · MAIN_ONLY_SHIFTED 318 · NAME_DIFF 1 · DB_ONLY 240 · MAIN_ONLY 29 · main 에서 한 버전에 파일 2개 이상 17

- DB_ONLY 240 중 216 은 어느 git ref 에도 그 버전 파일이 없다. 24 는 기능 브랜치에만 있다: `feat/csat-corpus-expansion`·`feat/csat-source-policy-v3`(0918~0919 5건), `feat/ec-*`·`feat/ec-smoke`(1005~1007 6건), `feat/textbook-factory-main`(1007~1011 11건), `fix/csat-p6-migrations`(1023~1024 2건).
- 버전 충돌(NAME_DIFF): `20260811111430` — DB `lemma_dominant_pos_materialized` / main `lemma_dominant_pos_fallback`.
- 버전이 이름에 섞인 DB 행(예 `20260814120132|20260814090000_module_id_echo`, `20261009095727|20261009120000_reading_specialized_production_gate`) 때문에 main `20260814090000_module_id_echo` · `20260815060000_dictation_session_items` · `20260816030000_dictation_attempt_unique` 는 MAIN_ONLY 로 남지만 실제로는 다른 버전으로 적용된 것이다.

### MAIN_ONLY 29 객체 확인 (to_regclass · pg_proc, 결과 [object-check.json](./object-check.json))

- object present (likely applied under other version/name): 19
- partial: 1 — `20260520120000_lexicon_phase1_expand`: `lexicon_frequencies` 있음, `reject_word_lexicon_insert` 없음(DB 의 `retire_word_lexicon_rpcs` 로 폐기된 것으로 보임)
- object absent: 0
- CREATE TABLE/FUNCTION/VIEW 가 없어 미확인: 9 (ALTER·DATA·enum 추가 등)

## 미검증

- 미확인 9건(ALTER/데이터/enum)의 효과가 DB 에 있는지는 보지 않았다.
- 객체 존재는 이름만 본다 — 함수 시그니처·본문이 main 파일과 같은지는 비교하지 않았다.
- SHIFTED 쌍의 SQL 본문이 DB 적용본과 같은지(statements 비교)는 보지 않았다.

## 재측정 · 병합 순서 제안 (2026-11-08, 실행 아님)

재측정: DB 이력 755행 · origin/main 536 · 로컬 main 571 파일(origin 미반영 35 = 버전 파일 24 + `_pending` 11, 버전 파일 24건은 모두 DB 이력에 있음 — 다음 `main-sync` 대기분).
이력 미기록 main 파일(이름 정규화 대조 후) 27건 — 표본 `comic_books`·`comic_pages`·`comic_styles`·`comic_read_progress`·`enqueue_comic_jobs`·`save_comic_progress` 가 DB 에 존재(2026-11-08 `to_regclass`/`pg_proc`) → 이력 밖 적용. 미병합 브랜치에만 있고 DB 에도 없는 파일 5건: `20260929090000_funnel_allow_csat_workspace`(CSAT 계열 20 브랜치) · `20261027081000_chapter_quiz_answer_split`(`fix/chapter-quiz-answer-rpc`) · `20261027090000_chapter_quiz_submit_grade`(`fix/t0195-submit-grade`) · `_pending_ai_verified_ledger`(`feat/autonomous-delegated-policy`) · `_pending_funnel_allow_hub_curve`(`feat/screen-redesign`).

1. **이력 정합 먼저** — 객체가 있는 MAIN_ONLY 를 `supabase migration repair --status applied <version>` 로 기록만 맞춘다(스키마 무변경이지만 이력 쓰기 → 사용자 승인 대상). 그 전에는 새 환경 `db push`/reset 금지(비멱등 SQL 재실행 위험).
2. **중복 버전 재번호** — 한 버전에 파일 2개 이상인 묶음과 NAME_DIFF `20260811111430` 을 고유 버전으로 이름만 바꾸고, 같은 작업에서 1번 repair 버전도 새 이름에 맞춘다(rename 과 repair 를 분리하면 다시 미기록이 된다).
3. **브랜치 전용 5건 정리** — chapter_quiz 2건은 main 의 `20261103135034_t0195_chapter_quiz_submit_grade_r4`·`20261105012545_t0195_revoke_legacy_chapter_quiz_rpc`(적용됨)로 대체됐는지 확인 후 폐기 결정 · `funnel_allow_csat_workspace` 는 현재 funnel CHECK 와 대조 · `_pending` 2건은 소유 작업의 승인 흐름으로.
4. **DB_ONLY 의 기능 브랜치 24건** — 해당 브랜치 병합 시 버전을 DB 와 같게 유지(재번호 금지).
5. 재발 방지는 별도 결정: MCP 적용 직후 같은 이름 파일을 main 에 커밋 · 8+6자리 신규 파일명 금지 검사.

### 적용 기록 — 1단계 이력 정합 13건 (2026-11-08, 사용자 대화 승인)

- SQL SHA-256 `98d531a87219eff4adc96969b393c80d6f5b43e68bca6d888696ded58edf12c0` · MCP `execute_sql`(이력 표 DML — `apply_migration` 은 자기 이력 행을 더 만들어 쓰지 않음) · `created_by='repair-T0002-20261108'`.
- 대상: `20260518120000` wikibooks_activation · `20260710180000` · `20260710200000` · `20260712120000` · `20260712140000` · `20260712150000` · `20260713100500` · `20260722180000` · `20260808120000`~`20260808200000` comic 5건. 각 파일이 만드는 객체 29개 존재를 적용 전 확인(함수는 존재만, 본문 동일성 미대조).
- 전후: 이력 755 → 768 · 대상 버전 0 → 13 · 스키마 무변경.
- 복구(별도 삭제 승인 필요): `delete from supabase_migrations.schema_migrations where created_by = 'repair-T0002-20261108';` SHA-256 `9871854290724d1c8900348b7c97e6d6829d2daf869b816314098783f8475222`.
- 남은 14건: 8+6자리 2 · 버전 중복 8(2단계 재번호 뒤) · 객체로 증명 불가 4(`republish_library_books_with_p1_p4` · `surface_variants_derivational_suffixes` · `comic_gen_models_run_envs` · `csat_items_public_hide_stem`).

### 수용 기준 0 보완 — 버전별 origin/main 존재 (2026-11-08)

TABLE.md 는 2026-10-28 로컬 스냅샷 `2de055ceb` 기준이라 origin/main 구분이 없다(독립 검토 r1 P1). [ORIGIN_TABLE.md](./ORIGIN_TABLE.md) 가 로컬 main 571 파일 전부에 origin/main 존재(Y/N)와 현재 DB 이력 상태를 버전별로 적는다. origin/main 미존재 35(버전 파일 24 · _pending 11)는 로컬 main 에 통합되고 일일 main-sync 로 아직 원격에 안 간 파일이다.
