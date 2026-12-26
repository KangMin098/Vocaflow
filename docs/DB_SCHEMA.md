# DB Schema

## 2026-12-20 Story 로그인 회차 일괄 조회

개발 DB 원장 `20261220123124`에 [회차 일괄 조회 SQL](../supabase/migrations/20261220220000_story_reader_unit_packet.sql)을 적용했다. SHA-256은 `23ec296d73713b435ada1154b6d13ae6aa4fb76404feacceb2daeeb387bd8748`이다. `public.story_reader_unit_packet(text,integer)`은 authenticated 전용 읽기 함수로 계정 상태와 판본 권리를 다시 검사한다. 요청 하나의 스냅샷에서 문맥·본문·삽화·시대 설명·읽기 도움·원문 대응·서가를 반환한다. 같은 요청에서만 검증된 판본을 내부 함수에 전달한다. 응답에 검증용 원본이나 정답을 노출하지 않는다. 내부 `story.packet_media`, `story.packet_supports`, `story.packet_extras`는 적용 시점의 공개 함수에서 검증 완료 판본을 받도록 생성하므로 원본 함수의 응답·권리 계약 변경 시 함께 갱신한다. 부가 정보 조회 실패로 일괄 응답이 null이면 웹에서 기존 개별 조회로 권리부터 다시 확인한다. 복구 시 웹의 `useUnitPacket`을 먼저 끄고 별도 승인한 [복구 SQL](../scripts/db/lcp-story-inherited-illustrations/rollback-unit-packet.sql)로 실행 권한을 회수한다.

## 2026-12-20 Story 판본 검증과 서가 조회

개발 DB 원장 `20261220113805`에 [판본 검증 SQL](../supabase/migrations/20261220210000_story_reader_fingerprints.sql)을 적용했다. SHA-256은 `6a8217821421db6d8efca9ef5dd6da3f343d84a7347441d59f178782dd4cf5ec`이다. 비공개 `story.reader_fingerprints`에 기존 자산 포함 판본과 이후 등록 판본의 활동 제외 본문 해시, 정본 해시, 원화 상속 여부만 보관한다. 판본과 검증값은 수정·삭제할 수 없다. 읽을 때 본문 해시가 다르거나 행이 없으면 정본 해시를 다시 계산한다. 원화 상속 여부가 없으면 원본 자산에서 판정한다. 원서 공개 상태와 권리 결정은 열람 시마다 검사한다. `public.story_discovery`는 기존 서가 순서와 필드를 유지한 채 단일 쿼리로 집계한다. [복구 SQL](../scripts/db/lcp-story-inherited-illustrations/rollback-fingerprints.sql)은 조회 함수 4개를 복원하고 등록 트리거를 비활성화하며 검증값은 보존한다. 복구는 별도 승인 후 회차 조회 복구보다 먼저 실행한다.

## 2026-12-20 Story 장편 회차 조회

개발 DB 원장 `20261220084533`에 [회차 조회 SQL](../supabase/migrations/20261220190000_story_reader_unit_lookup.sql)을 적용했다. SHA-256은 `e8ecb6964589dd63b292c8bfc5f6db8e90ede665d4ed6537873933cadc4109ca`이다. `story.readable_artifact`는 순서에 따라 발행 회차와 원본 배열을 대조하고, `story.require_publishable_illustrations`는 회차별 문단 수를 한 번 집계한다. 삽화가 있으면 중복 ID와 문자열이 아닌 ID·본문도 거부한다. 기존 권리·해시 검사와 접근 권한은 유지한다. [조회 변경 복구 SQL](../scripts/db/lcp-story-inherited-illustrations/rollback-unit-lookup.sql)은 기존 원화 상속 SQL을 복구하기 전에 먼저 적용하며 별도 승인이 필요하다.

## 2026-12-20 Story 판본 미디어와 원화 권리

개발 DB에 승인된 두 변경을 순서대로 적용했다. 적용 전과 두 변경 직후 활성 발행본 396개를 유지했고, 두 번째 적용 직후 기존 396개 모두 권리 검사와 카탈로그 조회를 통과했다.

| 적용 원장 | 원본 SQL | SHA-256 |
| --- | --- | --- |
| 20261220065855 | [회차 미디어](../supabase/migrations/20261129040000_story_caption_illustration_reader.sql) | `40f3cc833f93e9e4c6a5a391785df96e1a9feacaa710c01a532e04c7c8d2365d` |
| 20261220065938 | [원화 상속](../supabase/migrations/20261220160000_story_inherited_illustrations.sql) | `2647f4cba1a2c58850e79e868ab1a303fa618cfa3ae789236b42effce8b2289c` |

검증기는 `lcp-story/s2@2`다. `story.edition_slots`의 판본 종류·변환 제약을 확장하고 `public.story_unit_media(text,integer)`가 열람이 허용된 회차의 자막과 삽화 정보를 반환한다. 원서 삽화를 쓰는 판본은 `story.edition_rights_ok(uuid,uuid)`로 원서의 공개·국내 적합성·원천 일치와 최신 삽화 권리 결정까지 확인한다. 익명은 첫 회차만 허용한다. [등록 및 복구 절차](./LCP_STORY.md#공개-영어-고전의-b1-리라이팅)를 따른다.

Story 회차별 읽기 도움(2026-11-17): 승인 SQL `20261117095000_story_unit_reading_supports.sql`은 `public.story_unit_reading_supports(text,integer)` 읽기 전용 RPC를 추가한다(개발 DB 적용 원장 version `20261117095308`, name `story_unit_reading_supports`). 반환은 `{release_key,unit_index,glosses:[{id,text}],context_notes:[{id,text}]}`이며 해당 회차의 저장된 학습자 문구만 포함한다. 익명은 index 0만, 인증 사용자는 `story.require_learner`를 거친다. `story.readable_artifact`의 미철회·권리·발행/해시 검사를 그대로 사용한다. PUBLIC·service_role 실행 권한은 없고 anon/authenticated에만 부여한다. 기존 판·검수·발행 데이터와 발행·검수 함수는 변경하지 않는다. 복구는 새 함수의 anon/authenticated EXECUTE 회수로 한정하며 데이터 삭제는 없다.

Story 계측/정렬 후속(2026-11-16): `20261116132856_lcp_story_measurement_decimal.sql`은 새 보고의 소수 커버리지·평균값만 PostgreSQL jsonb 표준 문자열 해시로 저장해 정수 전용 콘텐츠 해시와 분리한다. `20261116133152_lcp_story_source_alignment.sql`은 extras에 원천 본문 해시를 추가한다. 해시가 다른 원천 사이의 문단 번호는 대응 위치로 간주하지 않는다. 세 원장 적용 후 기존 Story 12개 표의 내용 지문은 불변이며 정상 개발 curator 인증으로 계측 보고 2건·홈스 편성 1건을 추가했다. 기존 발행·검수·진도는 덮어쓰지 않았다. 복구는 새 RPC 권한 회수다.

Story 독서 서가(2026-11-16): `20261116132700_lcp_story_reader_discovery.sql`은 `story.series_arrangements`·`measurement_reports`를 append-only/RLS로 추가한다. `story_discovery`는 서가 메타·단어 수·시리즈 순서를, `story_preview_unit`은 index 0만, `story_release_extras`는 공개 판본의 원문 문단 범위·지원 활동 id만 반환한다. 세 함수는 미철회·권리·불변 해시를 재확인한다. 기존 `story_read_unit`은 계속 익명 호출을 거부한다. `story_reading_totals`는 인증된 본인 완료 기록만 집계한다. `story_admin_series/set_series/measurement/store_measurement`는 active curator/admin을 요구한다. 새 edition INSERT는 `reader-interest-v1` 검수 profile이 필수이며 기존 판본·검수·증인은 보존한다. 복구는 `_quarantine_lcp_story_reader_discovery.sql`의 신규 RPC EXECUTE 회수이며 데이터 삭제는 없다. [계약](./LCP_STORY.md).

> **T-0195 ScriptQuiz RPC access update (2026-11-05)**: Phase 1 [`20261103135034_t0195_chapter_quiz_submit_grade_r4.sql`](../supabase/migrations/20261103135034_t0195_chapter_quiz_submit_grade_r4.sql), approved SQL SHA-256 `7a9561b9c4ce5a9a7e4b428e6c363126a3273b2b98c0f51da6b515601d05df9a`, and Phase 2 [`20261105012545_t0195_revoke_legacy_chapter_quiz_rpc.sql`](../supabase/migrations/20261105012545_t0195_revoke_legacy_chapter_quiz_rpc.sql), approved SQL SHA-256 `782096e3865b2a9aadc236f68c52c7b6d127e37b114dc3371fdfcf4f06e07370`, are applied once. The actual Phase 2 migration history version is `20261105012545`. Post-apply metadata confirms the legacy function is not executable by authenticated, anon, or PUBLIC; service_role remains allowed; the answer-free read and one-question submit RPCs remain authenticated; all three function definition MD5s are unchanged. Phase 1 was not reapplied. No Auth login or learner-data writes were performed.

> **학습지도 개정 관리 설치(2026-10-31)**: 승인 SQL의 실제 원장은 `20261031111609_csat_map_management`, SHA-256 `b02c719be9958bdecd867a43869e6abf37e6f34c8106a4736666a6d1ca4664eb`다. `csat_map_drafts`(초안·저장 revision·검수), `csat_map_releases`(보존 적용판), `csat_map_control`(현재판·동시성 revision), `csat_map_events`(관리 변경 이력) 4표 모두 RLS·학습자 직접 접근 없음. service_role도 SELECT만 가능하며 변경은 `csat_map_command(uuid,text,jsonb)` SECURITY DEFINER·고정 search_path·실제 active admin 확인을 통과한다. 함수 실행은 service_role만 허용한다. 기존 수행·계획 행의 전후 내용 지문은 동일했다. 숫자 SQL과 `_pending_csat_map_management.sql`은 승인 바이트 그대로 보존하므로 머리말의 proposal은 제안 당시 기록이며 재실행하지 않는다. 새 개인 자료계획은 기존 `learner_workspace_plan_commit`과 plan JSON의 catalog 참조를 사용하며 기존 구조는 변경하지 않았다. 복구 SQL은 별도 승인 대상이며 미실행이다.

> W2 실제 적용 버전의 저장소 정본: [20261026235109_lcp_story_w2_context_notes.sql](../supabase/migrations/20261026235109_lcp_story_w2_context_notes.sql). 이미 적용한 승인 원문의 동일 바이트 mirror이며 저장소 반영 때문에 DB를 재실행하지 않았다. `_pending_lcp_story_w2_context_notes.sql`은 제안 이력으로 보존한다.

> **D3 W2 승인 v2 적용(2026-10-27 · T-0189)**: dev 원장 `20261026235109`, SQL SHA `0fee756e6a50a0c57a37d2a3400ed4bb7a1ca420bf6dee31b96f2581094da319`. `public.story_unit_context_notes(text,integer)`는 authenticated만 실행하는 STABLE·SECURITY DEFINER(owner postgres, `search_path=pg_catalog, pg_temp`) 읽기 함수다. 정상 학습자·미철회/권리·source/slot/target/version과 실제 판/정책 재해시·binding을 확인한 뒤 해당 단위의 `retain_with_context` 민감 맥락 `{id,text}`만 반환한다. anon/PUBLIC/service_role 실행은 차단한다. 기존 Story12표 전체 행·34함수 정의/권한·12표 RLS/ACL·계정 역할/활성 상태 지문은 불변이다. 승인 원문은 `_pending_lcp_story_w2_context_notes.sql`에 보존하며 제안 당시 머리말과 실제 적용 상태를 구분한다. 새 함수와 원장 행의 xmin 일치, 정확 원장 SQL SHA, 실제 PostgREST/Auth/PC 화면을 확인했다. 3초/60초는 배포 트랜잭션의 잠금/문장 한도이고 호출 한도가 아니다. 복구 미실행. [상세 결과](lcp-story/D3_FOLLOWUP.md).

> **D2 U1 승인 v2 적용 완료(2026-10-26 · T-0187)**: 실제 원장 `20261026110732`·저장소 `20261026110732_lcp_story_u1_guidance.sql`·SHA `8648c24cd4e58237be8fdf736a2cf7aee8fcd22f2b01407dab1d90fc17f22eac`. 새 RPC `public.story_release_guidance(p_release_key text default null)`는 공개·권리 확인 발행본의 불변 자리/정책/판/원천·재해시를 확인하고 `release_key / target_cefr / cognitive_demand / background_load / cautions`만 반환한다. STABLE·SECURITY DEFINER·고정 search_path, EXECUTE anon/authenticated=true·PUBLIC/service_role=false, Story12표 RLS=true·직접 SELECT=false를 확인했다. 기존12표 전체 행과 기존 Story 함수 지문은 불변이다. PostgREST 재적재 NOTIFY를 같은 트랜잭션에 포함했다. **최신 사용자 지시대로 v2만 적용했으며 v3의3초/60초 설정·복구는 적용하지 않았다.** 숫자 파일과 `_pending_` 제안 사본의 머리말은 승인 당시 바이트다. 정확한 검증/회복 경계는 [후속 결과](lcp-story/D2_S7_FOLLOWUP.md)를 따른다.

> **LCP Story S3 검토 상태(2026-10-25 · T-0169)**: 독립 재현 결함 3건(직접 RPC 의 S2 우회 발행 · 마지막 단위만으로 완독 · 권리 보류 뒤 열람)과
> 독립 검토 지적(소유자 세션 증명 · 판본 중복 발행 · 시계 · 계약판 · 동시 등록)을 아래 SQL 에서 고쳤고 격리 PGlite · PostgreSQL 17 실행으로 확인했다(작성자 검증 —
> Codex 별도 수용 완료). **공유 DB 적용 완료**(사용자 승인 · MCP 원장 `20261025094450` · 승인 SHA 일치). 남은 경계: 러너 TLS preflight 미실행 · 백엔드 검증 증인 런타임(S4) 없음 ·
> 두 번째 인증 스태프 계정 없음(발행 · 운영 전제) — [S3_DB_AUDIT](lcp-story/S3_DB_AUDIT.md) D2~D5.

> **승인·적용 완료 LCP Story S3**(2026-10-25 · T-0169): `supabase/migrations/20261025094450_lcp_story_s3_schema.sql`(SHA-256 `09fb0dc48e49530c50f8fbe0cb1f06ef128fc5be9be103b1bdc6e8b3d85b560c`) — 새 스키마 `story`(PostgREST 비노출)에
> 원천 스냅숏 · 편집 기준 · 판본 자리 · 판본 판 · 검수 · 검증 증명 · 권리 결정 · 발행본 · 발행 단위 본문 · 발행본별 위치 · 단위 완료 · 작업 기록 표 12개(전부 RLS · 정책 없음 ·
> PUBLIC/anon/authenticated/service_role 권한 0 · 불변/철회/진도 가드 트리거)와 `public.story_*` SECURITY DEFINER RPC 16개(관리 9 = authenticated + `user_profiles` 역할 · active 확인 ·
> 검증 증인 2 = service_role 만 · 서가 `story_catalog` = anon + authenticated · 학습 4 = authenticated). 발행은 service_role 이 S2 어댑터로 쓴 검증 증명이 현재 결속과 맞아야 하고,
> 권리 보류 · 거부는 열람 때마다 닫힌다. 해시 · 원천 판본 정체 · 검증 결속 · release_key 를 S2 와 같은 정본 직렬화로 DB 가 다시 계산한다. 원본 도서 객체 · 행 변경 0, 원본 표 FK 없음.
> 복구 `_pending_lcp_story_s3_quarantine.sql`(SHA-256 `a9e7258907f6c0afeb564b8d2bc312f7ad7398588fa7a11357cd1be0ac74f016` · RPC 16개 실행 회수 · 이력 보존). 복구 적용도 SQL 전문·SHA·영향·복구의 사용자 승인을 지킨다. MCP 쓰기 또는 main-serving 의 승인형 러너를 쓸 수 있다.
> **공유 DB 적용 완료** — 2026-10-25 09:44:50 UTC, MCP 원장 `20261025094450`, 저장된 SQL SHA-256이 승인본과 동일하다. 사후 검사 15/15 · 원본 5표 행/정의 지문 10/10 불변 · Story 표 12개 초기 행 0. 러너의 고정 버전도 실제 원장에 맞췄다. SQL 머리말의 보류 표시는 승인 당시 바이트를 보존한 역사적 표기다. 결정 · 실측: [S3_DB_AUDIT](lcp-story/S3_DB_AUDIT.md) · 계약: [LCP_STORY §15](LCP_STORY.md).

> **승인·적용 완료 R0 연습→목표 결속 + 기사 연습 피드백 영수증**(2026-11-02, T-0424 · T-0502 · 저장소 기록 T-0507)
> - 사용자 승인 SQL 을 MCP `apply_migration` 으로 dev 에 적용했다. 다시 실행하지 않는다. 저장 사본은 원장 statements 원문과 바이트 동일(md5 대조)이다.
>   - 원장 **`20261102131541`** `r0_practice_goal_binding_t0424` — `supabase/migrations/20261102131541_r0_practice_goal_binding_t0424.sql` (T-0424 proposal.sql sha256 `7774980b…` 42–150행).
>   - 원장 **`20261102131644`** `r0_article_feedback_receipt_t0502` — `supabase/migrations/20261102131644_r0_article_feedback_receipt_t0502.sql` (T-0502 proposal.sql sha256 `3a920eda…` 29–243행). T-0424 가 먼저다.
> - `csat_item_attempts` 추가 열: `goal_id uuid NULL` · `goal_revision integer NULL`(기본값 없음 · 기존 행 NULL · 역채움 없음).
>   - CHECK `csat_item_attempts_goal_pair`(둘 다 NULL 이거나 둘 다 값) · FK `csat_item_attempts_goal_revision_fkey` → `reading_goal_revision(goal_id, revision)` ON DELETE/UPDATE NO ACTION.
>   - 트리거 `csat_item_attempts_goal_guard`: API 역할은 쌍을 넣거나 바꿀 수 없다. definer 코드만 NULL→같은 사용자 개정으로 한 번 설정. 결속된 행의 `user_id` 변경 금지.
> - 새 표 `article_practice_receipt`(시도 1:1 비공개 영수증): PK `attempt_id` FK→`csat_item_attempts(id)` ON DELETE CASCADE · `user_id` FK→`auth.users` ON DELETE CASCADE · 문항/기사/글 FK 없음.
>   - RLS 켬 · 정책 0 · public/anon/authenticated/service_role 표 권한 0(원표 직접 읽기·쓰기 불가). 트리거 `article_practice_receipt_immutable` 이 모든 UPDATE 거부(삭제는 cascade 만).
>   - 저장: 서버 시각 · 보여 주고 채점한 제시문 · 제출 선택(0-based) · 정오 · 실제 반환된 answer_key 그대로 · 반환됐을 때만 정답 번호(0-based) · 해설 필드 따로 · 비공개 sha256 2개 · 불투명 `feedback_revision_id`.
> - RPC(모두 SECURITY DEFINER · `search_path = public, pg_temp`):
>   - `submit_article_practice_with_goal(uuid,uuid,uuid,int,uuid,int)` — 목표 개정 확인(`reading_goal:` 자문 잠금) 뒤 기존 4인자 submit 위임, 그 시도에 결속.
>   - `submit_article_practice_receipted(uuid,uuid,uuid,int,jsonb)` · `submit_article_practice_with_goal_receipted(…,jsonb,uuid,int)` — 잠금 아래 제시문 재확인 → 기존 submit 위임 → 같은 트랜잭션 시도에만 영수증 1행. 실패 시 시도까지 롤백.
>   - `get_article_practice_receipt(uuid)` — STABLE, 쓰기 없음. 남의 것·없는 것 동일하게 not_found · 계정 정지/권리 미확인 withheld · 영수증 없으면 legacy_summary.
>   - EXECUTE: 위 4개는 authenticated 만. 내부 `article_practice_receipt_capture` · `article_practice_receipt_presentation` · 트리거 함수 2개는 어느 API 역할에도 없음.
> - 비파괴 철회: `scripts/db/r0-practice-goal-binding/withdraw.sql` · `scripts/db/r0-article-feedback-receipt/withdraw.sql`(REVOKE 만, 행 보존). 계약: 두 디렉터리의 README · `INTERFACE.md`.

> **승인·적용 완료 R0 읽기 목표 개정 원장**(2026-11-02, T-0380)
> - 사용자 승인 SQL을 Root 가 MCP `apply_migration` 으로 dev 에 적용했다. 원장 **`20261101235535`** `r0_reading_goal_revision`, 저장 사본 `supabase/migrations/20261101235535_r0_reading_goal_revision.sql`, 적용 원문 sha256 `11ac5171…`. 다시 실행하지 않는다.
> - `reading_goal_revision`
>   - 본인 행만 읽고 추가만 한다. 트리거가 UPDATE·DELETE 를 막으며, 계정 삭제 cascade 만 예외다.
>   - RLS 는 본인 SELECT 만 허용한다. 직접 쓰기 권한은 어느 역할에도 없다.
> - RPC
>   - `reading_goal_append`: definer · auth.uid() 단독 · 같은 키+본문이면 replayed, 다르면 conflict · 기대 개정 비교.
>   - `reading_goal_load` · `reading_goal_status_by_request_key`: invoker.
>   - 실행 권한은 authenticated 만 있다.
> - 적용 직후 실측: 0행 · anon·service_role 표 권한 0 · 트리거 1 · 기존 표 변화 0.
> - 비파괴 철회는 `scripts/db/r0-reading-goal-continuity/rollback.sql`(sha256 `4da9eccc…`)이다. 권한만 회수하고 행은 보존한다.
> - 계약은 [scripts/db/r0-reading-goal-continuity/README.md](../scripts/db/r0-reading-goal-continuity/README.md) 에 있다. 실제 QA 기록은 아직 승인되지 않았다.

> **적용 완료(2026-11-12 · 20261112120000 · MCP apply_migration) `funnel_events.client_event_id` 멱등 키**: `supabase/migrations/20261112120000_funnel_events_client_event_id.sql` — nullable `client_event_id uuid` + UNIQUE `funnel_events_client_event_id_uniq`(NULL 끼리 충돌 없음 = 부분 인덱스와 같은 의미, PostgREST upsert 추론용) · `record_funnel_event(text,text,jsonb,uuid)`(옛 3인자 DROP 후 마지막 인자 DEFAULT NULL로 재생성 · `ON CONFLICT (client_event_id) DO NOTHING` · 중복이면 NULL · EXECUTE anon/authenticated/service_role 보존) · 뷰 `funnel_events_dedup`(security_invoker · 키 도입 전 정확 중복 occurred_at·user_id·event·surface·meta 를 최소 id 한 행으로) · `funnel_summary` 는 이 뷰로 센다(ACL service_role 그대로). 기존 중복 28행은 삭제하지 않는다. 수신구 `/api/analytics/event` 는 본문 `id`(uuid)를 받아 upsert(ignoreDuplicates), 클라이언트는 이벤트마다 uuid 하나를 beacon·fetch 폴백에 같이 쓴다. CHECK 허용 목록 무변경.

> **승인·적용 완료 `/fit` 체험 계측 2종**(2026-10-28): 사용자 승인 SQL v2 를 MCP `apply_migration` 으로 dev 적용 — 원장 **`20261028015035`** `fit_trial_telemetry_events`(저장 사본 `supabase/migrations/20261028015035_fit_trial_telemetry_events.sql`, 적용 원문 sha256 `9ce0d2fd…`, 다시 실행 금지). `funnel_events_event_check` 를 스냅숏 허용 목록 ∪ {`fit_trial_opened`, `fit_trial_answered`} 로 다시 걸었다(기존 행 무변경 · VALID · 사후 정의 sha256 `3a5bf338…231d`). 두 이벤트는 속성 `{}` 만 — 수신구가 비어 있지 않은 속성을 넣기 전에 버린다.

> **승인·적용 완료 LCP Story S5 읽기 문맥 · 이벤트 허용**(2026-10-25 · T-0176 후속): 사용자 명시 승인 SQL r3(SHA-256 `a57ef729cedddc9f6271370fa5f93595a1dca6e273230b741bdfffc535f161ab` · 34,577바이트)를
> MCP 로 dev `jajenrevcbmrpaliomxv` 에 적용 — 원장 **`20261025143031`** `lcp_story_s5_reader_context`(원장 statements 배열의 단일 원문 항목 · 승인 바이트 그대로). 저장소 파일 `supabase/migrations/20261025143031_lcp_story_s5_reader_context.sql` 은 승인 원본 바이트이며 머리말의 「제안 · 미적용」 문구는 승인 당시 기록이다. **재적용하지 않는다.**
> - 새 RPC `public.story_reader_context(text, integer) returns jsonb` — 읽기 전용 · STABLE · SECURITY DEFINER · `search_path = pg_catalog, pg_temp` · 클라이언트 실행 권한 authenticated 만(anon · service_role · PUBLIC false).
>   `story.require_learner()` 뒤 호출마다 철회 · 권리(`story.source_rights_ok`)를 확인하고, 발행본의 불변 판(`releases.edition_version_id`)에서 발행 메타 · 본인 진도 · 목차(단위별 본인 완료) · 고른 단위의 검증 앵커 인용(UTF-16 오프셋 메타) · 원천 판본 메타 허용 목록만 돌려준다.
>   본문(`story_read_unit` 이 준다) · artifact · 활동 · 정답 · 검수 · 권리 · 내부 id 는 돌려주지 않는다. 저장값이 어긋나면 `story:reader_context_mismatch`.
> - `funnel_events_event_check` 는 적용 시점 실제 식을 그대로 두고 `OR event = ANY(story_catalog_viewed, story_reader_action)` 로 추가 확장(검증 · 주석 보존).
> - 적용 전후: 기존 Story RPC 16개 정의 · ACL 불변 · 새 표 · 진도 스키마 없음 · Story 12표 + `library_books` · `texts` · `vocabularies` 행 지문 15 · 정의 15 불변. `funnel_events` 는 적용 전 50,868행 코호트 지문이 그대로이고, 뒤에 들어온 `screen_viewed` 19행만 관찰했다(행위자 단정 없음 — 표 전체 행수 · 지문 불변 주장 아님).
> - 사후 증거: 익명 PostgREST HTTP — `story_catalog` 200 · 빈 배열(공유 DB Story 발행 0), `story_reader_context` 401/PostgreSQL `42501`(노출됨 · anon 거부, PGRST202 없음 · 스키마 재적재 불필요). 실제 CHECK 식을 SELECT 로 평가해 현재 `EVENT_REGISTRY` 62개 이름이 모두 허용됨.
>   공유 DB 에 쓰는 `db-allowlist.integration.test.ts` 는 **NOT_RUN**(INSERT/DELETE 승인 없음). 인증된 학습자의 실제 본문 · 진도 응답은 발행된 작품이 없어 확인하지 못했다. 복구 SQL(SHA `8596e09d…3d8a` · 새 RPC 실행 회수)은 실행 승인 없음.

> **2026-10-23 목표 예산 rev2·보정 승인 적용 완료:** 실제 DB 이력 **`20261023043453`**은 승인 원본 `20261023043453_csat_goal_budget.sql` SHA `fbd370ac…181ae`와 일치한다. 이후 별도 승인한 `20261023061401_csat_goal_budget_conflict.sql`은 **`20261023061401`**로 적용됐으며 SHA `29fe9154…77b4c`가 정확히 같다. 설치 정의 MD5를 검사하고 목표 충돌 SQLSTATE만40001→PT409로 바꿨다. 함수의 나머지 정의·ACL·RLS와 적용 전후 목표12행/PLAN4행 전체 해시가 동일하다. 실제 인증 HTTP/RPC 동시성·0분/NULL·본인 읽기·직접 실행 거절·이력 보존도 통과했다. **두 SQL을 재적용하지 않는다.** 아래 미적용/차단 표기는 당시 이력이다. [전체 원문·SHA·checkpoint·검증 경계](csat-learner/GOAL_ACHIEVEMENT_ACCEPTANCE.md).

> **2026-10-23 목표 예산 rev2 사용자 승인 완료·적용 차단:** 사용자 “승인” 후 SHA `fbd370ac…181ae` 원문으로 적용을 요청했지만 PreToolUse가 동일 SQL의 두 워크트리 중 승인 루트를 고르지 못해 실행을 거절했다. 04:25 UTC 재조회에서 새 열/함수는 없고 기존 목표2행·PLAN2행·정책/트리거/옛 writer 해시는 변하지 않았다. **설치 완료가 아니다.** [승인 이후 상태·차단 사유](csat-learner/GOAL_ACHIEVEMENT_ACCEPTANCE.md).

> **2026-10-23 목표 예산 독립 감사·미적용 rev2:** 주간0분을 허용하고 예산 해제(NULL)도 새 writer의 목표 버전 CAS로 처리한다. `weekly_hours`는 입력 제안만이며 목표별 명시 예산이 우선한다. 기존 목표2행·PLAN2행, 본인 SELECT RLS·추가 전용 트리거, 새 열/함수 부재를 읽기 전용으로 확인했다(2026-10-23 03:31 UTC). 원문 SHA·권한·동시성/복구 한계: [승인 패키지](csat-learner/GOAL_ACHIEVEMENT_ACCEPTANCE.md). 승인 전 개발 DB 적용 금지.

> **2026-10-23 적용(사용자 승인 · 이력 `20261023082930`) — 최종 평가 결속:** `20261023082930_csat_goal_final_assessment.sql`은 `csat_map_goal_final_assessment`(목표 버전당 1행 · 응시일 · 추가 전용 · RLS 본인 SELECT)와 service-role 전용 `csat_map_goal_final_assessment_bind(uuid,bigint,date,uuid)`(최신 목표만 · 목표 다음 날~목표일 · 충돌 PT409)를 추가했다. 기존 행·RLS·RPC는 바꾸지 않았다(전후 목표 26행 · PLAN 10행 해시 동일).

> **2026-11-15 적용(사용자 승인) — 학습지도 v5 이벤트 허용 목록:** `20261115181000_funnel_events_csat_goal.sql`(SHA `d50d196d…234e497f`)은 `funnel_events_event_check` 에 `csat_goal_*` 이름 9개를 더한다(파일 이름의 번호만 181000 으로 옮겼다 — 트랙 A 의 180000 과 겹쳐서. 내용 · SHA 는 승인받은 그대로이고 첫 줄 주석에는 옛 이름이 남아 있다 · 이름 추가만 · 행 변경 0 · 적용 전 정의 md5 `9cd5c15a…466c` → 뒤 `2637e382…d2b2`). 되돌리기 SQL 은 파일 주석(새 이름의 행이 0행일 때만).

> **2026-11-15 적용(사용자 승인) — 학습지도 v5 기준 고르기:** `20261115160000_csat_goal_basis.sql`(SHA `6607c390…a459dac`)은 `csat_goal_basis`(추가만 · `basis` g1|g2|kice3 · `kind` choose|goal · 고1 · 고2 기준의 목표 등급 · 목표일 · 주간 분 · `client_key`)를 만든다. RLS 켬 · 본인 SELECT 정책 · 쓰기는 서버(service role)만. 지금 기준 = 가장 늦은 choose 행 · 고3 · 수능 기준의 목표는 기존 `csat_map_goal_version` 그대로. 되돌리기 `drop table if exists public.csat_goal_basis;`

> **2026-10-23 제안·미적용 — 목표 시간 예산:** `20261023043453_csat_goal_budget.sql`은 `csat_map_goal_version.planning_budget jsonb`와 검증 제약·`csat_goal_budget_valid(jsonb)`·service-role 전용 `csat_map_goal_budget_set(...)`을 추가하는 승인 대기 SQL이다. 기존 목표/PLAN 이력과 RLS·추가 전용 가드는 유지한다. 주간·요일별 한도와 잠정 단위 시간은 목표 버전별로 보존하며 점수·숙달 예측에 쓰지 않는다. [계약·검증·복구](csat-learner/GOAL_ACHIEVEMENT.md). 공유 DB에 설치됐다는 뜻이 아니다.

> **2026-10-22 승인 적용 완료 — 학습성과 연결 7단계:** 사용자 직접 승인 후 `20261021175340_learning_outcomes_ai_factory_activation_approved_20261022.sql`을 개발 DB에 적용했다. 승인본·서버 이력·저장소 SQL SHA `e84a960723766efc6c798ae09307d8a9e776e46b4d3e7d6f937966a54b312d8d`가 일치한다. 아래 `_pending_authored_supply`, `_pending_authored_ai_review`, `_pending_factory_dcp_admission`, `_pending_factory_dcp_learning`, `_pending_source_lesson_reflection`, `_pending_source_lesson_repair_receipt`의 원문을 이 순서로 결합 설치하고 기존 두 DCP의 `answer_key.rationale_ko`만 수정했다. 새 원장9개는 비어 있으며 RLS·writer/append-only guard·직접쓰기 회수, 관련 함수35개의 anon 실행 금지, 기존 이벤트89개·주문/납품·원문·payload/정답/시도 보존을 확인했다. 아래 해당 부분의 미적용 표기는 제안 당시 이력이며 **재적용하지 않는다**. 실제 콘텐츠 등록·출시·공급은 미실행. [적용·권한·checkpoint·한계](implementation/learning-outcomes-20261021/06-DB-ACTIVATION-RESULT.md).

> **미적용 04 기존 DCP 재사용·별도 DATA 수정안**(2026-10-21): `_pending_factory_dcp_admission.sql`의 `factory_dcp_admit`는 지정된 기존 practice 행을 잠그고 자연키·payload·answer_key를 재대조하여 기존 id에 영수증만 추가할 수 있다. 원래 자연키 충돌 거절은 유지한다. `supabase/deploy/learning-outcomes-20261021/rationale-correction.sql`은 별도 승인 후 두 관측 행의 `answer_key.rationale_ko`만 수정하는 제안이다(문항·정답·시도 불변). 원문/행 해시·기존 자격/입고 없음 가드, 조건부 복구 SQL과 격리 SQL 시험을 포함한다. 공유 DB 미적용. [결과](implementation/learning-outcomes-20261021/04-EXISTING-DCP-REUSE-RESULT.md).

> **미적용 2D/2E 원문 교수 수행 조회**(2026-10-21): `_pending_source_lesson_repair_receipt.sql`은 표·행 추가 없이 `source_lesson_fact_state(uuid,uuid)`(내부 전용)와 `source_lesson_repair_receipts(uuid,timestamptz)`(본인 또는 실제 service_role의 명시적 사용자 범위 읽기)를 추가한다. 같은 목표·원문/판본·현재 권리/승인·제품 계보를 확인하며, 같은 목표의 새 계획 뒤에도 이미 끝난 교수 수행 사실을 유지한다. 구계획의 신규 열기 허용은 바꾸지 않는다. 세 활동 완료 시각 이전에 성공을 만들지 않고 독립 근거/G2를 생성하지 않는다. 2B 뒤 설치하며 **공유 DB 미적용**. 실제 계획 POST·composeV4·nextActionOf와 결합 PGlite 14개 통과([최신 결과](implementation/learning-outcomes-20261021/02E-CANONICAL-CYCLE-RESULT.md)).

> **2026-10-21 코드/DB 이력 정합:** 이미 개발 DB에 적용된 `20260920014828_revoke_video_job_writers_from_clients`와 `20260920023713_revoke_csat_source_eligibility_from_anon`의 원문을 이력 statements 바이트 그대로 저장소에 보존했다. SHA-256은 각각 `e3a81fcc…901a39`, `6a614002…ea1712`이며 SQL 재실행·DB 변경은 하지 않았다. 현재 카탈로그에서 영상 writer 2개·eligibility 함수·history trigger 함수의 anon EXECUTE는 모두 false다. eligibility의 authenticated도 후속 정책에 따라 false이므로 옛 #117의 authenticated 유지 관측을 현재 사실로 쓰지 않는다.

> **미적용 승인안 1D 공장 DCP 학습자 연습**(2026-10-21): `supabase/migrations/_pending_factory_dcp_learning.sql` — `factory_dcp_attempt`(추가 전용 연습 영수증 · (user, mutation) 유일 · `csat_attempt_id uuid` FK→`csat_item_attempts(id)`이고 제출 함수가 그 행의 학습자·DCP 문항·정오 일치를 확인 · 정오 NOT NULL · `evidence=false`/`role_not_evidence` CHECK · 직접 insert는 기존 `supply_writer_guard` 트리거가 거절 · 본인 SELECT만, service_role SELECT만) · `factory_dcp_learning_current(uuid)`(내부: 받은 자료 학습용 현재성 — 같은 active Workspace·최신 goal/plan 결속은 그대로, 주문 상태는 delivered/partial·진행 중 허용·failed 거절. 생산용 `factory_lineage_personal_current`는 바꾸지 않음) · `factory_dcp_delivery_state(uuid)`(내부 판정: 본인·등록 후보·역할/TASK·Workspace active·판본·`supply_delivery_valid`·학습용 계보·D3 링크·제품주문 현재성 → 닫힌 코드) · `factory_dcp_deliveries(text)`(학습자 목록) · `factory_dcp_open(uuid)`(답변 전 passage/stem_ko/choices만) · `factory_dcp_attempt(uuid,jsonb,uuid)`(`{choice:1..5}`만 · 같은 키+같은 납품·응답=저장 결과 · 다르면 23505 · 현재성 조회 전에 1C와 같은 순서로 map_goal→map_plan 자문 잠금·Workspace·주문·납품·승인·등록 행 잠금 · 채점과 영수증 한 트랜잭션) · `funnel_events_event_check`에 1D 이벤트 3종 추가(적용 시점 실제 제약에서 기존 이름을 읽어 합친다). 새 원장 이유: G2 `workspace_delivery_attempt`는 annotation_ref/hash NOT NULL이고 DCP를 지원하지 않아 가짜 Gold 없이 쓸 수 없다. 전제 1C. **공유 DB 미적용** — 격리 PGlite만.

> **미적용 승인안 2B 원문 교수 자기 설명**(2026-10-21): `supabase/migrations/_pending_source_lesson_reflection.sql`(1D 뒤) — `source_lesson_reflection`(추가 전용 · 교수 자료 `title-route-central-meaning.v3` SHA `0b653454…c7f0` CHECK 고정 · 원문 id/content SHA는 등록 후보 값 복사 · `attempt_id` FK→`factory_dcp_attempt` · delivery/workspace/order/artifact_revision · step(main_point/title/topic) · 닫힌 본문 `{step,claim,support,relation,comparison,procedure}`+hash · `evidence=false`/`guided_reflection` CHECK · (user,mutation)·(user,delivery,lesson) 유일 · writer guard · 본인 SELECT만 · service_role SELECT만) · `source_lesson_check(uuid)`(내부: 1D 납품 판정 + 원문 결속 → `lesson_mismatch`) · `source_lesson_progress(uuid,text)`(같은 Workspace·같은 개인 주문의 세 단계와 attempted/reflected) · `source_lesson_reflect(uuid,text,jsonb,uuid,uuid)`(선택적 기대 납품을 저장 전에 대조 · HTTP 경로에서는 필수 전달 · 본인 영수증만 · 1D와 같은 잠금 순서 · 현재 유효·같은 판본·단계 일치 · 요지→제목→주제 순서 · 같은 키+같은 본문=저장 결과, 다르면 23505) · 이벤트 `csat_source_lesson_reflected` 추가(두 제약 모양을 모두 읽는다). Gold 해시·G2 결속을 만들지 않는다. **공유 DB 미적용**.
>
> **미적용 승인안 1C 원문 파생 DCP 후보**(2026-10-21): `supabase/migrations/_pending_factory_dcp_admission.sql` — `factory_dcp_admission`(추가 전용 등록 영수증 · 요청 키 멱등 · AI 검수 참조 · 등록 공장 주문 FK) · `factory_dcp_admit(uuid,jsonb)`(관리자/큐레이터 · 후보 insert+영수증 원자 · 기존 자리 보존 · guided_practice×r.central_meaning×topic/title/main_point) · `supply_artifact_revision` 래퍼(등록 후보의 원문 본문 변경 시 null) · `factory_dcp_qualification`(후보당 자격 1건 추가 전용 영수증) + `factory_dcp_qualify(uuid,jsonb)`(영수증 행 잠금 → 기존 자격 RPC 호출 · 같은 인자=같은 id · 다른 인자 23505) · `workspace_delivery_record` 래퍼(기존 목표→계획 자문 키와 Workspace→주문 행 순으로 잠금 · 현재 개인 계보·D3 링크·제품주문 재검증; 원본 `*_pre_dcp_admission`). 두 영수증은 기존 supply writer 삽입 가드·직접 쓰기 권한 회수, service_role은 SELECT만 허용. 전제 C/B/I1/I2/G2/D3. **공유 DB 미적용** — 격리 PGlite만. 실제 두 연결 동시성은 미실행.
>
> **미적용 승인안 FINAL 창작 공급**(2026-10-18): `supabase/migrations/_pending_authored_supply.sql` — `authored_item`(자체 창작 산출물 · 추가 전용 · revision/Gold hash DB 계산) · `content_human_decision`(+철회 · 권리/Gold 사람 결정) · 공급/유효성/노출/G2 결속 래퍼(모든 신규 공급에 권리 결정 · 평가 역할 창작물에 사람 Gold). DB-1/2 · I2 · G2(모두 2026-10-18 적용됨) 위에 한 트랜잭션. 승인 범위: [승인 패키지](./final/APPROVAL_PACKAGE.md).
>
> **미적용 2A AI 검토 overlay**(2026-10-21): `supabase/migrations/_pending_authored_ai_review.sql` — `content_ai_decision`(+철회 · 추가 전용 · writer trigger · RLS · service_role 쓰기 회수) · `content_ai_decision_record(ref, receipt)`(관리자 세션 · 두 모델 영수증을 등록 행의 JS canonical 해시로 DB 가 재대조 · 같은 영수증 멱등/다른 영수증 23505) · `authored_ai_qualify` · `supply_human_decisions_ok` 래퍼(사람 판정은 `_human` 으로 보존 + 창작 AI 경로 + 1C DCP 원천 정책 경로) · `authored_supply_decision_state`. 사람 결정 행을 만들지 않는다. 결합 순서: … → `_pending_authored_supply` → **이 파일** → `_pending_factory_dcp_admission` → `_pending_factory_dcp_learning`([02A 결과](./implementation/learning-outcomes-20261021/02A-AI-REVIEW-RESULT.md)).

최종 실제 검증(2026-10-20): 이후 자체 합성 계정에서 실제 계획/수요/주문/계보 쓰기와 조회를 확인했다. 이력 3판·링크 3개를 보존하고 현재 공용 주문 0, 개인 주문 failed, Workspace closed, 계정 user/suspended/인증 차단을 별도 읽기로 확인했다. 새 DDL은 없다. 아래 설치 당시 빈 표/Workspace 0 기록은 그 시점 관측이다. [최종 수용](admin-restructure/final-acceptance.md).

> **D3 개발 DB 적용(2026-10-20)**: 사용자 승인 후 `20261020063000_factory_product_order_lineage_v1`을 적용했다. Product Order 등록·개인 링크·별도 철회·요청 UUID 영수증 4표와 helper/RPC 11함수이며, 실제 카탈로그는 73객체 추가·기존 변경/삭제 0이다. 이력 정본 SHA와 RLS/주요 RPC의 권한 등 9검사를 통과했다. 일반 관리자 JWT 직접 주요 RPC 및 service_role 직접 표 쓰기는 금지한다. 새 표는 비어 있고 실제 주문/납품은 수행하지 않았다. [실제 적용·advisor 변화·한계](admin-restructure/product-order-lineage-deployment.md) · [계약·SQL](admin-restructure/product-order-lineage.md). 아래 DB1/2 미적용 표기는 당시 이력이며 재적용 근거가 아니다.

> **DB286 독립 배포 보완(미적용)**: 최신 main의 B NULL 버전 거절과 기존 권한 helper의 search_path 외 속성 불변 가드를 배포 정본에 반영했다. 영구 객체 범위는 기존 DB-1/2와 같고 I2 annotation binding은 제외한다. 전체 SHA·승인 차이·실제 이력 대기는 [배포 패키지](./csat-learner/v62/FACTORY_I1_DEPLOY_PACKAGE.md)·[독립 판정](./research/factory-i1-deploy-286-independent/ACCEPTANCE.md). 개발 DB는 읽기 전용 감사만 수행했다.

> **미적용 승인안** Factory I1 독립 수정(2026-10-17): C/B→S에서 자격 supersede·현재 원천/Reveal Gate·NULL 축·경합을 재검사하고 P에서 종결 시 유효 수량만 센다. search_path와 부분 승인 롤백도 보완. 개발 DB 객체 변경 없음. 객체/hash/DB-1·2·3 범위: [승인 패키지](./csat-learner/v62/FACTORY_I1_APPROVAL_PACKAGE.md)·[독립 기록](./research/factory-i1-280-independent/ACCEPTANCE.md).
> **개발 DB 적용** (2026-10-18 · `jajenrevcbmrpaliomxv`): Factory I1 DB-1 `20261017200000` · DB-2 `20261017200100` · I2 주석 결속 `20261018120000`(`content_qualification.annotation_ref/hash` · 결속 CHECK · `supply_current_annotation` 등록부 — RLS 정책 0 · 클라이언트 권한 없음 · 소유자만) · 납품↔G2 `20261018120100`(`workspace_delivery_attempt` 추가 전용 원장 · 첫 노출 부분 고유 인덱스 · 학습자 RPC `workspace_delivery_attempt_record`). 이력 SHA·검증: `supabase/deploy/factory-i1/evidence/db2-i2-bind-apply-20261018.md`.
> **미적용 배포 패키지** Factory I1(2026-10-17): DB-1 `supabase/migrations/20261017200000_factory_i1_db1_supply_foundation.sql`(C→B→S · 한 트랜잭션 · 허용 목록 밖 카탈로그 변화 시 롤백) · DB-2 `supabase/deploy/factory-i1/db2/`(P · DB-1 실DB 검증 뒤). 개발 DB 미적용 — 적용 절차 · 검증 · 되돌리기: [배포 패키지](./csat-learner/v62/FACTORY_I1_DEPLOY_PACKAGE.md).
> S의 DB-1에는 기존 `is_admin_or_curator()`·`is_admin()`의 search_path 설정 강화도 포함한다(본문/ACL 불변, 아직 미적용). 임시 프로필 사칭 방어이며 복구에서도 유지한다.
> **별도 미적용 승인안** PR #283 주석 결속 v2: C→B→I1-S→(선택 P)→`_pending_workspace_supply_c_annotation_binding.sql`. 자격의 annotation_ref/hash와 소유자 전용 `supply_current_annotation`(문항/TASK/revision/ref/hash)을 공급·현재 충족도에서 대조한다. 등록부는 빈 상태로 생성하며 배포 동기화 승인 전 공급 차단. 기존 I1 rollback 적용 불가. [독립 수용·승인 범위](./research/factory-i2-r5-qualification-20261017/ACCEPTANCE.md).

> P4 최신 실측(2026-10-05): 학평 리포트 72행, 고1·고2는 23유형 발행/도표 draft 1유형, 고3은 도표 포함 24유형 발행이다. 최신 발행 분석은 868/877/861, 학년별 함정 지도 오답 선지는 3,472/3,508/3,444개다. 첫 도표 발행 집계의 공통 절차 누락을 수정했고 다른 학년의 미발행 도표는 draft로 유지하는 회귀를 추가했다. 원문 예시를 내보내지 않으며 평가원 리포트 26행 전체 해시는 기준과 같다. 아래 2026-10-04 수치는 이전 시점의 기록이다.

> 근거 단위 v4(2026-10-05): 종결부호 바로 뒤의 공백 없는 전각·ASCII 삽입 위치 표지를 다음 단위에 붙인다. 학평 본문 2,912문항 전량 대조에서 H2011G1#39 한 문항만 6→7단위로 변경됐고, 나머지 2,911문항은 옛 단위 버전을 유지했다. 본문·정답·스키마 변경 없이 단위 한 행을 추가하고 옛 실제 blind 3개를 영구 제외했다. 평가원 분석 3,140행·리포트 26행의 full-row 해시 불변을 DB에서 확인했다. 변경 문항은 새 실제 독립 문맥 3인이 원본을 보고 풀이해야 한다. 사전 검사 v4는 학생용 출제 의도에 반복된 내부 수리 메모를 V11로 거부하며, 검수 의미 판정을 대신하지 않는다.

> 사용자 승인 후 적용(2026-10-05): `20261004234255_csat_chart_review_assets.sql`은 학평 도표의 비공개 PNG 정본(`csat_review_visual_assets`), 현재 연결(`csat_review_visual_heads`), 실행별 전달(`csat_review_visual_deliveries`)·관찰(`csat_review_visual_receipts`)·분석 입력 연결(`csat_review_visual_analysis_bindings`)을 추가한다. RLS를 켜고 anon/authenticated 접근과 service_role의 기록 삭제·변경·TRUNCATE를 거부한다(현재 연결·전달·관찰·분석 연결은 전용 RPC로만 기록 가능). `csat_review_visual_register`는 텍스트 입력 해시·PDF 해시/쪽·PNG 해시·실제 확인 주체/기록을 한 트랜잭션에 연결하고 동일 증거 재실행은 기존 UUID를 재사용한다. CLI 미리보기의 expected_asset을 JSON에 명시하고 현재 연결 예상값을 비교해 응답 손실 재시도가 새 이미지를 되돌리지 않으며, 이미지·텍스트를 A→B→A로 되돌려도 새 연결 세대 때문에 옛 단위·풀이·검수는 다시 유효해지지 않는다. `csat_review_visual_input`은 답·분석 없이 현재 텍스트·선지·근거 단위·PNG를 같은 잠금과 입력/단위 해시로 전달하고, `csat_review_visual_ack`는 전달 뒤 풀이 전에 관찰 근거를 불변 기록한다. DB는 그림을 실제로 봤는지 증명할 수 없으므로 검수 에이전트가 PNG를 직접 열어 읽어야 한다. 현재 도표 이미지 해시와 연결 세대 UUID는 문항 입력 해시에 포함되며 이미지·텍스트 변경 즉시 발행본을 보류하고 옛 풀이·승인을 무효화한다. 도표 분석은 현재 이미지 연결 이후 생성되고 현재 전체 입력 해시·근거 단위·분석 주체에 불변 연결되어야 CLI 및 DB 검수 실행 생성·발행이 허용된다(`csat_chart_analysis_ready`, `csat_review_visual_bind_analysis`). 같은 경계 해시라도 이미지 입력이 바뀌면 새 분석 버전을 적재하며, 현재 입력의 미완료 draft만 연결·상태 전환을 재개한다. 평가원 분석 컬럼은 추가하지 않는다. 도표 외 문항·평가원 해시와 기존 공유 지문/영구 제외/3인 게이트는 유지한다. 2026-10-05 사용자 승인 뒤 공유 DB에 적용했다. 원격 적용 기록과 파일의 SQL본문 SHA256은91f8cede069b22f080d6c436e3ade4d22ca9456e9d3c3bde5347e0b02f63026d로 동일하며, 준비 당시 머리말은 본문 일치를 위해 보존했다. 비공개5표 RLS·anon/authenticated 표/RPC 접근 거부·옛미연동분석 발행 거부와 평가원 전체행불변을 운영DB에서 확인했다. 가상 자료를 쓰는 독립 로컬 PostgreSQL 56검사를 통과했으며 실 DB 적용 검증으로 세지 않는다. 재현: PGlite 설치 경로를 `CSAT_PGLITE_MODULE`로 지정한 뒤 `node --test scripts/csat/__tests__/chart-protocol.test.mjs`(환경 변수 없으면 명시적 skip).

> 보류 원문 복구(2026-10-04): 정본 PDF를 대조한 103문항(공유 지문·기호 4, 삽입 위치 선지 46, 확인사항 장식 42, 안내문 표 3, 요약 선지 1, 소수 손상 7)을 `source-repair.mjs`의 조건부 DML로 복구하고 근거 단위 104행을 생성했다. 소수 손상 7 중 6은 미분석 문항이며 새 분석 공급으로 확대하지 않았다. 359문항 교정본을 적재했고 비도표 검수 대상 523문항의 사전 검사 실패는 0건이다. 정답·유형·원본 블록·검수 이력을 보존하며 현재 입력에 묶인 독립 3인 승인 전에는 발행하지 않는다. 추가 수리로 대체된 옛 계획은 복원값을 되돌릴 수 없으며 최신 계획만 재실행한다. 절차: [정본 수리](./csat-source-repair.md).

> 2026-10-04 승인된 SQL 3개는 원격 적용 버전 `20261004030405`·`20261004030412`·`20261004030416`에 맞춰 파일명을 정렬했다. 각 파일 본문은 원격 적용 기록과 문자 단위로 동일하다. 머리말의 준비 당시 논리 번호와 승인 대기 주석도 적용 이력을 그대로 보존한 것이며, 현재 적용 상태는 아래 기록이 정본이다.

> 사용자 승인·적용 완료(2026-10-04): `20261004030412_csat_drain_runs_search_path.sql`은 기존 종료 시각 트리거 함수 `csat_drain_runs_stamp_finished()`의 search_path를 `public, extensions, pg_temp`로 고정한다. 함수 본문·권한·데이터를 바꾸지 않는다. 적용 전 proconfig=null을 확인했고 사용자 승인 후 지정 경로로 고정했다.

> 사용자 승인·적용 완료(2026-10-04): `20261004030416_csat_blind_protocol_holds.sql`은 추적 목록의 `source = blind-invalid:<검수 실행 UUID>`를 영구적인 독립 풀이 제외 기록으로 사용한다. 같은 실행이 공유 지문 분석을 공개한 뒤 시작·확정한 풀이와 제외 실행을 새 blind로 대체하는 경로를 생성·풀이·부모 선택·공개·발행 승인에서 차단한다. 공유 세트는 같은 회차 41–42번·43–45번이며 같은 비어 있지 않은 지문도 포함한다. 모든 공유 문항 풀이를 공개 전에 저장하는 방식은 허용한다. 제외 기록을 새로 적재하면 영향을 받는 발행본을 즉시 보류하고, 새 근거 단위 해시가 기존 null 해시 분석과 달라도 자동 보류한다. 단계별 actor advisory lock으로 공개·풀이·제외·발행을 직렬화하며 동시 교착/응답 실패 시 원장을 같은 자연키로 재실행한다. 이력·원문·컬럼은 삭제하지 않고 업무 상태 변경으로 제외를 해제하지 않는다. 실 DB 전량 조사에서 과거 612실행/239문항의 공개 선행을 확인하여 제외 기록을 적재했다. 기존 발행본 131건 및 구형 null 단위 해시 1건은 승인된 드레인 DML로 보류했다. CLI와 DB 함수·트리거의 동일 차단을 사용자 승인 후 적용 완료했다.

> 사용자 승인·적용 완료(2026-10-04): `20261004030405_csat_review_ledger_atomic.sql`의 `csat_review_ledgers_import(p_batches jsonb, p_followups jsonb)`는 검수 배치·추적 장부의 자연키 upsert를 한 트랜잭션으로 묶는다. SECURITY INVOKER·빈 search_path·service_role 전용이며 삭제·기존 테이블 변경이 없으며 사용자 승인 후 적용 완료했다.

> 장부 운영용 SQL: `review-drain.mjs ledger-import --sql-out _ledger-review.sql`은 두 원장을 먼저 검증하고 기존 `csat_review_batches`·`csat_review_followups`에 자연키로 쓰는 단일 DML을 출력한다. 생성 시 DB 요청이 없으며, 실행 시 두 upsert가 같은 문장에서 성공하거나 함께 롤백된다. 새 RPC를 적용하기 전에도 스키마 변경 없이 사용할 수 있다.

> P4 생성기: `node scripts/csat/build-scoped-type-reports.mjs [--commit]`은 학평 최신 발행 분석을 학년별로 집계해 `csat_type_reports`의 `(type_id, edu_office, 1~3)` 행만 upsert한다. 보류된 교정의 옛 발행본은 집계하지 않고, 평가원 `(kice, 0)` 행은 실행 전후 비교한다. `n_analyzed`와 `recurring_traps.count`는 문항 수다. 같은 문항의 여러 오답에 같은 함정이 있으면 한 번만 세고 정답 선지는 제외한다. 별도 함정 지도는 오답 선지 수를 센다.

> P4 실측(2026-10-04): 학평 리포트 72행(각 학년 발행 유형 23·도표 보류 유형 1), 발행 분석은 고1 695·고2 709·고3 680건이다. `build-trap-atlas.mjs --set hakpyeong --grade <1~3> --write`로 `trap-atlas-hakpyeong-g{1,2,3}.json`을 생성했고 오답 선지 수는 2,780·2,836·2,720개다. 학평 지도는 원문 인용 예시를 내보내지 않는다. 기본 평가원 지도 파일은 그대로 유지하며 각 학년 `--check`로 최신 여부를 확인한다.

> 단위 해시 전량 재검증(2026-10-04): 현재 단위 목록이 존재하는데 구형 검수 3개가 모두 NULL 단위 해시인 기존 발행 분석 14행을 추가 보류했다. 한 문항은 유효한 다른 발행 버전이 있어 발행 문항 수는 13개 감소했다. `units-unbound:<분석 UUID>` 추적 기록으로 이력을 남겼다. 적용된 `20261004030416`은 검수 단위 해시를 현재 목록과 NULL까지 대조하여 옛 승인으로 재발행되는 경로를 막는다. 분석 해시가 NULL인 구형 분석이라도 검수 3개가 현재 단위 해시에 묶여 있다면 다른 조건과 함께 유효성을 판정한다.

> 검수 증거 전량 대조(2026-10-04): 공유 원문 공개 선행 612실행/239문항 및 도표 이미지 미연동 3실행의 UUID별 제외 기록을 보존한다. 영구 제외 기록 삭제·source/item_id 변경 방지와 제외된 미저장 실행을 pending 차단에서 빼는 DB 트리거·RPC는 `20261004030416`으로 적용됐다. 원자적 장부 RPC를 재실행해 배치 25건·추적 2,084건을 갱신했으며, 최신 706문항 중 실제 발행 367·보류 339건을 확인했다.

> 근거 단위 v3(2026-10-04): 이름 앞·연속 이니셜을 보존하며 실제 경계가 바뀐 문항만 새 `csat_item_units` 행을 만든다(스키마 변경 없음). DB 원문 2,912문항 미리보기에서 13문항 변경·2,897문항 경계 유지·원문 없음 2·충돌 0을 확인했다. `corpus-sync --set hakpyeong --items <ids>`는 지정 원문만 동기화하고 삭제·유형·회차 쓰기는 하지 않는다. 원문 31건과 이니셜 경계 13건을 반영해 근거 단위 44행을 추가했다. 기존 발행본 20건은 자동 보류됐고, null 단위 해시로 자동 보류를 빠져나간 구형 1건은 별도 DML로 보류했다. 이 null 해시 경로도 `20261004030416`으로 자동 보류한다.

## DB 전수 조사 조치 (2026-09-23, migration 5건 `20260923103943`~`20260923105031`)

조사·근거 전문: [reports/db-audit-2026-09-23.md](./reports/db-audit-2026-09-23.md) ·
되돌리기(적용 직전 스냅샷 기반): [AI_CONTEXT/rollback/db-audit-2026-09-23-rollback.sql](./AI_CONTEXT/rollback/db-audit-2026-09-23-rollback.sql)

### 🔒 `csat_items_public` — anon 이 기출 802문항을 **고치고 지울 수 있었다** (`20260923103943`)

닫힌 RLS 위에 얹힌 소유자 권한 뷰가 쓰기까지 열려 있었다. 넷을 각각 실측했다:
뷰 옵션 `security_invoker=false` · 소유자 `postgres` `rolbypassrls=true` ·
`csat_items.relforcerowsecurity=false` · 뷰 자동 갱신 가능(`is_updatable=YES` ·
INSTEAD OF 트리거 0 · 규칙 0). 기반 표 정책은 `csat_items_read :: USING (false)` 하나뿐인데
①②③ 때문에 그 정책을 건너뛴다.

```
적용 전  anon=arwdDxtm  authenticated=arwdDxtm
적용 후  anon=m         authenticated=rm        ← 학습자 읽기(r)만 남는다
```

**`security_invoker` 는 뒤집지 않는다** — 뒤집으면 `USING (false)` 가 적용되어 CSAT 학습자 화면이
전부 0행이 된다(`lib/csat/browse.ts` · `learner.ts` 6곳 · `heatmap.ts`). SECURITY DEFINER 자체는
의도된 저작권 경계이고 `db_health_exceptions` 에 면제가 있다 — **그 면제는 SELECT 에만 유효하고
쓰기는 사유에 없었다.** 대조군 `library_seed_catalog_view` 는 같은 조건인데
`security_invoker=true` 라 안전하다. 차이는 그 옵션 하나다.

회귀 가드 질의(0행이어야 한다)는 마이그레이션 파일 주석에 있다.

### 🩹 `english_irregular_forms` — 정책이 없어 조용히 0행이었다 (`20260923104145`)

RLS 는 켜졌는데 정책이 0개였다. 권한은 있으니 오류가 아니라 **0행**이 돌아왔다.
정책 `english_irregular_forms_read (FOR SELECT TO anon, authenticated USING (true))` 추가.
anon 가시 행 **0 → 337**, anon 으로 `en_inflection_bases('went')` = `{go}` 실측 확인.

**무엇이 깨져 있었는지 정확히**: 정본 공개 경로 `textfit_resolve_levels_public` 는
SECURITY **DEFINER** 라 영향이 없었다. 깨져 있던 것은 SECURITY **INVOKER** 경로 —
`resolve_dict_headword` · `lookup_word_meaning`(둘 다 `en_inflection_bases` 호출 · anon EXECUTE 가능).
`apps/web/src/lib/textfit/inflect.ts` 의 낡은 근거 주석도 같은 커밋에서 고쳤다.

### ⚡ cron · MV 배선 · autovacuum (`20260923104258`)

- **cron 14 `refresh_textbook_shelf_stats()` `*/30` → `0 */6`.** MV 3개를 CONCURRENTLY 로 다시
  만들며 한 번에 2.6 GB 를 디스크에서 읽는다(EXPLAIN 실측 10,348 ms + 11,676 ms ·
  `read` 159,971 / 177,141 블록). `shared_buffers` 가 **256 MB** 라 갱신 한 번이 캐시를 통째로
  비운다 → 하루 48회 · 약 60 GB 읽기. 드레인 import 가 끝나면 함수를 직접 부르므로 크론은 보조망이다.
- **`refresh-lemma-dominant-pos` 신설**(jobid 20 · `30 17 * * *`). `mv_lemma_dominant_pos` 를
  **아무것도 갱신하지 않고 있었다** — `refresh_lemma_dominant_pos()` 는 있는데 호출부도 cron 도 0.
  **행 수 11,085 → 27,828**(누락 16,759 = 60.2% 해소 · 지배 품사 불일치 773).
  다만 화면 영향은 60% 가 아니다: 이 MV 는
  `COALESCE(bv.context_pos, ldp.dominant_pos, infer_form_pos(...))` 의 2순위이고
  `library_book_vocabularies` 1,678,399행 중 `context_pos IS NULL` 은 **24,284행(1.4%)** 뿐이다.
- **autovacuum**: `library_article_vocabularies` `autovacuum_vacuum_scale_factor=0.02`
  (기본 임계 약 678만 dead tuple → 68만. 7.4일 창에 삽입 12,400,558 / 삭제 12,382,935 인
  삭제-재삽입 표다) · `csat_dcp_items` `=0.05`(UPDATE 533,478 · 기존 insert/analyze 임계는 유지).
  `library_book_vocabularies` 의 `0.05` 는 **이전부터 있던 값이고 건드리지 않았다.**

### 🧹 RLS — 죽은 정책 11개 삭제 + 62개 InitPlan 승격 (`20260923104726`)

`service_role` 은 `rolbypassrls=true` 라 정책과 무관하게 전부 본다. 그래서
`TO public USING (auth.jwt()->>'role'='service_role')` 형태의 정책은 **아무에게도 행을 주지 않으면서
모든 행에서 `auth.jwt()` 를 호출**했다. 가장 큰 것이 `library_article_vocabularies` **34,061,777행**.

삭제: `service_role_all_article_vocab` · `_vocab` · `_articles` · `_chunks` · `_chapters` ·
`_books` · `_catalogs` (7) + `TO service_role USING (true)` 4개
(`service write dictionary` · `service write categories` · `service write word categories` ·
`lexicon_frequencies_admin_write`).

나머지는 `(SELECT auth.uid())` 로 감쌌다 — 62개. **손으로 옮겨 적지 않고** `pg_get_expr` 로 DB 원문을
읽어 기계적으로 치환하는 DO 블록을 썼다(이미 감싸진 것은 건너뛰므로 **재실행 안전**).
`is_class_member(a.class_id, auth.uid())` 의 첫 인자는 건드리지 않는다(행마다 다른 컬럼).

검증: 정책 **150 → 140**(11 삭제 + ②에서 1 추가) · 맨몸 `auth.*()` 호출 **0** ·
감싸진 정책 65(62 + 이전부터 감싸져 있던 3) ·
**`anon`·`authenticated` 두 역할이 11개 표에서 보는 행 수가 적용 전후 한 칸도 같다**
(`library_articles` 250 · `library_books` 312 · `library_chapters_master` 10,922 ·
`library_source_catalogs` 11 · `content_chunks` 0 · `library_book_vocabularies` 1,648,165 ·
`library_article_vocabularies` 77,096(20만 상한) · `shared_dictionary` anon 0 / auth 49,244 ·
`dictionary_categories` 566 · `dictionary_word_categories` anon 0 / auth 28,775 ·
`lexicon_frequencies` 8,424).

**아직 안 한 것**: advisor 가 놓친 같은 결함 35건(정책 식 안의 맨몸 `is_admin()` ·
`is_admin_or_curator()`). 이 함수들은 `library_books` · `library_articles` · `shared_word_sets` 의
**공개 카탈로그 정책**에도 들어 있어 잘못 건드리면 `/library` · `/comics` 가 통째로 빈다.

### 🗑 아무도 읽지 않는 뷰 6개 삭제 (`20260923105031`)

`user_vocab_enriched` · `word_mislevel_signal` · `v_dict_pos_sense_gap` ·
`v_book_extraction_reasons` · `v_user_book_progress` · `v_extraction_quality_audit`.
157개 객체(테이블 139 · 뷰 14 · MV 4) 전수에서 **행 0 + 코드 참조 0 + DB 내부 참조 0** 인 것은 이 6개뿐이었다
(FK 양방향 · `pg_rewrite` · 트리거 · `prosrc` · `cron.job` 14건 교차 확인). 뷰 **14 → 8**.
**테이블 중 DROP_SAFE 는 0개다** — 행이 0인 표 6개도 전부 코드나 함수가 만진다.

### 아직 남은 것 — psql 이 필요하다

`CONCURRENTLY` 는 MCP·SQL Editor 가 `25001` 로 거부한다.
① `_pending_reindex_lav_word_key.sql` — **0.9 GB 회수**(2,391 MB · leaf 밀도 56.2% · 단편화 44.1% ·
2026-09-16 계획서 값과 동일) ② `CREATE INDEX CONCURRENTLY idx_dcp_items_type_id ON csat_dcp_items (type, id)`
— 3.9시간(16,413회 × 847 ms) 쿼리 해소. 절차: [reports/db-audit-2026-09-23/APPLY.sql](./reports/db-audit-2026-09-23/APPLY.sql) ⑥절.

---

## CSAT 원문 판정 캐시 v3 (2026-09-18)

사용자 승인 후 `20260918140000_csat_source_eligibility_cache.sql`, `20260918140100_csat_source_eligibility_consumers.sql` 적용.

- `csat_source_eligibility`: article_id PK/FK, source_updated_at, policy_version, input/result JSONB, quality_flags, excerpt_evidence, linked_items, measured_at. 정본은 `library_articles`, 이 표는 재생성 가능한 캐시다.
  - `uses text[]` + GIN `csat_source_eligibility_uses_idx` (`20260923205725_csat_source_eligibility_uses`): 이 원문으로 만들 수 있는 교재 재료 8종(`gate-rules.mjs` 의 `SOURCE_USES`). `csat_fit->gate->uses` 의 **투영**이며 정본이 아니다 — 쓰는 곳은 `source-policy-refresh.mjs` 하나다.
    ⚠️ **NULL 과 `{}` 는 다른 뜻이다**: NULL = 아직 판정이 안 실림(79,669) · `{}` = 반려돼 뽑을 재료가 없음(705) · 태그 있음 7,347. 뭉개면 조회에서 「안 본 것」과 「봤는데 없는 것」이 섞인다.
  - RPC `csat_source_live_rollup()` (`20260924150000_csat_source_live_rollup` · 2026-09-24 적용 · 읽기 전용 · `security invoker` · anon 실행 불가): 원천 × 등급별 편수 · 문항 붙은 수 · 판정 시각 범위 · 판정 규격 버전 범위. `/admin/csat/sources` 의 합계가 **커밋된 스냅샷**(87,720편 — gutenberg 퇴출 전)을 말하던 것을 DB 실측(64,102편)으로 바꾸는 입구다. 64,102행 0.09초.
  - RPC `csat_source_inventory_live()` (`20260924151000_csat_source_inventory_live` · 2026-09-24 적용 · 읽기 전용 · anon 실행 불가): `library_articles` 원천 × 상태별 편수 · 판정(`csat_fit.gate.verdict`) · 미절단 원본 · 학령 분석 · 법적 탈락 · 첫/마지막 수집 · 원천별 상위 차단 사유(jsonb). `source-inventory-scan.mjs` 와 같은 정의 — 원천별 표의 실시간 입구. 약 1초(csat_fit 을 한 번만 풀도록 CTE materialized).
  - RPC `csat_source_pipeline_live()` (`20260925090000_csat_source_pipeline_live` · 2026-09-25 적용 · 읽기 전용 · anon 실행 불가): 원천별 전체 · 조각 · 원본 보관 상태(keep · keep-pending · hold · discard · undecided) · 학령 분석 · 내용 판정 · 마지막 수집. 원본/조각은 `gate-rules.mjs` `derivativeKind`, 보관 상태는 `retentionOf` 와 같은 규칙 — 원천별 작업 진행표의 입구. **2026-09-25 수정**(`20260925100000_…_fix_pending`): 옛 발췌로 이미 조각(`feed_id=plos-extract` 같은 source_url)이 있는 원본은 「발췌 대기」가 아니라 보관·끝으로 센다.
- `csat_drain_runs`: 드레인 실행 기록(`20260923004729`). 2026-09-23 까지 **쓰는 쪽이 0곳**이라 행이 0개였고 화면은 늘 「아직 안 돌렸다」였다 — `scripts/csat/drain-run.mjs`(쓰기)와 `apps/web/src/lib/csat/drain-runs.ts`(읽기)가 그 사이를 잇는다.
  `items_skipped` 는 재실행 안전의 증거라 `null`(안 셌다)과 `0`(재실행인데 하나도 안 건너뜀 = 깨졌다)이 다른 뜻이다.
  `finished_at` 은 트리거 `csat_drain_runs_stamp_finished` 가 **DB 시계로** 찍는다 — 클라이언트 시계와 섞여 소요가 **-1.08초**로 나온 실측(2026-09-23) 때문이다.
- `csat_source_eligibility_history`: revision·입력·판정이 바뀔 때 이전 캐시 보관. 품질 신호만 바뀐 배치는 별도 백업으로 추적한다. 두 표는 RLS 관리자/큐레이터 조회, service_role 쓰기. history의 기본 anon 테이블 권한은 남지만 RLS 정책이 없어 실조회 0행을 확인했다.
- `csat_source_is_eligible(uuid)`: 규격 v4(`20260924150000` 로 3·4 를 함께 받다가 캐시 64,102행 재적재 뒤 `20260924170000_eligibility_policy_v4_only` 로 4 만)·원문 revision 일치·usable/excerpt·blocker 없음·ready/published 확인. excerpt는 실제 article 문항도 요구한다. 신규/변경 원문은 재검증까지 사용 대기다.
- `csat_source_is_gradeable(uuid)` (2026-09-20 · `20260920120000_grade_dcp_band_is_fit_not_eligibility`): **채점 허용** 판정. 적격과 같은 조건이되 **`cefr_above_band` 만 무시**한다(사유 배열에서 밴드 외 사유가 하나라도 있으면 거짓). `grade_dcp_item` 이 이것을 본다 — **밴드는 적합이지 적격이 아니다**: 학습자가 이미 받은 문항의 채점을 난이도 적합 판정이 막으면 답을 내고도 결과를 못 본다(이슈 #104). 서빙(`prescribe_today` · `textbook_practice_items`)은 그대로 `csat_source_is_eligible` 을 쓴다. 판정을 등급으로 못 가르는 이유: 사유가 `["cefr_above_band"]` 하나뿐인 원문 **11,276편**의 등급이 `blocked` 다(2026-09-20 실측).
- `textbook_practice_items`, `prescribe_today`의 article 연습 선택, `grade_dcp_item`의 article 채점이 위 함수를 사용한다. 독서 입력 후보와 비 article 문항은 기존 소비 정책을 유지한다.
- `article_practice_items(uuid)` · `submit_article_practice(uuid, uuid, uuid, int)` (2026-10-28 · [20261027201035](../supabase/migrations/20261027201035_r0_article_practice_items_lincoln.sql) · [20261027201103](../supabase/migrations/20261027201103_r0_submit_article_practice.sql), 사용자 승인 적용): R0 「읽은 같은 기사」 중심 의미 안내 연습. getter 는 **검수 2문항(VOA Lincoln 267ef969 의 title · topic)만**, 본문 · payload · answer_key 해시가 검수 때와 같을 때만 정답 없이(passage · stem_ko · choices · choice_language) 돌려준다. submit 은 문항 · 기사 · 본인 글 행을 FOR SHARE 로 잠그고 본인 글(`source_url=article:<id>`) 본문이 현재 판본과 같은지 · getter 후보인지 확인한 뒤 `grade_dcp_item` 에 위임(시도 1행 append). 둘 다 SECURITY DEFINER · authenticated 만 EXECUTE. 파일 머리 주석의 「미적용」은 승인 해시를 지키려 원문 그대로 둔 것이다. 화면 진입점은 아직 없다.

수치·검증·복구: [정상화 기록](./reports/csat-sources-normalization-20260918.md).

> Supabase PostgreSQL — `project_id=jajenrevcbmrpaliomxv` (vocaflow-dev).
> 본 문서의 모든 테이블·view·function·migration 카운트는 **DB direct query** 로 검증된 사실. 작성 시점: 2026-06-08.

---

## 요약

**학습 원리 지식층**
- `methodology_*` 10개 + RPC `methodology_import` · `methodology_read` — 가져오기 스냅샷 원장(`20260919120000`, 원장 버전 `20260919031959`, 적용됨). 모든 행이 `batch_id` 에 묶인다. 원본 자막 미저장.
- `knowledge_*` 6개 — 살아 있는 등록부(`20260928120000_knowledge_registry`, 2026-09-28 적용). `knowledge_items`(층 essence·principle·method·practice · 상태 extracted→in_review→adopted/rejected→applied · 반려는 이유 필수 · 문장 변경 시 version+1) · `knowledge_links`(`implements` 는 한 층 위로만 — 트리거 `knowledge_links_check_layer`) · `knowledge_evidence`(등급 A/B/C · stated/inferred · 출처는 methodology 스냅샷 / 기출 원천 / 외부 링크 중 정확히 하나) · `knowledge_csat_origins`(지문 해시 PK · 서지·근거 URL · 등급 A/B/C/G 생성 열 · **지문 원문 열 없음**) · `knowledge_gaps`(원인 5종) · `knowledge_reviews`(상태 전이를 트리거 `knowledge_items_track` 가 자동 기록).
- `20260928130000_knowledge_evidence_invariants`(2026-09-28 적용 · 규칙 3개 DB 시험 후 되돌림): 기출 원천 근거 등급을 원천에 맞추고 G 거부(`knowledge_evidence_sync_csat_grade`) · 원천 등급 하락 시 채택 항목 재검토·G 면 근거 삭제(`knowledge_csat_origin_regrade`) · 근거 0 이 되면 재검토(`knowledge_evidence_after_delete`).
- `20260928140000_knowledge_evidence_concurrency`(2026-09-28 적용): 채택·적용 쓰기가 근거 존재를 검사(`knowledge_items_require_evidence`) · 근거 삭제 트리거가 항목 행부터 FOR UPDATE · 기출 근거 추가가 원천 행을 FOR SHARE. 단일 세션 시험 통과 · 두 세션 시험(`scripts/knowledge/concurrency-test.mjs`) **6/6 통과**(2026-09-28 — 뒤쪽이 잠금에 막힘 확인, 시험 데이터 0).
- `20260928150000_knowledge_regrade_locks_items`(2026-09-28 적용): 원천 재등급 트리거가 그 원천을 근거로 가진 항목 행을 상태와 무관하게 먼저 FOR UPDATE(id 순) — 재등급↔채택 경쟁 보정. 보정 전 실측 4/6 → 보정 후 6/6.
- `20261001120000_knowledge_evidence_version`(2026-10-01 적용): `knowledge_items.evidence_version` — 근거 추가·삭제·변경(원천 재등급 포함) 때마다 트리거 `knowledge_evidence_bump_version` 이 +1(항목 행 잠금). 상태 변경은 「상태·근거 버전 = 화면에서 본 값」 한 문장 UPDATE. 두 세션 시험 11/11(운영).
- `20261001130000_knowledge_evidence_observed`(2026-10-01 적용): 근거 귀속에 `observed`(수업 진행 관찰) · RPC `knowledge_import_claim(item, evidence)` — 항목·근거 한 트랜잭션, slug 충돌이면 `exists`(덮지 않음) · service_role 전용. DB 시험: 나쁜 근거 → 항목도 0 · 재호출 exists · observed 수용.
- `20261008120000_knowledge_vnext`(2026-10-08 적용 · 사용자 승인 sha256 5053c5ba…4120 · 해시 게이트 `scripts/db/apply-approved-sql.mjs --record` · 체크포인트 `knowledge-vnext-20261008`): 학습 원리 vNext 추가형 스키마([VNEXT_ARCHITECTURE](./methodology/VNEXT_ARCHITECTURE.md) §3). `knowledge_items.kind`(competency · essence_bundle · processing_mechanism · learning_mechanism · method · task — 층과 맞물림 CHECK · method/practice 는 기본값 · essence/principle 은 null 허용(쓰기 경로 갱신 뒤 NOT NULL)) · `knowledge_evidence.evidence_level` · `applicability` · `research_source_id`(source_type `research` 추가 — 연구 수준은 서지 설계에서만, 외부 근거는 practitioner_claim/expert_opinion 만) · 새 표 `knowledge_research_sources`(설계 불변) · `knowledge_inquiries` · `knowledge_inquiry_links` · `knowledge_applications`(active ← 채택 항목 + trial · 마지막 active 이탈 시 applied 항목 재검토 · 항목 재검토 시 자동 중단) · `knowledge_trials`(비합성 analyzed ← 실제 사전·사후 최소 표본) · `learning_task_attempts`(학습자 SELECT 본인만 · 쓰기 service_role · 기본 ACL 회수). efficacy 는 연구 근거(준실험 이상 · 적합 high/partial) 또는 같은 결과의 실제 trial 이 있어야(INSERT 포함). 백필: kind 153 · evidence_level 118(practitioner_claim) — 근거 백필이 기존 트리거로 공부법 118개의 `evidence_version` 을 1→2 로 올렸다(내용 버전 · 상태 · 검토 이력 불변). 실제 DB 계약 검증 37/37(`scripts/knowledge/vnext-db-smoke.mjs` — 한 트랜잭션 · 끝에 롤백) · 격리 PostgreSQL 36/36.
- `20261008144206_knowledge_release_approval`(2026-10-08 개발 DB 적용 · 사용자 승인 sha256 1b4508d8… · 작성 이름 `_pending_20261008200000`): B7 학습자 출시 승인. `knowledge_applications.release_approved_by/at · release_note` · `knowledge_applications_guard` 교체 — active 는 채택 + 검증 계획 + **사람 출시 승인(사유)** 필요(system:* 거부) · 중단·롤백 시 승인 삭제(재개에 새 승인) · 적용 중 승인 기록·대상(item · surface · surface_ref · version · audience · exclusions) 변경 거부 · 꺼진 상태에서 대상이 바뀌면 승인 삭제. 적용 시 active 0건(같은 날 2 적용 노출 중단). 격리 PostgreSQL 11/11(`scripts/knowledge/release-approval-test.mjs`).
- `20261010034932_learning_decisions`(2026-10-10 개발 DB 적용 · 사용자 승인 sha256 2cbfee7e… · 작성 이름 `_pending_20261010120000`): 학습 결정 기록. 학습 지도가 단계마다 내린 원리 기반 추천을 관찰 · 정책 버전 · 행동 · 초점 · 이유 · 원리/방법/과제 id 와 버전 · 지도 적용 id · 버전 · 대상 조건 · 원리 근거 id 스냅숏 · 합성 여부와 함께 남긴다. `unique(user_id, fingerprint)` 로 같은 근거의 같은 결정은 한 번만. RLS 본인 SELECT · 쓰기 service_role(서버가 다시 계산한 결정만). 격리 PostgreSQL 8/8(`scripts/knowledge/learning-decisions-test.mjs`).
- **적용됨(2026-10-11 · 사용자 승인)** `20261010180218_map_v4_plan` + `20261010180916_map_v4_append_only_search_path`(트리거 함수 search_path 고정) + `20261010181834_map_v4_plan_conflict_code`(버전 충돌을 PT409 로 — 40001 은 PostgREST 가 재시도해 125초 타임아웃) · 학습 지도 rev4.0: `csat_map_goal_version`(목표 이력 · 추가 전용) · `learner_workspace`(학습자 × Template · 정의 버전) · `learner_workspace_plan`(계획 버전 · 추가 전용 · 사유 · 기준 시점) + service_role RPC `csat_map_goal_set` · `learner_workspace_plan_commit`(멱등 client_key · 기대 버전 · 계획량 ≤ 가용량). RLS 본인 SELECT 만 · 수행 기록 복제 없음. 오프라인 PGlite 21/21(`scripts/csat/map/v4/plan-sql-harness.mjs`). 검토: [LEARNING_MAP_V4_PLAN_SCHEMA](csat-learner/LEARNING_MAP_V4_PLAN_SCHEMA.md). 개발 DB 실측 smoke 15/15(`scripts/csat/map/v4/plan-db-smoke.mjs` · 병렬 첫 확정 · RLS · 정리). PGlite 41/41.
- `20261008140000_knowledge_review_cascade_guard`(2026-10-08 적용 · 사용자 승인 sha256 e97f5852…895d2 · 체크포인트 `knowledge-guard-20261008`): 재검토 전파를 DB 로 — 트리거 3. `knowledge_evidence_review_item`(근거 INSERT · DELETE · 축(grade · evidence_level · applicability · item_id) UPDATE → 채택 · 적용 중 항목 in_review, 메모만 바뀌면 그대로) · `a_knowledge_items_statement_review`(채택 · 적용 중 항목의 문장 변경 → in_review · 검토 기록보다 먼저 돈다) · `knowledge_items_cascade_review`(in_review · rejected 로 가면 그것을 implements 하는 adopted · applied 아래 층 → in_review, 재귀). 이후 기존 `knowledge_items_pause_applications` 가 active 적용을 자동 중단한다. 백필 없음 · 기존 행 불변. 검증: 격리 13/13(`scripts/knowledge/pending-guards-test.mjs`) · 실제 DB 롤백 smoke 18/18(`scripts/knowledge/guard-db-smoke.mts`). 미적용 후보 `_pending_20261008140100_learning_task_attempts_idempotency`(멱등 키)는 다음 단위 통합 SQL 로 흡수 예정.
- `20261008150000_knowledge_statement_review_fix`(2026-10-08 적용 · 사용자 승인 sha256 78baa027…2486 · 체크포인트 `knowledge-guard-fix-20261008`): 140000 함수 본문 3개 교체(트리거 · 데이터 그대로) — ① 문장 + 상태를 한 UPDATE 로 바꿔도(adopted → applied) 문장이 바뀌면 in_review ② 근거 `item_id` 이동 시 옛 주인 · 새 주인 모두(id 순 잠금) ③ 연쇄를 재귀 CTE 로 — 이미 검토 중인 중간 층 아래의 살아 있는 항목까지. 검증: 격리(`pending-guards-test.mjs`) · 실제 DB 롤백 smoke 28/28(`guard-db-smoke.mts` S1–S5).
- `20261008160000_learning_sessions_integrated`(2026-10-08 적용 · 사용자 승인 sha256 8d1d0624…27b5 · vocaflow-18 · 체크포인트 `g2-integrated-20261008`) — 새 표 `learning_sessions`(세션 · 공개/도움/해설 시각 · RLS 본인 조회 1) · `learning_mutations`(멱등 원장 · 정책 0) · `learning_task_attempts` 에 session_id · activity · help_level · client_mutation_id 추가 · 뷰 `learning_first_attempts`(security_invoker · 실효 도움 수준 · 해설 뒤 · 합성=시도 OR 세션) · RPC 3종 service_role 전용 · 분석 완료 표본 고정 트리거 2 · `knowledge_trials_analyzed_guard` = 실학습자 독립 첫 시도 · funnel CHECK 83종. 설계 [G2_INTEGRATED_SQL](./methodology/G2_INTEGRATED_SQL.md)
- `20261008180000_learning_help_timing`(M8 · 2026-10-08 적용 · 사용자 승인 sha256 6bf67368… · f5) — `learning_sessions` 에 help_received_at(첫 도움 노출 · 기기 시각) · help_server_at · explanation_server_at(서버 수신) · help_clock_suspect, `learning_task_attempts.received_at`(서버 수신 · 기존 행 NULL). 뷰 `learning_first_attempts` 실효 도움 = 판단 시각 ≥ 첫 도움일 때만 도움 · 열 `timing_uncertain`(도움/해설 2분 안 · 기기 시계 미래 · 판단 기기 지연 폭 안의 도움 · 도움 수신 뒤 도착한 더 이른 판단) — 효과 게이트가 세지 않는다. 세션 · 시도 synthetic 불변 · 분석 전환과 시도 쓰기 권고 잠금 직렬화. RPC `learning_attempt_submit`(판단 제출 원자화 · service_role 전용 · 앱 기본 쓰기). [M8_APPROVAL](./methodology/M8_APPROVAL_2026-10-08.md)
- `20261008190000_learning_records_append_only`(F7 · 2026-10-09 적용 · 사용자 승인 sha256 5af744d2… · f5) — 학습 기록 3표 TRUNCATE 회수 · `learning_mutations` UPDATE 회수(추가 전용) · 실제 시도 UPDATE 거부 · 세션/시도 user_id 불변 · 계정이 살아 있으면 삭제는 합성 행만(원장은 실제 대상 synthetic 과 대조 · 분석 표본 · 첫 시도 묶음 보호) · 계정 삭제 cascade 허용 → 분석 표본이 줄면 `knowledge_trials.review_required_at` · `review_required_reason`(재분석으로만 해제) · `knowledge_items_applied_guard` 가 표시된 검증을 효과 근거에서 뺀다 · `learning_session_apply` 합성 불일치 거부. [F7_APPROVAL](./methodology/F7_APPROVAL_2026-10-08.md)
- `20261009100000_learning_cross_session_help`(M9 · 2026-10-10 적용 · 사용자 승인 sha256 daa1f909…) — 뷰 `learning_first_attempts` 가 같은 학습자 · 문항의 **다른 세션** 도움 · 해설 열람을 시간 순서대로 반영(도움받음 / 시각 불확실) · `knowledge_trials.sample_signature`(분석 완료 전환 때만 기록 · 직접 변경 거부) · 함수 `knowledge_trial_sample_state(uuid)`(service_role 전용 · 사전/사후 인원 + 서명 한 스냅숏) · `knowledge_items_applied_guard` 는 서명 일치 + 지금 min_n 충족일 때만 실제 검증을 효과 근거로 쓴다. [M9_APPROVAL](./methodology/M9_APPROVAL_2026-10-09.md)
- `20261008170000_knowledge_trial_evidence_guard`(2026-10-08 적용 · 사용자 승인 sha256 38fb5a5b…8d8f · 체크포인트 `knowledge-trial-evidence-guard-20261008`) — 트리거 `knowledge_trials_synthetic_immutable`(검증의 합성 여부 불변) · `knowledge_evidence_review_item` 이 출처 필드(source_type · csat_passage_sha256 · external_url · research_source_id · source_id · source_batch_id · attribution) 변경에도 재검토. 표 · 데이터 변경 없음
- 전부 RLS · anon/authenticated 권한 없음 · service_role 전용. 씨앗 `scripts/knowledge/import-seed.mjs`(재실행 안전). 설계 [SYSTEM](./methodology/SYSTEM.md) · [단계·검증](./methodology/README.md).

- **테이블**: **107** · **Views**: **11**(+ matview 4) · **Functions**: **360** · **인덱스**: **340** · **Migrations**: **528** · **용량 7,665 MB** (2026-08-31 DB 직접 쿼리 실측)
- RLS: 107 중 **106** enabled. 유일한 예외 `textbook_shelf_stats_meta` 는 anon 에 GRANT 되어 있지 않다.
- 주요 계열 — CTP 3종 `reading_fluency_log`·`csat_stage_gates`·`csat_item_attempts` · 추출신뢰 `word_familiarity` · 어원 `word_roots`·`word_root_links` · 추출품질 `extraction_judgments`
- 이전 기재(테이블 77 · view 7 · 함수 262 · migrations 72+)는 실측과 어긋나 있었다. **이 요약은 DB 쿼리로 재생성 가능한 값만 적는다.**

### 🧭 기출 학습자 세션 기록 (2026-09-17, migration `20260917200000_csat_session_records` · 계측 `20260917190000`)

학습자 `/csat` 세션 루프(docs/csat-learner-brief.md)의 풀이 기록. 기기(IndexedDB)가 먼저 쓰고 `POST /api/csat/session/record` 로 올린다.

| 표 | 열 | 제약 · 정책 |
|---|---|---|
| `csat_session_attempts` | `id` uuid PK · `user_id` → auth.users · `item_id` text(`2026#31`) · `type_id` · `correct` bool(null = 넘김) · `confused` · `sec` · `answered_at` | **UNIQUE `(user_id, item_id, answered_at)`** — 재전송·두 탭이 겹쳐도 한 행. 인덱스 `(user_id, answered_at DESC)` |
| `csat_review_queue` | PK `(user_id, item_id)` · `type_id` · `due_at` · `stage` 1\|2 · `updated_at` | 졸업하면 행 삭제. **`due_at` 은 코드가 계산한 값** — 합친 풀이를 시간순으로 다시 돌린 결과(`lib/csat/session/sync.ts#replayReviews`). DB 함수로 다시 계산하지 않는다(두 벌 금지) |
| `csat_learner_state` | PK `user_id` → auth.users · `record` jsonb(DissectionRecord v1 — 예측 · 공식 · 복습 큐 · 진행 중 세트 · 열람 · **학습 세션 `sessions[]`**(2026-10-08 G1 · jsonb 키 추가라 마이그레이션 없음 · 계약 [G0](./csat-learner/G0_LEARNING_CONTRACT.md))) · `updated_at` | **기출 해부 기록의 서버 사본**(2026-09-25, `20260925093000`). 기기(IndexedDB)가 먼저, 서버는 다른 기기에서 이어지게 하는 사본. 병합은 코드 하나(`lib/csat/continuity.ts#mergeDissection`) — DB 에서 다시 합치지 않는다. CHECK: version 1 · 1MB 미만. RLS 본인 행만. 경로 `/api/csat/state` |

두 표 모두 RLS **본인 행만**(`FOR ALL TO authenticated USING user_id = auth.uid()`) · `anon` 권한 회수(보안 권고 후속
`csat_session_records_revoke_anon`). 기존 `csat_item_attempts`(dcp 문항 uuid)·`csat_trap_attempts`(선지 단위 훈련)와는 다른 단위라 새 표다.
`funnel_events_event_check` 에 `csat_session_started/answered/explained/marked/finished` · `csat_paper_read` 추가(옛 `csat_overlay_*` · `csat_drill_*` 는 남김).

### 🧮 관리자 화면의 COUNT 폭주를 접는 두 자리 (2026-09-06)

| 무엇을 | 어디서 | 실측 | 대체한 것 |
|---|---|---|---|
| (상태 × register × CEFR) 건수 | `acp_article_rollup()` — **발행분만** 훑는 인덱스 스캔 1회 | 75ms · 30행 | ACP 콘솔의 카운트 **38개** |
| (유형 × 수준) 문항 수 + 해설 보유 수 | `textbook_shelf_inventory()` — 이미 있던 집계표 `textbook_shelf_inventory_mv`(20260831090000 · 30분 CONCURRENTLY 갱신) | 1.2초 · 136행 · 문항 656,984 | 교재 공장의 조회 **225회** |
| 그 집계표의 기준 시각 | `textbook_shelf_refreshed_at()` | 1.0초 | (아래 ⚠️ 시점 경고) |

`acp_article_rollup()` 은 `security definer` · `service_role` 만 EXECUTE
(`revoke all from public`) · `set statement_timeout to '30000'`.
학습자 경로로 나가지 않는다 — admin 게이트 뒤에서만 부른다.

**왜 필요했나.** PostgREST 는 `authenticator` 롤로 도는데 그 롤의 `statement_timeout` 이
**8초**다(`pg_db_role_setting` 실측: anon 3s · authenticated 8s · authenticator 8s).
8초를 넘긴 질의는 **메시지가 빈 오류**로 돌아오고, 앱은 그것을 `null` 로 받는다. 화면마다
수십 개를 동시에 던지면 큰 표부터 조용히 빠지고, 대시보드에서는 **가장 큰 파이프라인 넷**이
「—」로 보였다. 「2만 행쯤부터 죽는다」고 적었던 것은 틀렸다 — 진짜 규칙은 **8초를 넘으면
죽는다** 이고, 행 수는 그 대리 지표였을 뿐이다.

런타임 전수 훑기 5회에서 매번 **다른 화면**이 타임아웃으로 죽었고 고칠 때마다 부하가 옮겨
갔다 — 화면별 버그가 아니라 질의 수 문제라는 증거다.

⚠️ **재는 자리가 쓰는 자리와 같아야 한다.** 위 두 처방을 각각 `execute_sql`(=`postgres` 롤 ·
타임아웃 없음 · 캐시 워밍업)로 재고 설계했다가 두 번 다 틀렸다 — ACP 롤업은 직접 8,902ms
였으나 PostgREST 로는 **29,816ms**, CSAT 재고 함수는 직접 5,715ms 였으나 PostgREST 로는
**60,079ms** 였다. 판정은 반드시 앱이 쓰는 경로에서 낸다.

⚠️ **`csat_dcp_inventory()` 는 만들었다가 지웠다**([20260906001200](../supabase/migrations/20260906001200_drop_csat_dcp_inventory_superseded.sql)).
값은 맞았지만 앱 경로로 60초에도 안 왔고, **같은 표를 같은 축으로 이미 집계하던 matview** 가
있었다. 해설 판정도 저쪽이 더 엄격하다 — `COALESCE(NULLIF(explanation_ko,''),
NULLIF(rationale_ko,''))` vs 키 존재 검사(`answer_key ? 'explanation_ko'`). 차이 1,135건이고
저쪽이 옳다. **새 집계를 만들기 전에 먼저 찾아본다.**

⚠️ **matview 는 값이 맞아도 시점이 지금이 아니다.** 30분 갱신이라 드레인 직후에는 아직
반영이 안 됐을 수 있고, 그걸 모르면 "왜 안 늘었지" 로 읽는다. 그래서 화면은 눈금 아래에
`textbook_shelf_refreshed_at()` 의 시각을 함께 적는다(`StageGauge.note` · `AuthorView.inventoryAt`).
**`approx` 와 다른 종류의 경고다** — 값이 아니라 시점의 문제다.

적용 직후 확인: ACP 발행분 293 · CSAT 문항 656,984 · 해설 427,831 ·
**키/값 셈 불일치 0**(`answer_key ? 'explanation_ko'` 와 `->> is not null` 이 일치 = 적재 결함 없음).

### 📏 `quality_drift_checks` — M7 회전 표본 상태 (2026-08-31 신설)

[20260831130000](../supabase/migrations/20260831130000_quality_drift_rotating_sample.sql).
`book_id`(PK, FK→library_books CASCADE) · `checked_at` · `drift` · `failed_reason`.
RLS 켜고 **정책 없음 = service_role 전용**. 인덱스 `idx_qdc_rotation(checked_at)`.

야간 M7 이 전권(312) 대신 `checked_at` 이 가장 오래된 **40권/밤**만 다시 재고, 이 표가 그 순서를
기억한다. `drift IS NULL AND failed_reason IS NOT NULL` = 그 책은 30초 안에 못 쟀다는 뜻이다 —
**빈칸으로 두지 않는다**(조용한 실패 금지). 지표는 이번 밤 표본이 아니라 이 표 **전체**에서 낸다.

### 📰 `library_articles.source` 에 `europe_pmc` (2026-09-13, migration `add_europe_pmc_article_source`)

**왜 넓혔나.** 변형 가능(ND·NC 아님) 논증문 재고가 소스 2곳 · 1,485편이었고 사실상 PLOS 하나였다.
논증문을 늘리려는 시도는 두 번 **라이선스**에서 막혔다 — The Conversation 은 CC BY-ND 라
`display_only` 로 들어가 문항이 0개였고(2026-08-21, 신규 46편 전량), Aeon·Quanta·Knowable 도 ND/NC 였다.

Europe PMC 가 다른 점은 편수가 아니라 **필터의 위치**다:

```
LICENSE:"cc by" AND LANG:"eng" AND IN_EPMC:y   → 서버가 걸러 준다
```

DOAB 는 책마다 라이선스가 달라(변형 가능 33.6% · ND·NC 56.0% · 표기 없음 10.4%) 편당 판정을
따로 만들어야 하고, 그 판정이 한 번 느슨해지면 **오류 없이** 위법 교재가 나온다. 여기서는 질의에
박혀 있어 혼재가 애초에 들어오지 않는다. 본문도 PDF 가 아니라 `/{PMCID}/fullTextXML` 로 바로 나온다.

| 축 | 실측 2026-09-13 |
|---|---|
| CC BY × 영어 × 전문 보유 | 5,218,944편 |
| 그중 `PUB_TYPE:"review"` | 618,178편 (중복 발행처 제외 후 518,715) |
| 서론 발췌 규격 수확률 | **97.5%** (표본 40편 · `scripts/textbook/epmc-yield-probe.mjs`) |
| 소재 폭 | Frontiers in Psychology 4,951 · language/learning 6,319 · social/cultural 3,575 · climate/environment 3,183 · education 2,583 |

**넓히는 변경이라 기존 27개 값은 그대로 두고 하나만 더했다** — 기존 행은 전부 통과한다.

⚠️ **라이선스 관문이 네 겹이다.** 질의 · 목록(`epmcLicenseAllowed`) · 적재기(본문 XML 의 값을 다시
보고 **더 제한적인 쪽** 채택) · 적재 스크립트(규격·중복). 질의는 사람이 고칠 수 있고 고쳐도 오류가
나지 않으므로 한 겹으로 두지 않는다. 회귀가 `feed.filter` 에 `LICENSE:`/`LANG:` 유입도 막는다.

⚠️ **PLOS·Frontiers 와 겹친다.** 둘은 이미 배선돼 있고 Europe PMC 안에도 있는데, 열쇠 접두어가
달라(`plos:…` vs `europe_pmc:PMC…`) `source_id` 중복 검사로는 안 잡힌다. 목록기가
`NOT PUBLISHER:` 로 질의에서 뺀다(618,178 → 518,715 실측 확인).

어댑터 `packages/library-pipeline/src/ingest-article/europe-pmc.ts` ·
적재 `scripts/textbook/epmc-ingest.mjs` ·
커서 `scripts/textbook/data/europe-pmc-<feed>-cursor.json`(`HARVEST_CURSOR_REGISTRY` 등록됨) ·
회귀 21종.

### ⏱ 마이그레이션 파일명은 **UTC** 로 붙인다 (2026-09-06)

MCP `apply_migration` 은 버전을 **UTC 시각**으로 매긴다. 한국 시각으로 파일명을 지으면
원장(`supabase_migrations.schema_migrations`)과 아홉 시간 어긋나, 같은 인덱스가

- 원장에는 있는데 저장소에는 대응 파일이 없고
- 저장소에는 원장에 없는 버전의 파일이 남는다

이 되어 `db diff` 가 멀쩡한 객체를 계속 지우자고 한다. 실제로 그렇게 됐다 —
15:38 KST 에 적용한 `idx_la_band_id` 가 원장에 `20260906063831`(= UTC 06:38:31)로 남았고,
다른 세션이 그것을 **출처 불명의 고아 인덱스**로 보고 파일을 뒤늦게 채웠다.
같은 날 세 건이 다 그랬다(`idx_dcp_items_ref_id` · `idx_sd_meaning_ko_present` · `idx_la_band_id`).

**규칙: 적용한 뒤 원장에서 버전을 읽어 그 이름으로 파일을 만든다.** 손으로 짐작하지 않는다.

```sql
select version, name from supabase_migrations.schema_migrations order by version desc limit 5;
```

### 📐 `shared_dictionary` — 뜻 채움 카운트 부분 인덱스 + 첫 VACUUM (2026-09-06)

[20260906014615](../supabase/migrations/20260906014615_idx_sd_meaning_ko_present.sql) —
`idx_sd_meaning_ko_present (word) WHERE meaning_ko IS NOT NULL AND meaning_ko <> ''`.

`pnpm docs:db-stats` 가 이틀째 실패해 CLAUDE.md §DB 핵심 통계가 낡은 채였다. 원인은
부하가 아니라 **이 카운트 하나**였다:

| | 계획 | 시간 |
|---|---|---|
| 인덱스 전 | Seq Scan 49,244행 · buffers 19,801 | **11.2초** (PostgREST 8초 타임아웃 → HTTP 500) |
| 인덱스 후 | Index Only Scan · Heap Fetches 0 | **0.66초** (PostgREST 66ms) |

이 테이블은 **65열 · heap 155 MB**(행당 ~3.3 KB)라 열 하나만 걸러도 전체를 훑는다.
같은 이유로 `select('*')` 로 세면 head 요청인데도 모든 열을 투영해 689~8,144ms 가 걸렸다 —
좁은 열 하나로 세면 84~167ms 다. **느린 것은 DB 가 아니라 투영이었다.**

⚠️ `last_autovacuum` 이 **NULL** 이었다(한 번도 안 돌았음 · dead 8,630). 가시성 맵이 비어
전체 카운트조차 heap fetch 35,056 번을 했다. 사용자 승인으로 `VACUUM (ANALYZE)` 를
한 번 돌렸다 — 마이그레이션에는 넣지 않는다(스키마가 아니라 유지보수이고 트랜잭션 밖에서만 돈다).

### 📐 `library_articles` — 조판 풀 밴드 인덱스 (2026-09-06)

[20260906063831](../supabase/migrations/20260906063831_idx_la_band_id.sql) —
`idx_la_band_id (article_v_level, id)` · **3,648 kB**.

**조판이 통째로 멈춰 있었다.** `loadVolume` 이 권마다 던지는
`status in ('ready','published') AND article_v_level = $1 ORDER BY id` 가
전량 Seq Scan 이라 8초 statement timeout 을 넘겼다.

| 질의 (PostgREST 경유 · limit 1000) | 결과 | 시간 |
|---|---|---|
| `status` 만 + keyset(`order by id`) | 200 · 1,000행 | 6,184ms |
| `+ article_v_level = 9` (재고 **11편**) | **500 timeout** | 8,048ms |
| `article_v_level = 9` 만 | **500 timeout** | 8,308ms |
| `+ article_v_level = 4` (재고 856편) | **500 timeout** | 8,658ms |

**밴드가 붙는 순간 죽었다 — 그 밴드에 몇 편이 있든 상관없이.** 적용 후 같은 질의를
`explain (analyze, buffers)` 로 재면 `BitmapAnd(idx_la_band_id · idx_la_status_date)` →
Bitmap Heap Scan 으로 **59.275 ms** 다. 조판도 돌아왔다(V4 2단원 12문항 실측).

⚠️ **화면·회귀로는 안 보인다.** 조판을 실제로 돌려야 나타난다 — 원문 적격 게이트를 배선하고
V4 조판으로 검증하려다 발견했다(회귀 57종은 전부 통과하고 있었다). 같은 계열을 같은 날
한 번 더 고쳤다(`20260906080000` — `csat_dcp_items` 의 ref_id 선두 인덱스).
**거르는 곳과 인덱스를 타는 곳이 다르다**는 같은 교훈이다.

⚠️ **부분 인덱스로 좁히지 않았다.** `WHERE status IN ('ready','published')` 를 붙이면
21,839행(전체의 24%)만 담아 더 작지만, 그러면 조판의 status 조건과 **한 벌로 묶인다** —
그쪽이 바뀌는 순간 인덱스가 조용히 안 쓰이고 다시 8초 절벽으로 돌아간다. 지금 계획은
`idx_la_status_date` 와 BitmapAnd 로 엮이므로 status 조건이 바뀌어도 살아남는다.
(부분 인덱스 판 `20260906030000_idx_la_pool_band` 는 이 이유로 **철회했다** — 그 파일의
「이 표의 인덱스는 셋뿐」이라는 서술도 틀렸다. 마이그레이션 grep 으로 셌기 때문인데
실제 `pg_indexes` 에는 **10개**가 있다.)

⚠️ **이 마이그레이션 파일은 뒤늦게 채운 것이다.** 원격 이력에는 있는데 저장소에 대응 파일이
없었다 — 파일이 없으면 다음 사람이 "누가 언제 왜 만들었는지" 를 못 찾고 `db diff` 가 계속
이 인덱스를 지우자고 한다. `IF NOT EXISTS` 라 다시 돌려도 무해하다.

### 📐 `csat_dcp_items` — ref_id 인덱스 (2026-09-06)

[20260905235953](../supabase/migrations/20260905235953_idx_dcp_items_ref_id.sql) —
`idx_dcp_items_ref_id (ref_id, id)` · **31 MB**.

교재 조판(`loadVolume`)과 문항 드레인이 전부 `ref_id IN (…)` 으로 문항을 읽는데
**ref_id 로 시작하는 인덱스가 하나도 없었다.** 유일 인덱스가 `(kind, ref_id, type,
paragraph_idx)` 로 `kind` 가 선두라 ref_id 만으로는 못 탄다.

| 질의 (V7 · ref_id 100개 · LIMIT 1000) | 계획 | buffers | 시간 |
|---|---|---|---|
| `ref_id IN (…)` 만 | **Seq Scan 656,988행** | 95,790 | 99.3초 |
| `kind='article'` 추가 (코드 수정) | Index Scan | 9,513 | 36.1초 |
| 인덱스 추가 후 | Index Scan | 9,563 | **13.1초** |

페이지마다 이 값을 치르므로 V7(문항 284,534건) 조판이 statement timeout 으로 아예 안
만들어졌다 — **목표 지표를 잴 수 없는 상태였다.** 남은 13초는 이 인스턴스의 디스크 IO다
(read 4,646 페이지).

⚠️ 원격에는 `CREATE INDEX`(CONCURRENTLY 아님)로 적용했다 — MCP `apply_migration` 이
트랜잭션 안에서 돌아 CONCURRENTLY 를 못 쓴다. 적용 동안 이 테이블의 쓰기가 잠긴다.

### 🧹 인덱스 정리 — 798 MB 회수, 그리고 **지우면 안 되는 "미사용" 인덱스** (2026-08-31)

[20260831093411](../supabase/migrations/20260831093411_drop_unused_and_duplicate_indexes.sql) 로
8,463 MB → **7,665 MB**. 지운 8개는 근거를 세 갈래로 교차 확인했다 — 누적 스캔 0회
(`pg_stat_database.stats_reset` 이 NULL 이라 DB 생애 전체 누적이다) · 소비자 RPC 본문 · 생성 시점.

가장 큰 `idx_lav_lv` 754 MB 는 `(library_article_id, base_learning_value DESC)` 였는데,
**`base_learning_value` 로 정렬하는 소비자가 하나도 없었다**(RPC 4개 본문 전수 확인).
같은 `WHERE library_article_id = X` 를 형제 UNIQUE 가 3,252,863회 처리 중이다.

⚠️ **여기서 배운 것 — "스캔 0회" 만 보고 지우면 안 된다.** 0회 인덱스 중 넷은 **FK 자식 쪽**이라
남겼다(약 56 MB):

| 남긴 인덱스 | 받치는 FK | 지웠다면 |
|---|---|---|
| `idx_shared_words_vocab_ref` | `shared_words_library_book_vocabulary_id_fkey` SET NULL | 부모 1행 삭제 → `shared_words` 664,227행 seq scan |
| `idx_lbv_lemma` | `library_book_vocabularies_lemma_fkey` SET NULL | 사전 낱말 삭제마다 1,678,478행 |
| `idx_shared_words_lemma` | `shared_words_lemma_fkey` SET NULL | 〃 |
| `idx_shared_words_source_run` | `shared_words_source_run_id_fkey` SET NULL | 〃 |

**스캔 0회는 그 삭제가 아직 안 일어났다는 뜻이지 필요 없다는 뜻이 아니다.** 큐레이션
"→ 소스 GET" 이 `library_books` 를 DELETE 하는 구조라 실제로 밟는 경로다.
FK 판정은 `pg_constraint.conindid` 로 한다 — 한 인덱스가 **여러 FK** 를 받칠 수 있으므로
서브쿼리가 아니라 집계로 물어야 한다(`more than one row returned by a subquery`).

### 🔒 SECURITY DEFINER 뷰의 anon 노출 차단 (2026-08-31)

[20260831093427](../supabase/migrations/20260831093427_close_anon_exposure_on_definer_views.sql) —
`word_mislevel_signal` · `v_topic_word_salience` 가 `security_invoker` 가 꺼진 채 **anon 에 GRANT**
되어 있었다. 익명 키만으로 밑단 RLS 를 우회해 읽혔다는 뜻이다. 특히 전자는 `word_familiarity` —
**학습자의 known/unknown 응답**을 읽는다(가입자 3명이라 lemma별 집계라도 사실상 개인 이력).
`security_invoker = on` + `REVOKE` 두 겹으로 막았다. `service_role` 은 `rolbypassrls = true` 라
어드민·스크립트는 그대로 동작하고, 앱 코드 참조는 0건이었다.

과거 [20260614011809](../supabase/migrations/20260614011809_views_security_invoker.sql) ·
[20260709132237](../supabase/migrations/20260709132237_advisor_revoke_anon_definer.sql) 이 같은 일을
했는데 이 둘은 그물에 걸리지 않았다 — **뷰를 새로 만들 때마다 재확인이 필요하다.**

⚠️ 반대로 어드바이저 INFO "RLS 켜졌는데 정책 0개" 6종(`archaic_candidates` ·
`english_irregular_forms` · `noise_blacklist` · `st17_timetables` · `sw_comments` · `sw_players`)은
**의도된 상태다.** 뒤 셋은 과거 `FOR ALL TO anon USING(true)` 로 `sw_players.pass_hash` 가
anon 키에 읽히던 사고의 수정 결과이고, 회귀 테스트
`apps/web/src/lib/auth/__tests__/rls-surface.integration.test.ts` 가 그렇게 고정해 두었다.
앞 셋은 service_role 전용(RPC·스크립트)이다. **고치려 들면 사고를 되돌리는 셈이 된다.**

### ⛔ 스키마 드리프트 — RPC 8개가 없는 테이블을 참조 중 (2026-08-12 발견)

`20260719161409_drop_unused_empty_tables` 가 "빈 테이블 정리"로 13개를 `CASCADE` 삭제했다.
**비어 있음 ≠ 미사용** 이었다. 그리고 `DROP TABLE ... CASCADE` 의 함수 처리가 **두 갈래**로 갈려 결함이 두 종류로 나타났다:

| 함수의 반환 타입 | CASCADE 결과 | 증상 |
|---|---|---|
| `RETURNS int` · `void` 등 (본문에서만 테이블 참조) | **살아남는다** | RPC 가 남아 런타임에 `relation ... does not exist` |
| `RETURNS public.<table>` (테이블 **복합 타입**에 의존) | **함께 지워진다** | RPC 자체가 사라져 `function ... does not exist` |

`pending_words` 가 두 경우를 한 테이블에서 다 보여줬다 — `record_pending_words`(`RETURNS INT`)는 남고 `update_pending_word_status`(`RETURNS public.pending_words`)는 사라졌다. **테이블만 복원하면 후자는 여전히 없다.**

| 지워진 테이블 | 참조하는 RPC | 코드 접근 | 상태 |
|---|---|--:|---|
| `word_familiarity` | `extract_vocabulary_for_user_v2` · `set_word_familiarity` | RPC 경유 | ✅ **복원** ([20260812093000](../supabase/migrations/20260812093000_restore_word_familiarity.sql)) |
| `vocab_raw_texts` | — | 8곳 | ✅ **복원** ([20260812101500](../supabase/migrations/20260812101500_restore_vocab_raw_texts.sql)) — `publish.ts` 가 발행 세트 **출처 인용**을 이 테이블로 붙인다(라이선스 표기) |
| `word_lexicon` | `regenerate_auto_curated_set` · `reject_word_lexicon_insert` | 9곳 | ⚖️ **복구 안 함** — 삭제가 정당했다(의도적 동결). 단 유물이 남았다 → 아래 §word_lexicon |
| `classes` · `class_members` | `join_class_by_code` · `is_class_member` · `is_class_teacher` | 3곳 | ✅ **복원** ([20260812124500](../supabase/migrations/20260812124500_restore_class_data_model.sql)) — 원본이 **선반영**(화면보다 먼저 만든 테이블)이라 비어 있었고, 그 뒤 P4.2 에서 화면이 생겼다 |
| `pending_words` | `record_pending_words` (생존) · `update_pending_word_status` (**CASCADE 로 함께 삭제**) | 3곳 | ✅ **복원** ([20260812133000](../supabase/migrations/20260812133000_restore_pending_words.sql)) — 테이블 + 사라진 RPC 둘 다. ⚠️ RLS 가 own 뿐이라 **admin 이 남의 항목을 못 본다**(별건) |
| **`csat_item_attempts`** | `grade_dcp_item` · `derive_learner_stage` | 2곳 | ✅ **복원** ([20260812113000](../supabase/migrations/20260812113000_restore_csat_item_attempts.sql)) — **가장 심각했다**: `derive_learner_stage` → `prescribe_today` 로 전파돼 **hub "오늘" 처방이 전 학습자에게 실패**했다 |
| `reports` | — | 1곳 | ⚠️ `admin/layout` 은 try/catch 로 안전(뱃지만 0) |
| `dictation_sessions`·`dictation_items`·`achievements`·`user_level_progress` | — | 0곳 | ✅ 정당한 삭제 |
| `assignments` | — | 0곳 | ⏸ **의도적 미복원** — classes 와 같은 선반영이나 P4.3(과제 배포) 미구현. 지금 되살리면 또 지워질 빈 테이블이 하나 늘 뿐이다. DDL 은 원본 마이그레이션 21~29행 |

**교훈**: 테이블을 지우기 전에 `pg_proc.prosrc` 를 검색해야 한다. 행 수 0 은 미사용의 증거가 아니다.

`vocab_raw_texts` 는 그 이유를 가장 잘 보여준다 — 실제로 **비어 있었던 것은 사실**이었다(VCB 런 1건이 Method B = AI 생성 시드라 파일 업로드가 없었다). 틀린 것은 판정이 아니라 **추론**이었고, 정작 그 테이블은 발행 세트의 출처 인용을 붙이는 현행 경로였다.

```sql
-- 지우기 전 필수 점검 ①: 본문에서 참조하는 함수 (CASCADE 가 **지우지 않아** 남아서 깨진다)
select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.prosrc ilike '%<table>%';

-- 필수 점검 ②: 그 테이블 타입을 반환하는 함수 (CASCADE 가 **함께 지운다** → 복원 시 같이 살려야 한다)
select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.prorettype = 'public.<table>'::regtype;

-- 필수 점검 ③: 앱·패키지·스크립트 코드 참조
--   grep -rn "from('<table>')" apps packages scripts
```

**점검 ②를 빠뜨리면 복원이 절반만 된다** — `pending_words` 를 복원했는데
`update_pending_word_status` 가 없어 admin 상태 전환이 여전히 실패하는 상황이 그것이다.

#### csat_item_attempts — 가장 심각했던 항목 (hub "오늘" 전면 실패)

전파 경로:

```
csat_item_attempts (없음)
  └─ derive_learner_stage    SELECT avg(is_correct::int) FROM csat_item_attempts → 42P01
       └─ prescribe_today    line 9 에서 전파 → hub "오늘" 처방이 모든 학습자에게 실패
  └─ grade_dcp_item          INSERT ... RETURNING → 42P01 (DCP 구문 연습 채점 불가)
```

**왜 3주 넘게 아무도 몰랐나** — `prescription-actions.ts` 가 실패 시 하드코딩 폴백을 반환한다:
`stage 'S1' · 0분 · due 0 · 후보 [] · DCP 비활성`. 그 값이 **신규 학습자의 정상 상태와
완전히 같아서** 화면상 구별이 불가능했다. mock 보다 나쁘다 — mock 은 가짜임을 코드가
인정하지만 이건 **계산 실패를 계산 결과처럼** 반환했다.

**검증에서 배운 것**: 복원 후 첫 사용자의 stage 가 `'S1'` 으로 나왔는데 **그건 폴백값과 같아
아무것도 증명하지 못한다.** 시드 계정(`runtime-test-0705`, wpm 160 · fluency 3행)으로
다시 재서 **`'S3'`** 을 받은 뒤에야 "계산이 실제로 돌았다" 가 증명됐다. 복원 검증은
**폴백과 다른 값이 나오는 입력**으로 해야 한다.

##### ⚠️ 그 복원은 절반만 맞았다 — 채점은 10일 더 죽어 있었다 (2026-08-22)

복원이 원본 DDL 을 **그대로** 되살리면서 `question_id → quiz_questions` FK 도 함께 왔다.
그런데 `grade_dcp_item` 은 그 컬럼에 `csat_dcp_items.id` 를 넣는다. 그래서 42P01(테이블 없음)이
**23503(FK 위반)** 으로 바뀌었을 뿐 INSERT 는 여전히 100% 실패했다:

```
insert or update on table "csat_item_attempts" violates foreign key constraint
"csat_item_attempts_question_id_fkey"
DETAIL: Key (question_id)=(5d268e14-…) is not present in table "quiz_questions".
```

`gradeDcpItem` 이 이 예외를 `{correct:false}` 로 바꾸므로 **학습자가 정답을 맞혀도 화면은
"아쉬워요" 를 띄웠다.** 관측 0행은 "아무도 안 풀었다" 가 아니라 **"풀어도 안 남았다"** 였다.

당시 검증이 놓친 이유는 분명하다 — `derive_learner_stage` 와 `prescribe_today` 만 확인하고
**채점을 한 번도 돌려 보지 않았다.** 두 함수는 `csat_item_attempts` 를 *읽기만* 하므로
테이블이 있으면 통과한다.

수정: [20260822013136](../supabase/migrations/20260822013136_dcp_attempts_and_choice_grading.sql) 이
`dcp_item_id`(FK → `csat_dcp_items`, `ON DELETE SET NULL`)를 신설하고 `grade_dcp_item` 이
그쪽에 쓰게 했다. **두 문항 세계가 한 컬럼을 나눠 쓰면 FK 를 어느 쪽에도 못 건다.**
`SET NULL` 인 이유는 `refresh-dcp-items` 가 문항을 재생성하면 id 가 바뀌기 때문 —
링크만 끊고 행은 남겨야 `derive_learner_stage` 의 정답률이 유지된다.

회귀: [dcp-grade-records.integration.test.ts](../apps/web/src/lib/learner/__tests__/dcp-grade-records.integration.test.ts) —
**실제 학습자 세션으로 채점을 돌려 행이 생기는지 센다.** 정의를 읽지 않는다.

**침묵 제거**: `TodayPrescription.unavailable` 플래그 신설 + 카드가 폴백임을 고지 +
[회귀 테스트](../apps/web/src/components/home/__tests__/TodayPrescriptionCard.test.tsx)가
"정상 화면과 실패 화면이 실제로 달라야 한다"를 강제한다.

#### word_lexicon — 삭제는 정당했고, 남은 것은 유물과 고아 데이터다

13개 중 유일하게 마이그레이션이 **"frozen table"** 로 따로 분류한 항목이고, 그 판단이 맞았다.
남아 있던 트리거 함수가 자기 사유를 적어 두었다:

> `word_lexicon is FROZEN since lexicon-phase-1 (20260520). New words must go to shared_dictionary instead.`

[docs/proposals/lexicon-unification/README.md](./proposals/lexicon-unification/README.md) 가 *"v2.1과 v3.1은 양립 불가 → v2.1 폐기 또는 보존 결정 필요"* 라 했고 **v3.1이 채택**됐다. 이관은 끝나 있다 — `shared_dictionary` 45,682행 · `lexicon_clean` 455,152행 · `lexicon_clean` 을 쓰는 RPC 8개.

**정리한 것**
- `apps/web/src/lib/lexicon/` (4파일 806줄) **삭제** — 폐기된 v2.1 클라이언트. import 0곳(심볼 단위 전수 확인: `CefrLevel`·`FrequencyTier` 는 다른 5곳에 각자 정의돼 있어 무관).
- 시드 스크립트 2개는 **지우지 않고 동결 명시** — KICE 빈도를 되살리는 유일한 경로다.

**남긴 것 (별도 판단 필요)**

| 유물 | 왜 남겼나 |
|---|---|
| `word_frequency_stats` 5,421행 · `lexicon_source_tags` 5,421행 | **KICE 수능 13년 출현 통계**인데 `lexicon_id`(uuid)가 가리킬 부모가 없고 `lexicon_clean` 은 `word`(text) 키라 연결 불가. → **2026-08-15 부분 정정**(아래) |
| `regenerate_auto_curated_set` | 앱 호출 0곳(service_role 전용)이나 `word_lexicon JOIN lexicon_source_tags JOIN word_frequency_stats` 를 읽는다. → **2026-08-15 확인: KICE csat 세트 4개의 재생성 경로이고, `word_lexicon` 부재로 지금 실패한다**(컴포저가 대체) |

**정정 — 단어 정체가 다 유실된 것은 아니었다 (2026-08-15)**

위 표는 `metadata` 에 `years_appeared` 만 있다고 적었으나 실측하면 **`question_history`**
({연도: [문항번호]})도 5,421행 전부에 있고, `lexicon_id` → 단어를 잇는 **다리가 하나 살아 있었다**:
`shared_words.lexicon_id` (깨진 RPC 가 발행 시 넣어 둔 값).

| 조치 | 결과 |
|---|---|
| 다리로 이을 수 있는 lemma 를 `lexicon_frequencies.metadata.question_history` (lemma 키·생존)로 이관 | **673 lemma 구조** (`question_history_rescue` 표시 부착) |
| 이을 수 없는 것 | 5,421 중 **87% 영구 소실** — 발행 세트에 없던 단어의 문항 이력 |
| 구조 후 | KICE 4 세트를 컴포저로 **정확 재현**(430·361·234·362) — `exam-items` blueprint 의 `question_nos` 필터 |

⚠️ `scripts/lexicon-v2.2/kice-csat-seed.ts` 를 다시 돌려 `lexicon_frequencies.metadata` 를 덮어쓰면
구조한 것도 함께 날아간다. 상세: [VCB_REDESIGN.md §3.5](./VCB_REDESIGN.md)
| `reject_word_lexicon_insert` | 트리거는 이미 사라졌고(CASCADE) 함수만 남은 유물. 무해하나 오해를 부른다 |


**원문 실측으로 교체 — 목록이 빈도를 자처하고 있었다 (2026-08-21 · v06.330)**

위 구조 작업이 살린 `question_history` 는 그대로 살아 있지만, 같은 행의 **빈도 컬럼들은 빈도가 아니었다.**
`kice_csat`(source_id=1)은 문항별로 골라 적은 **핵심어 목록**이었고 컬럼 이름만 빈도였다:

| 컬럼 | 실제로 들어 있던 값 | 근거 |
|---|---|---|
| `raw_count` | 등장 **연도 수** (최댓값 9 — 13개년인데) | 컨슈머 `resolve.ts` 도 그렇게 읽는다 |
| `normalized_freq` | 연도비율 × 10000 (9/13→6923.08) | 토큰과 무관 |
| `appears_every_year` | **3,369행 전부 false** | 매년 나오는 낱말이 하나도 없다는 뜻 |
| 수록 범위 | `social` 은 2014 한 해만. `people`·`time`·`make`·`world` 는 **아예 없음** | 원문에는 13개년 전부 등장 |

원본 .txt 13개년(2014~2026)을 WLP 로 토큰화해 **실측으로 교체**했다
(`scripts/dict/csat-corpus-build.mjs` → `-diff.mjs` → `-apply.mjs`, 셋 다 재실행 안전).

| | 이전 | 이후 |
|---|---|---|
| 행 수 | 3,369 | **5,300** (실측 5,046 + 원문 미확인 254) |
| `raw_count` (연도 수) | 최대 9 · 불일치 1,366 | 최대 **13** · 실측 정정 |
| `normalized_freq` | 연도비율×10000 | **토큰 per 10k** (0.33~68.95) |
| `appears_every_year` | 0건 | **58건** |
| `question_history` | 673 | **673 보존** |

⚠️ **`raw_count` 에 토큰 빈도를 넣지 말 것.** `resolve.ts` 의 `spec.min_years` 가 이 컬럼을 읽는다 —
축을 바꾸면 `min_years: 3` 이 조용히 "3회 이상 등장" 이 되어 **오류 없이 세트만 헐거워진다.**
토큰 빈도는 `normalized_freq` 와 `metadata.token_count`·`by_year` 에 있다.

**원본의 함정 둘** (같은 자료를 다시 세는 사람을 위해): `2023`·`2024`·`2026` .txt 는 **홀수형+짝수형이 한 파일**에
들어 있어 그대로 세면 그 세 해만 빈도가 2배가 된다(연도 수는 안 변해서 눈에 안 띈다). `2014_B.txt` 는
`2014_A.txt` 와 **바이트 동일** — B형 추출 사고이고 B형 지문은 확보돼 있지 않다. 둘 다 빌더가 처리한다.

**한계 (실측)**: `scientists`·`workers` 처럼 문장 중간에서도 대문자로만 관측된 굴절형 77종(**159토큰 · 0.53%**)은


**정정 — 2014 는 두 회분인데 한 회분만, 그것도 이름과 반대로 들어 있었다 (2026-08-22)**

2014학년도는 영어가 **수준별 A/B 로 나뉜 유일한 해**다(2015학년도부터 통합). 원본 폴더의
`2014_A.txt` · `2014_B.txt` 는 바이트가 같아 "B형 추출 사고" 로 보고 B 를 버렸는데, PDF 에서
다시 뽑아 어휘 일치도를 재니 **반대**였다:

| 비교 | 어휘 일치도 |
|---|---|
| 기존 `2014_A.txt` ↔ **B형 PDF** | **99.8%** |
| 기존 `2014_A.txt` ↔ A형 PDF | 25.3% |

두 파일 모두 **B형**이고 **A형은 한 번도 추출된 적이 없었다.** ⚠️ 파일 이름을 근거로 쓰지 말 것 —
여기서는 이름이 내용과 반대였다. A형을 `pdftotext` 로 뽑아(`2014_Aform.txt`) 코퍼스에 더했다.

| | 이전 | 이후 |
|---|---|---|
| 내용어 토큰 | 29,876 | **31,359** |
| `kice_csat` 실측 행 | 5,192 | **5,254** |
| 전 연도(13개년) 등장 | 58 | **65** |

A형에만 있던 **표면형 521종**이 새로 들어왔지만 원형으로 접으면 **새 lemma 는 83종**이다
(books→book 처럼 대부분 기존 표제어로 접힌다). 추정 521 을 그대로 적었으면 6배 부풀린 수치가 됐다.

한글은 `pdftotext` 가 Adobe-Korea1 CMap 을 못 찾아 유실되지만, 어휘 추출은 영문만 쓰므로 무해하다.


**나머지 13개년도 같은 방법으로 검증했다 (2026-08-22)** — `scripts/dict/csat-source-verify.mjs`
(각 PDF 를 `pdftotext` 로 뽑아 .txt 와 어휘 Jaccard 일치도 비교, 읽기 전용).
2014 에서 이름이 내용과 **반대**인 사례가 실제로 나왔으므로, 코퍼스가 서 있는 원본 전체를 다시 봤다.

| 결과 | |
|---|---|
| 이름과 내용이 맞는 파일 | **14/15** (일치도 99.1~100%) |
| 새로 발견된 불일치 | **0건** |
| 알려진·처리된 불일치 | 1건 (`2014_A.txt` — 내용은 B형, `KNOWN` 에 명시) |
| 대응하는 .txt 가 없는 PDF | **0건** (빠진 회분 없음) |

2위 후보와의 일치도가 21~25% 로 크게 벌어져(1위 99%+) 오탐 여지가 없다.
검사는 **새 불일치에만 실패**하도록 `KNOWN` 예외를 둔다 — 영구 실패로 두면 아무도 안 본다.

**후속 — 결손 낱말 146 등재 (2026-08-21)**

위 결손 272종을 `scripts/dict/csat-dict-drain.mjs` 로 처리했다(`drain-article-lemmas.mjs` 와 같은 청크 형식).

| 단계 | 수 |
|---|---|
| 결손 후보 | 272 |
| `unresolved_dict_words` 해소기가 푼 것 | **44** (굴절·철자 변이 — `math`→`mathematics` 등) |
| Claude Code 가 판정 | 228 |
| `skip` (인명 `plato`·`napoleon` · URL 조각 `fffbg`·`goldbeachseaworld` · 굴절형 `advertisers`) | **82** |
| **사전 등재** | **146** (`source='ai-generated'` · `classified_by='claude_code_opus_5'` · `verified=false`) |

**해소기를 반드시 먼저 통과시킨다** — 결손 목록은 "표제어가 없다" 까지만 보는데 학습자 경로는
`resolve_dict_headword` 로 굴절형을 푼다. 안 거치면 이미 풀리는 낱말을 중복 등재해 품질을 되레 깎는다.

등재 후 `csat-corpus-diff` → `-apply --commit` 을 다시 돌려 빈도를 붙였다
(`lexicon_frequencies.lemma` 가 `shared_dictionary(word)` FK 라 **표제어가 먼저 있어야 빈도가 들어간다**).
결과: `shared_dictionary` 47,591 → **47,737** · `kice_csat` 5,300 → **5,446행**(실측 5,192 + 미확인 254) ·
`kice-csat-13y` **5,192** · **등장연도 불일치 0**.

남은 결손 125종은 인명·URL 조각·OCR 파편이라 등재 대상이 아니다.
인명(`charles`·`rhodes`)과 형태만으로 갈리지 않아 접지 않았다. 원형(`scientist`)에 그만큼 과소 반영된다.

**부수 발견 — vendor 목록에 기출 근거가 없다.** `csat-prep-core-2k` 1,838 중 **678(37%)**,
`csat-prep-ext-1.8k` 1,097 중 **424(39%)** 가 13개년 원문에 없다. 지우지 않고 `frequency_data_sources.citation`
에 비율을 적었다 — 출처 미확정 placeholder 라 교육적 타당성 판단은 별개다.

새 태그: `kice-csat-13y` **5,046** (기출 원문 등장) · `kice-csat-core-4y` **1,378** (4개년 이상 반복).
사전 결손 **272종**(`math`·`uncover`·`internalize`·`forager`·`upcycling` 등)은 `scripts/dict/csat-corpus/diff.json`
에 남겼다 — 별도 드레인 대상.

**재생성 방향(보류)**: 원천(`data/seed/kice-csat/*.xlsx` · `data/import/kice-csat-*.csv` — 둘 다 gitignore)이 있으면 parse → aggregate → seed 3단계로 되살릴 수 있다. 단 적재 대상을 **`lexicon_clean`(word 키)으로 재배선**해야 한다 — `word_lexicon` 복원은 동결 결정에 역행한다.

**부수 원칙 — 보조 지표가 본체를 죽이지 않게.** `/admin/vocab/sources` 가 통째로 500 이었던 직접 원인은 테이블 부재가 아니라 `fetchSources` 가 `run_count` 뱃지 집계 실패를 `throw` 한 것이었다(이미 손에 든 소스 목록까지 버렸다). `admin/layout.tsx` 가 `reports` 뱃지를 try/catch 로 감싸 0을 반환하는 쪽이 옳은 형태다. 계약은 [sources-resilience.test.ts](../apps/web/src/lib/vcb/__tests__/sources-resilience.test.ts) 5건이 고정한다.

### 🎯 추출 품질 — 바인딩 수리 + 판정 하네스 (2026-07-18)

P0 심층 평가(`docs/AI_CONTEXT/diagnostics/ext_quality_p0_20260718.md`)로 발견·수리. **표제어 바인딩 결함**: `select_*_vocab` 가 pre-stem 된 `bv.lemma`(파생/부정접두 과잉 축약)를 바인딩 → 학습자에게 반대 뜻 노출(발행 782 오바인딩·36 반의어 플립).

| 객체 | 종류 | 역할 |
|---|---|---|
| `select_book_chapter_vocab`·`select_article_vocab` | 함수(수정) | JOIN 시 **표면형이 자체 quality 표제어이면 그것으로 바인딩**(아니면 `resolve_dict_headword` 폴백). 782/782 재바인딩·+143 회수. migration `fix_extraction_surface_headword_binding` |
| `extraction_judgments` | 테이블(RLS enabled) | Q3/Q5 판정 하네스 골든 라벨. blind in-cap/out-of-cap 판정 + composite/sort_order 스냅샷(가중 변경 회귀 대조). migration `create_extraction_judgments_table` · RLS 정책은 하네스 UI(D3) 착수 시 admin grant |

### 🎯 추출 신뢰 — 학습자 교정 계층 (2026-07-16, 2단계)

3 추출 경로(책 `select_book_chapter_vocab`·글 `select_article_vocab`·BYO `extract_vocabulary_for_user_v2`)를 공유 해소기 `resolve_dict_headword`(direct→cluster→규칙역굴절→파생strip) + `infer_form_pos`(형태→POS sense 선택)로 **통합**. 그 위에 학습자 교정:

| 객체 | 종류 | 역할 |
|---|---|---|
| `word_familiarity` | 테이블(RLS·PK user+lemma) | 학습자 알아요/몰라요 판정 — **lemma 단위**(형태 무관). verdict·판정당시 v_level |
| `set_word_familiarity` | RPC(DEFINER) | `auth.uid()` upsert. authenticated만 |
| `word_mislevel_signal` | VIEW | known_ct/unknown_ct ↔ dict_v_level → 과대/과소난이도 후보 집계 |
| `extract_vocabulary_for_user_v2` | 함수(수정) | `verdict='known'` 단어 추출 제외(BYO) |

### 🏛️ 어원(root) 축 (2026-07-17, migration `20260717140000`)

시중 어원 단어장 대응 + 파생어 인식. 공개 표준 어근(무저작권).

| 객체 | 종류 | 역할 |
|---|---|---|
| `word_roots` | 테이블(RLS 공개읽기) | 라틴/그리스 어근 인벤토리. origin·meaning_en·gloss_ko·variants. **181행 시드** |
| `word_root_links` | 테이블(RLS·PK word+root_id) | 단어↔어근 매핑(멱등·다중 root). affix_type·confidence. **2,767 링크** |
| `shared_word_sets` `etymology-core` | 발행 세트 | "어원으로 익히는 핵심 영단어" 1,500단어·159 어근 챕터(category `etymology` — first-class, migration `20260717150000`) |

> 생성 도구: `scripts/dict/roots-seed.mjs`(어근 시드) · `roots-map.mjs`(파생어 매핑) · `roots-publish-set.mjs`(세트 발행). curation_query `{org:'root'}` 문서화(RPC 실행축 확장은 후속).

### 🧭 CTP — CSAT Track Pipeline 데이터모델 (2026-07-10, migration 3건)

기존 4 파이프라인(LCP·ACP·VCB·VRL) 산출물의 **소비자** 계층. 근거: [ctp_p0_20260709.md](./AI_CONTEXT/diagnostics/ctp_p0_20260709.md).

| 객체 | 종류 | 역할 |
|---|---|---|
| `library_articles/books.syntax_score` | jsonb 컬럼 | ① 구문 난이도(문장 p90·절 깊이) — 자체 정규식 산출 |
| `csat_stage_catalog` | VIEW | ② stage_band(S1–S4) 파생 — article=register 우선, 도서 v7-9=S4. 139항목 |
| `quiz_questions.type` +`order`/`insert` · `+item_role` | CHECK·컬럼 | ③ DCP 결정론 문항(order/insert) + 역할(practice/verify) |
| `reading_fluency_log` | 테이블(RLS) | ④ 유효 WPM(comprehension_ok). ⚠ 기존 `reading_sessions`(읽기플랜)와 별개 |
| `csat_stage_gates` | 테이블 | ⑤ 게이트 임계(stage×metric · is_locked=false 권장값 9행) |
| `csat_item_attempts` | 테이블(RLS) | ⑦ per-item 응답 + error_cause(vocab/parsing/structure/inference/timing) |

> **학습자 stage 는 컬럼 저장 금지** — `csat_stage_gates` 전 지표 통과 최대 단계를 매 요청 실시간 파생(§9 R(t) 동형). stage_band(콘텐츠 메타)만 저장 OK.

### 🔒 RLS 보안 상태 (v06.117 — security advisor ERROR 0)

`public` 스키마 RLS 비활성 8 테이블(전부 anon SELECT+INSERT 권한 노출)을 하드닝. 마이그레이션 `20260703120000_p0_security_rls_hardening` + `20260703120010_p0_drop_p5a_backup_table`.

| 테이블 | 조치 | read 정책 |
|---|---|---|
| `vocaflow_levels`·`vocaflow_tracks`·`vocaflow_domains`·`vocaflow_skills` | RLS on | authenticated read (앱 DiagnosticClient·admin) |
| `vrl_data_integrity_concerns` | RLS on | admin 전용 read (`user_profiles.role='admin'`) |
| `noise_blacklist`·`english_irregular_forms` | RLS on, 정책 없음(락) | 클라이언트 직접 read 없음 — SECURITY DEFINER RPC·service_role bypass |
| `shared_dictionary_p5a_backup_20260620` | **DROP** | 추출 P1~P4 백업본 목적 종료 |

(`archaic_candidates` 는 기존 RLS on·정책 0 유지 — 서비스롤/DEFINER 경유 read.)

**`lookup_word_meaning(text)` 단계 순서 (v06.36 · [20260816045450](../supabase/migrations/20260816045450_publish_lookup_prefers_registered_inflections.sql))** — `direct` → **`cluster`(사전 등재 굴절형)** → `inflection`(규칙 생성) → `variant` → `derivation` → … 순. **`cluster` 가 `inflection` 보다 앞이어야 한다** — 뒤에 있던 동안 발행 세트 210행이 틀린 표제어에 묶였다(`dying`→dye "염색하다" · `lying`→lye "양잿물" · `riper`→rip "찢다"). `resolve_dict_headword` 의 L2→L3 순서와 같은 정책이다: **명시된 데이터가 생성된 추측을 이긴다.** 백필분 원본은 `backup.published_lemma_rebind_20260815`(190행).

**`regexp_quote(text)` (v06.36 · [20260815092528](../supabase/migrations/20260815092528_template_examples_residue_escaped_headwords.sql))** — POSIX ERE 메타문자 이스케이프. IMMUTABLE·STRICT·`search_path=''`. **`shared_dictionary.word` 를 정규식에 문자열 연결하는 모든 경로는 이 함수를 경유한다** — 표제어 216종이 괄호·물음표를 갖고 있어, 안 거치면 괄호가 그룹으로 해석돼 조용히 매칭을 벗어난다(20260815093000 이 이 이유로 39행을 놓쳤다).

**`backup` 스키마 (v06.36 · [20260815082723](../supabase/migrations/20260815082723_backup_template_examples_before_purge.sql))** — 되돌릴 수 없는 대량 DML 직전 원본을 담는 곳. 현재 `backup.template_examples_20260815` 1종(8,403행 · 2.3 MB · 템플릿 예문 퍼지 원본). **public 이 아닌 이유**: PostgREST 노출 대상이 아니라 새 클라이언트 표면·RLS 정책이 생기지 않는다. 위 `shared_dictionary_p5a_backup_20260620` 처럼 public 에 두면 하드닝 대상이 된다. 목적 종료 시 `DROP SCHEMA backup CASCADE`.

**v06.148 admin read 정책 4건** (`20260706010000_vrl_admin_read_policies`): `is_admin()` SECURITY DEFINER 헬퍼(자기참조 재귀 방지) 기반으로 `user_level_snapshots`·`user_profiles`·`user_diagnostic_results`·`vrl_diagnostic_tests`(비활성 포함)에 admin SELECT 추가 — `/admin/vrl/*` 하위 페이지 직접 read 정상화. 본인(own) 정책은 유지.

**v06.164 DEFINER 함수 EXECUTE 잠금** (`20260708120000` + `20260708120500`): 보안 advisor 후속 — anon 키 공개로 앱 인증 우회 호출 가능하던 무가드 SECURITY DEFINER 9종 잠금. 쓰기 3종(`enrich_shared_dictionary`·`regenerate_auto_curated_set`·`process_library_pipeline_batch`) → service_role 전용. admin 읽기 6종(`admin_vrl_*`) → anon 회수·authenticated 유지. ⚠️ 함수 EXECUTE 기본 PUBLIC grant라 `REVOKE FROM anon` 무효 → `REVOKE FROM PUBLIC` 필수.

**v06.34 search_path 고정 58종** (`20260908042344`): advisor `function_search_path_mutable` 해소 — public 함수 58개에 `set search_path = public, extensions, pg_temp`. 58개 전부 SECURITY **INVOKER** 였다(DEFINER 0) — 권한 상승이 아니라 위생 항목. 안전 근거: 타 스키마 참조 0 · 미자격 확장 함수 호출 0. ⚠️ 이 DB 는 `pg_trgm`·`fuzzystrmatch`·`btree_gin`·`pgstattuple`·`pg_net` 이 **public 에** 설치돼 있어 `extensions` 만 넣으면 안 된다. `pg_temp` 는 반드시 맨 뒤. 회귀 `advisor-hygiene.integration.test.ts`.

**v06.34 FK 부분 인덱스** (`20260908051907`): `idx_sw_source_queue_id` on `shared_words(source_queue_id) where source_queue_id is not null`. 전체 인덱스가 아닌 이유 — 681,023행 중 채워진 행 1,998(0.29%)이라 btree 가 NULL 679,025개를 담아 ~15MB 가 된다. 부분 인덱스 실측 **64 kB**. advisor 의 unindexed_foreign_keys 를 따를 때 **채움률을 먼저 볼 것.**

**v06.34 무가드 쓰기 DEFINER 27종 PUBLIC 회수** (`20260903121358` 시도 → `20260903121759` 실효): 2026-09-03 실측 — public 스키마 SECURITY DEFINER **147종 중 anon 119 · authenticated 137** 이 실행 가능했고, 그중 **쓰기를 하면서 권한 가드가 없고 anon 에 열린 것이 27종**이었다. `purge_ghost_vocab`(가드 없는 DELETE) · `update_user_v_level(p_user_id,…)`·`auto_promote_track_level_for_user`(미로그인자가 임의 사용자 조작) · `refresh_textbook_shelf_stats`(14초 풀스캔을 anon 이 무제한 트리거 — 같은 날 인스턴스를 굶겨 죽인 그 쿼리다, `20260903114408` 참조). **결과: anon 119 → 92 · authenticated 137 유지 · 무가드 anon 쓰기 27 → 0.** 회귀 36 tests 통과(RLS 표면 14 · 저작권 경계 8 · 권한상승 8 · RPC 호출부 6).

⚠️ **위 v06.164 의 경고를 그대로 반복했다** — 먼저 `REVOKE FROM anon` 을 걸었고 마이그레이션은 성공했지만 anon 실행 가능 수가 119 → 116(3종)에 그쳤다. ACL 의 `=X/postgres`(PUBLIC 부여)가 남아 `purge_ghost_vocab` 이 anon 호출에 **200 을 돌려주며 실제로 실행됐다.** 권한 변경은 마이그레이션 성공이 아니라 **`has_function_privilege()` 재측정 + 실제 anon 키 호출**로 검증할 것.

⚠️ **`admin_*` 18종은 일부러 남겼다** — anon 에 열려 있으나 본문 `IF NOT is_admin_or_curator() THEN RAISE EXCEPTION 'Forbidden'` 이 막는다(anon 호출이 실제 'Forbidden' 을 받는 것 확인). 다음 차수.

⚠️ **`csat_items_public` 은 advisor 의 유일한 ERROR(`security_definer_view`) 지만 오탐이다** — SECURITY DEFINER 인 것이 **의도된 저작권 경계**다. 기반표는 `csat_items` 이고 그 유일한 정책이 `csat_items_read {authenticated} SELECT USING (false)` 라 학습자에게 0행이며(anon 은 정책 자체가 없다), 학습자는 이 뷰로만 안전 컬럼(`answer`·`points` 등)을 읽는다 — `passage`·`choices` 는 뷰에 없고, **`stem` 은 2026-09-25 부터 컬럼 권한으로 닫혔다**(`20260925120000_csat_items_public_hide_stem` · 144문항 발문에 영어 원문 · authenticated 는 id·exam_id·no·section·in_scope·type_id·answer·points·high_score 만 SELECT). `security_invoker` 로 바꾸면 기반표 RLS 가 뷰에 적용돼 **`learner.ts`·`heatmap.ts`·`overlay.ts`·`session/catalog.ts`·`dissect-catalog.ts` 가 전부 0행**이 된다. **고치지 말 것.** 2026-09-20 재확인(뷰 `reloptions = {security_invoker=false}` 는 명시 설정이다).

**v06.34 기본 권한 하드닝 — 세 번째 반복을 끝냈다** (`20260919231528` · `20260919231822` · `20260919232557`, 2026-09-20): 위 v06.164 와 v06.34 27종이 같은 실수를 두 번 기록했는데도 `csat_source_is_eligible` 에서 **세 번째**가 났다. 그 마이그레이션(`20260918140000`:73-74)은 `REVOKE ALL … FROM PUBLIC` + `GRANT … TO authenticated, service_role` 로 **이미 제대로 잠갔는데도** anon 이 EXECUTE 를 가졌다. 개별 마이그레이션을 아무리 성실히 써도 막히지 않는다는 뜻이라, 이번에는 기본값 자체를 고쳤다.

- 경로가 **둘**이었다: ① 스키마별 기본값의 명시 `anon=X` GRANT(Supabase 가 설치) ② 전역 기본값의 내장 `PUBLIC EXECUTE`.
- **스키마별 기본 권한은 전역을 대체하지 않고 더해진다.** 그래서 `ALTER DEFAULT PRIVILEGES IN SCHEMA public … REVOKE … FROM PUBLIC` 은 **구조적으로 무효**다 — 새 함수 proacl 에 `=X/postgres` 가 그대로 남는다(`20260919231822` 에 무영향으로 기록해 뒀다. 지우면 다음 사람이 또 적용한다). PUBLIC 은 **전역**에서만 회수된다.
- 전역 회수는 postgres 가 만드는 **모든 스키마**에 걸리므로(실계수 public 260 · extensions 49 · pgmq 40), `extensions`·`pgmq` 는 스키마별로 다시 GRANT 해 영향을 public 으로 가뒀다.
- 검증은 마이그레이션 성공이 아니라 **탐침 함수 실측**으로 했다(위 ⚠️ 의 교훈): 적용 후 public 일반/SECURITY DEFINER 모두 `anon=false`, extensions `anon=true`. 기존 함수 302/84/398 은 조치 전후 동일 — 회귀 0.
- ⚠️ **이제 위험의 방향이 하나 늘었다** — anon 이 의도적으로 호출하는 RPC(`funnel_events_allow_anonymous`·`peek_class_by_code` 계열)를 새로 만들 때 `GRANT EXECUTE … TO anon` 을 빠뜨리면 **브라우저에서만** 조용히 막힌다. 그래서 가드는 한쪽이 아니라 양방향이다: `pnpm db:anon-grants`(`scripts/db/check-anon-rpc-grants.mjs`, 기준선 `scripts/db/anon-executable-functions.json` 84종). 늘어난 것과 **줄어든 것**을 똑같이 exit 1 로 잡는다.


**v06.34 잔여 advisor 마무리** (`20260904084631`): `admin_*` **18종**에서 `anon` + `PUBLIC` EXECUTE 회수(이 18종은 앞 27종과 달리 `anon=X` **명시 부여와 PUBLIC 이 둘 다** 있어 양쪽을 걷어야 했다) · `mv_lemma_dominant_pos` 에서 anon SELECT 회수(**MV 는 RLS 를 걸 수 없다** — 11,085행이 통째로 읽혔다. `authenticated` 는 남긴다: `select_book_chapter_vocab` 이 SECURITY **INVOKER** 라 호출자 권한으로 이 MV 를 읽는다). **결과: anon 실행 가능 DEFINER 92 → 74 · anon 실행 가능 `admin_*` 18 → 0 · anon 노출 MV 1 → 0 · authenticated 137 유지.** 회귀 224 tests 통과.

**나머지 advisor 는 고칠 것이 아니었다 — 2026-09-04 실측:**

| advisor | 실측 | 판정 |
|---|---|---|
| `pg_graphql_*_table_exposed` 240 | anon SELECT 가능 객체 120개 중 **RLS 없는 테이블 0개**. 105 정책 통제 · 4 잠김 · 뷰 11 중 9 INVOKER · DEFINER 뷰 1(`csat_items_public`) · MV 1(위에서 처리) | 데이터 유출이 아니라 **스키마 발견 가능성** |
| `function_search_path_mutable` 57 | **SECURITY DEFINER 147/147 이 이미 search_path 고정 — 가변 0.** 가변 195개는 전부 SECURITY INVOKER | 권한 상승 경로가 없다. 195개를 건드릴 값어치가 없다 |
| `rls_enabled_no_policy` 8 | RLS on + 정책 0 = fail-closed. anon 조회가 실제로 `[]` 반환 확인 | **의도된 락** (위 §도메인 분류표와 동일 판단) |
| `extension_in_public` 5 | `pg_trgm`·`btree_gin` 에 GIN/trigram 인덱스와 함수가 의존 | 옮기면 인덱스가 깨진다 — **이득 없이 위험만** |
| `security_definer_view` (유일한 ERROR) | `csat_items_public` | **오탐 — 고치지 말 것** (위 v06.34 항목 참조) |
| `auth_leaked_password_protection` | HaveIBeenPwned 대조 | **대시보드 토글** (Authentication → Providers → Password). SQL 로 못 켠다 — 미조치 |

## 도메인별 테이블 분류

각 테이블의 row count + size 는 검증 시점(2026-06-08) 기준 — 운영 중 변동.

### 1️⃣ 사용자·인증 (auth schema 별도)

| 테이블 | rows | size | 비고 |
|---|---:|---:|---|
| `user_profiles` | 2 | 56 kB | role · display_name · locale · theme · tts_voice · daily_word_goal · notify_* · current_v_level · current_track_levels |
| `user_stats` | 0 | 16 kB | mastery_level · total_words · current_streak · fsrs_target_retention · `known_word_count`(P0 · LingQ형 Implicit, stability≥21, flush→refresh_user_known_word_count) (Hub 진입 1쿼리 캐시) |
| `daily_activity` | 0 | 24 kB | (user_id, date) PK · total_minutes · total_words · total_reviews · by_module JSONB · avg_accuracy · **P0 자동 집계**(learning_records→총복습/모듈별 · scores→분/단어 트리거, KST date) |
| `achievements` | 0 | 24 kB | kind · module · value · metadata JSONB · achieved_at |
| `reports` | 0 | 24 kB | kind · subject · message · status · admin_note (admin /reports) |
| `study_plan_items` | 3 | — | **P1(재설계 2026-06-28)** 학습 계획 — material_type(**book/article/word_set/script**) · material_id(다형) · modules text[](활동 10종) · **chapters int[]**(도서 선택 챕터) · **weekdays int[]**(학습 요일 1=월..7=일, 빈=미정) · 본인 RLS 4정책 · updated_at 트리거. **다중 엔트리(2026-07-06 `UNIQUE` 제거)** — 한 자료가 여러 배치(요일×챕터)로 → 챕터=최하위 단위 일별 배치. (수능 `learning_goals` 폐기 / 전역 일정 `study_plan_schedule` 폐기 — 요일은 항목별) |
| `weekly_reports` | 0 | — | **P2** 주간 Report Card — week_start(월,KST) · total_minutes/words/reviews · by_module · empathetic_note(격려 코멘트) · UNIQUE(user_id,week_start) · 본인 RLS · daily_activity 주간 집계 |
| `classes` | 0 | — | **P4.1 L3 B2B 선반영**(화면 Phase 2) — teacher_id · name · invite_code UNIQUE · RLS(교사 전권 + 멤버 읽기) |
| `class_members` | 0 | — | **P4.1** class_id+user_id PK · role(student/assistant) · RLS(본인·교사 읽기, 본인 가입, 교사/본인 삭제) |
| `assignments` | 0 | — | **P4.1** class_id · kind(text/word_set) · ref_id · due_at · RLS(교사 전권 + 멤버 읽기). 순환 차단 헬퍼 `is_class_teacher`/`is_class_member`(SECURITY DEFINER) |

### 2️⃣ 학습 콘텐츠 (사용자 자산)

| 테이블 | rows | size | 비고 |
|---|---:|---:|---|
| `texts` | 238 | 256 kB | 사용자 스크립트 · `library_book_id` (curated) OR `user_book_group_id` (v06.34 신규) 그룹 식별 · CHECK 동시 사용 차단 |
| `vocabularies` | 5,896 | 2.4 MB | 사용자 단어장 (FSRS 6컬럼) · UNIQUE(user_id, word) · `lemma` REFERENCES `shared_dictionary(word)` |
| `learning_records` | 0 | 40 kB | 모든 모듈 공통 — rating SMALLINT 1-4 (FSRS) · is_correct · metadata JSONB |
| `scores` | 0 | 32 kB | 게임 결과 (Flashcard·SpellForge·WordBlitz·PairFlip·ScriptQuiz·Dictation) · metadata JSONB · **v07 `content_ref` 3컬럼**(`content_type` CHECK book/text/set/article/comic/mine · `content_id` uuid 다형(FK 없음) · `content_chapter`) — `text_id`(texts FK)로는 큐레이션 도서·단어장을 가리킬 수 없어 49행 전부 NULL 이던 것을 해소. idx 2본(partial) |
| `quiz_questions` | 5 | 24 kB | ScriptQuiz **개인** 문제 (per user+text · type · question/`question_ko`(A3.4b) · options JSONB(textKo) · correct_index · source_snippet) — A3.4 첫 콘텐츠 5문제(Ammachi Ch1) |
| `library_chapter_quiz` | 360 | — | **v06.114** ScriptQuiz **큐레이션 공유** 챕터 퀴즈 (키 library_book_id+chapter_idx+q_order UNIQUE · type · question/question_ko · options JSONB(textKo) · correct_index · source_snippet · book_v_level 스냅샷) · RLS admin-only; authenticated learners use `select_book_chapter_quiz_public` for answer-free reads and `submit_book_chapter_quiz_answer` for one-question grading. Legacy `select_book_chapter_quiz` EXECUTE is revoked from authenticated/anon/PUBLIC by [migration `20261105012545`](../supabase/migrations/20261105012545_t0195_revoke_legacy_chapter_quiz_rpc.sql); service_role retains EXECUTE · 6권 360문항(live-verified) |
| `book_quiz_jobs` | 0 | — | **v06.114** 퀴즈 생성 작업 큐 (book_id UNIQUE · status · book_v_level/target_per_chapter 스냅샷 · chapters_total/done · questions_created) · RLS admin-only · `enqueue_quiz_jobs` 적재 → Claude Code 드레인 갱신 |
| `dictation_sessions` | 0 | — | **v07 재신설** (`20260812150000_dictation_persistence`) — 세션 헤더. `source_kind` CHECK(book/text/set/daily/custom) + 출처 좌표(text_id · library_book_id · chapter_idx · shared_set_id) · config JSONB · avg_accuracy · `longest_perfect_words`(청취 폭) · `items` JSONB(문항 목록 — **없으면 다른 기기에서 세션 URL 을 못 연다**, `20260815060000`) · RLS auth.uid() |
| `dictation_attempts` | 0 | — | **v07 신설** — 문항 1시도. word_results JSONB · `error_tags TEXT[]`(GIN, 약점 리포트 원천) · `target_words`/`target_hits TEXT[]`(FSRS 등급 근거) · replay_count · skipped · 세션 FK CASCADE · **UNIQUE(session_id,item_idx)**(`20260816030000` — 이중 제출·두 탭 중복 차단. ⚠️ 호출부 upsert 가 이 인덱스에 의존, 없으면 적재 0행) · RLS auth.uid() |
| `echo_match_sessions` | 2 | 48 kB | v06.33 — avg/best/worst 점수 · retried_sentence_ids TEXT[] |
| `echo_match_attempts` | 5 | 64 kB | 3축 점수 (intonation/stress/rhythm) · duration_ms · idx user_date |
| `reading_sessions` | 217 | 128 kB | LCP v2.0 — 사용자별 chapter 동적 분할 |
| `pending_words` | 11,081 | 80 kB | 사전 해석 실패 큐. 출처 둘 — 학습자 추출(`user_id` 있음, 실측 39행)과 주제 코퍼스 적재(`context_snippet=corpus:<소스>`). `doc_freq`(20260825114639) = 몇 편의 글에 나왔나, 0 = 미집계 |

### 3️⃣ 공용 단어장 / 사전 마스터

| 테이블 | rows | size | 비고 |
|---|---:|---:|---|
| `shared_dictionary` | **47,737** | **183 MB** | 영단어 마스터 캐시 — 11개 통합 컬럼 (Phase 1). **채움률은 2026-08-21 실측**(아래 주): meaning_ko 100% · pos_set 99.1% · primary_pos 97.2% · senses 81.3% · ipa 77.1% · inflected_forms 31.9%(15,219) · mnemonic_ko 15.5%(7,405) · **ipa_uk/ipa_us 0%** · `inflected_forms` text[] GIN (`scripts/dict/clean-inflected-forms.mjs` · NULL→규칙 fallback) · kaikki 보완(v06.269): `homophones`·`rhyme_key`·`derived_forms`·`related_terms` 4컬럼(마이그 `add_kaikki_extra_columns`) · **`example_ko`**(대표 예문 `example_en` 의 한국어 짝, 마이그 `20260830170000`) — ⚠️ **뜻마다 붙은 예문의 번역은 여기가 아니라 `senses[].examples_ko`** 다. 둘을 섞으면 짝이 어긋난다(대표 예문이 몇 번 뜻의 것인지 알 수 없음). 채우는 곳: `scripts/vocab/example-ko-drain-*` |

#### `meanings_ko` 원소 계약 + `field_provenance` 판정 표식 (D0830 · 2026-08-30)

`meanings_ko` 는 jsonb 배열이고 원소는 `{pos, meaning, v_level, example?, example_ko?}` 다.
**컬럼을 늘리지 않고 원소에 키만 더한다** — 그래서 D0830 배치(뜻별 예문·해석)에 마이그레이션이 없다.
⚠️ 통째로 덮지 말 것: `meaning`·`v_level` 이 같이 날아간다. 원소별로 키 하나만 더한다.

| 키 | 뜻 | 채운 배치 |
|---|---|---|
| `example` | **그 뜻으로만 읽히는** 문장. 뜻 목록만으로는 다의어가 갈리지 않는다 | `w0830-senseex` |
| `example_ko` | 그 예문의 한국어 해석. 국내 교재는 예문마다 해석을 단다 | `w0830-senseex` · `w0830-exko` |

**소비**: `lib/flashcard/dict-extras.ts` 가 senses 와 `exampleTranslations` 표를 만들고
CardBack·WordLookupPopover 가 그린다. 카드가 어떤 예문을 고를지 사전 계층은 알 수 없으므로 **표를
넘기고 소비 측이 찾는다**. 관리자 사전 건강 R3 의 '예문 해석' 지표는 `meanings_ko->0->>example_ko`
만 세는 **하한 추정치**다(jsonb 배열 순회는 카운트 쿼리로 못 한다).

`field_provenance` 는 필드별 출처를 적는 jsonb다(`ipa: cmudict-0.7b` 등). D0830 이 둘을 더했다:

| 값 | 뜻 |
|---|---|
| `cefr_level: 'cefrj-wordlist-1.6'` | CEFR-J 를 정본으로 화해시킨 행(3,862) — 되돌릴 손잡이 |
| `<field>: 'none:d0830'` | **물어봤고 "없다" 로 판정된 필드.** 빈 배열과 구별하려고 남긴다 |

⚠️ `'none:'` 표식이 없으면 `antonyms = {}` 하나가 "아직 안 물어봄" 과 "물어봤고 없다" 를 똑같이
표현한다 → **다음 export 가 같은 낱말을 영원히 다시 묻는다.** `rice`·`elephant`·`oxygen` 에는
반의어가 없고, 수능 밴드에서만 그런 낱말이 2,301개였다.

⚠️ `enforce_base_word_depth1` 트리거 — `base_word` 는 **계열의 뿌리**를 가리켜야 한다.
`leadership → leader` 는 거부된다(leader 자신이 파생어라서). `leadership → lead` 가 맞다.

**채움률 주장은 실측으로만 (2026-08-21)** — 위 줄은 오래 `senses/primary_pos/pos_set/ipa_uk/us 100% (Phase 2)` 라고
적고 있었으나 **실측하면 senses 81.3% · ipa_uk 0행 · ipa_us 0행** 이었다. Phase 2 가 채우려던 컬럼 중 발음 두 개는
한 행도 채워진 적이 없다(`ipa` 단일 컬럼만 36,790행). 낡은 100% 주장은 "이미 다 됐다" 로 읽혀 **보강 작업을 건너뛰게**
만든다 — 이 저장소가 반복해 겪은 실패 형태다. 채움률을 다시 적을 때는 `scripts/dict/csat-dict-health.mjs` 로 재서 적는다.
| `coverage_lexicon` | **424,328** | — | **독해 커버리지 참조 사전 (학습 core와 분리, v06.271)** — 도서·스크립트의 비학습 롱테일 단어 뜻 조회용. kaikki 단일어·content POS·form_of(굴절) 제외 벌크. `word`(PK)·`pos`·`gloss_en`(즉시 폴백)·`ipa`·`meaning_ko`(demand LLM·NULL 시작)·`frequency_rank`·`source`·`seen_count`(승격 신호). RLS 공개읽기. 마이그 `create_coverage_lexicon`. **학습 로직(단어장·i+1·추천)은 조회 금지** — 오직 reader 폴백. |
| `shared_words` | 13,437 | 46 MB | 공용 단어장 — `source_queue_id` FK to vocab_enrichment_queue (cast-2000 audit) · `source_sentence`(원문 출현 문장 · 도서 단어장 예문, 렌더는 source_sentence→example_en 폴백) · **`chapter` smallint**(세트 내 챕터 1..N, NULL=미분할 — 하나의 세트를 여러 챕터로 내부 구성, 챕터별 발행 아님. idx `set_id,chapter,sort_order`, 2026-07-09) |
| `shared_word_sets` | 277 | 2.8 MB | 단어장 헤더 — category(8 enum)+`category_id`/`additional_category_ids[]` (브릿지) · is_published · curation_query JSONB · **`subscriber_count`**(구독수 denormalized · `user_word_set_subscriptions` INSERT/DELETE 트리거 `trg_maintain_set_subscriber_count` 유지 · 사용빈도/인기 랭킹, RLS 본인전용 집계 회피, 2026-07-09) · **`brand_fingerprint`**(발행 당시 브랜드 규격 해시 FNV-1a 8자리 — 색은 복사하지 않는다, 토큰이 정본) + **`ladder_step`**(사다리 1~7 · CHECK 제약 · **파생 캐시가 아니라 컴포저가 정하는 값**, NULL 이면 화면이 category/cefr 로 추정, migration `20260830160000`) |
| `user_word_set_subscriptions` | 225 | 104 kB | 다중 구독 · source_book_id ref (자동 import 추적) |
| `dictionary_categories` | 566 | 288 kB | 3계층 카테고리 트리 (H1=18 / H2=76 / H3=472) · self-ref parent_id |
| `dictionary_word_categories` | 28,079 | 7.7 MB | 단어↔카테고리 M:N 매핑 |
| `lexicon_frequencies` | 8,382 | 1.7 MB | Phase 2 사이드카 — KICE+WM+EBS+NGSL+AWL+COCA 다중 출처. `kice_csat` 은 2026-08-21 원문 실측 5,300행 (§ 위 참조) |
| `lexicon_source_tags` | 5,421 | 2.8 MB | source 태그 매핑 |
| `word_lexicon` | 5,421 | 1.7 MB | **FROZEN** since 20260520 — Phase E DROP 예정 |
| `word_frequency_stats` | 5,421 | 2.4 MB | 빈도 통계 (legacy) |
| `noise_blacklist` | 24,321 | 3.9 MB | VCB pipeline 필터 |
| `archaic_dictionary` | 810 | 272 kB | 고어 사전 |
| `archaic_candidates` | 32,427 | 9.5 MB | 미바인딩 고어 후보 — `first_seen_book_id` FK SET NULL (v06.34) |
| `english_irregular_forms` | 337 | 80 kB | 불규칙 변화형 |

### 4️⃣ 라이브러리 도서 (LCP — Library Curation Pipeline)

새 도서 발행 전환에는 `trg_lb_publish_minimum_words`가 본문 3,000단어 기준을 적용한다. 표시할 원본 삽화와 본문이 있는 지정 그림책 소스는 예외다. 기존 발행 도서는 유지한다. 개발 DB 원장 `20261206051118` · 저장소 SQL `20261206190000_lcp_book_minimum_word_count.sql`.

| 테이블 | rows | size | 비고 |
|---|---:|---:|---|
| `library_books` | 20 | 760 kB | 도서 마스터 — status 10 단계 · 4축 난이도 (book_v_level · cefr_band · cefrj_level · flesch_kincaid_grade) · `librivox_audio` JSONB · `cover_image_url` · `copyright_safe_in_kr` · `is_picture_book` (GENERATED · 삽화≥4+단어<5000 · judgeIPlusOne -7pp 보정) · `source` CHECK 16종(gutenberg · standard_ebooks · wikisource · wikibooks · simple_wikipedia · openstax · open_library · hathitrust · voa_learning · librivox · storyweaver · pressbooks · manual · **gdl · book_dash · bloom** — `20261204130000_lcp_new_sources_check`, lit2go 는 `20261204180000_lcp_remove_lit2go_source` 로 제거) · 그림책 소스 표기는 `curation_metadata.attribution`({text,license,source,source_url,fetched_at}) |
| `library_chapters_master` | 1,296 | 1.4 MB | chapter 정본 — `content_hash` ref content_chunks · paragraph_offsets · sentence_offsets · word_count · `group_label` · `source_href`(원본 챕터 deep-link, SE TOC 매핑 · NULL→도서 TOC fallback) · `chapter_v_level`(챕터별 어휘 V-level p75·V11 제외 · 1,295/1,296 · book_v_level 편차 노출 · migration `20260709145433`) |
| `content_chunks` | 1,174 | 13 MB | SHA-256 dedup 본문 저장 — PK=hash only · TOAST 대형 |
| `library_book_vocabularies` | 96,636 | 39 MB | chapter별 사전계산 단어 (v06.34 VACUUM FULL 후 233→39 MB) · **v06.35** 진단 4컬럼 `resolved_via` / `resolved_lang` / `resolved_word` / `noise_kind` (`lemma IS NULL` 행에 `lookup_word_meaning` 해석 결과 기록 — `lemma` 자체는 불변) + 부분 인덱스 `idx_lbv_unbound_book WHERE lemma IS NULL` |
| `library_articles` | 4 | 104 kB | ACP — 짧은 글 · `license_class` / `register` / `lexical_noise` / `display_only` (ACP §18 게이트 · BEFORE INSERT/UPDATE 트리거 `acp_apply_license_gate` 자동 도출 · `trg_la_require_audio` = VOA 발행 시 `audio_url` 필수 게이트, 듣기 정체성 · `source` CHECK **28종** — 2026-08-30 마이그레이션 `20260830020000` 이 `futurity` 추가(어댑터는 2026-08-21 부터 있었는데 제약만 빠져 INSERT 가 전량 거절되고 있었다) · 2026-09-13 `add_europe_pmc_article_source` 가 `europe_pmc` 추가 · 2026-09-25 `20260925032757_source_get_round3_sources` 가 `global_voices`·`global_storybooks`·`gdl` 추가 · `20260925053055_source_get_round4_pd_sources` 가 `eia_kids`·`nih_news_in_health` 추가 — 현재 **38종**) |
| `library_article_vocabularies` | 11,011,463 | **1,717 MB** | article 단어 — **DB 최대 테이블**(전체 7.6 GB 의 절반). 19,384편 × 편당 568행. **원문에서 재현 가능한 캐시다** — `content` 에 `normalizePunctuation`→`reflowSoftHyphens`→`extractBookLemmas`→`computeLearningValue`(전부 순수 동기 함수·LLM 0)를 돌리면 낱말·빈도·`first_sentence` 가 **비트 단위로 일치**(6편 2,565행 대조·불일치 0 · 편당 46.5 ms · 실측 2026-09-01). 고유 정보 0 → 보관 범위는 비용 문제이지 데이터 손실 문제가 아니다.<br>**v06.35** 마이그레이션 `20260901040000` 이 죽은 컬럼 3개 제거 → 4,249→3,850 MB(−399 MB): `id`(uuid 대리키 · `idx_scan=0` 인 399 MB PK 인덱스 · 참조 FK 0) · `lemma`(11,011,463행 **전량 NULL** · FK+부분인덱스 동반 제거 · RPC 3종의 `COALESCE(lav.lemma, lav.word)` 정리) · `created_at`(읽는 코드 0 · 기사에 `vrl_calculated_at` 있음). **PK 없음** — 실제 키 `UNIQUE (library_article_id, word)`(6,410,326 scans)가 대신한다(승격 시 650 MB 재빌드라 안 함 · 논리복제 대상 아님). 남은 컬럼 6: `library_article_id` · `word` · `frequency_in_article` · `first_sentence` · `base_learning_value` · `context_pos`.<br>**v06.35 정리 완료** — 문장 사본 **9,200,000행**을 비웠다(보유율 96.61%→16.03%). `first_sentence` 는 평균 188 B 의 **무압축** 사본이었고(2 KB 미만이라 TOAST 압축이 안 걸린다) 한 기사 안에서 평균 4.48번 중복됐다. 남긴 것은 발행 글의 전 행 + 사전 채굴이 문맥을 쓰는 낱말(`prune_article_vocab_sentences` · 마이그레이션 `20260901060000`). `VACUUM FULL ANALYZE` 뒤 **4,341 → 1,717 MB**(heap 1,238 · idx 479). **세션 전체 4,249 → 1,717 MB(−59.6%)이고 동작 변화는 0이다**(RPC 두 개의 출력 해시가 시작 시점과 동일).<br>⚠️ `library_book_vocabularies.lemma` 는 **94.8% 채워진 살아있는 컬럼**이다 — 혼동 금지 |
| `library_seed_catalog` | 1,843 | 4 MB | seed 후보 — `imported_book_id` FK ON DELETE SET NULL (소스 GET 복귀 핵심) · curation_meta JSONB · `source` CHECK 11종(gutenberg · standard_ebooks · wikibooks · librivox · openstax · simple_wikipedia · storyweaver · pressbooks · **gdl · book_dash · bloom** — `20261204130000_lcp_new_sources_check`, lit2go 는 `20261204180000_lcp_remove_lit2go_source` 로 제거) |
| `library_source_catalogs` | 11 | 80 kB | 9 소스 (gutenberg / standard_ebooks / wikibooks / wikisource / librivox / openstax / open_library / hathitrust / simple_wikipedia) + manual + voa_learning · composite_score · S/A/B/C/M tier |
| `book_curation_jobs` | 1 | 136 kB | v06.34 — admin /curation dev 일괄 처리 큐 · task_type(voice_map/quiz_gen/level_verify/vocab_audit/**comic_gen**) + panels_total/done |
| `comic_books` | 0 | — | **CCP** 만화 헤더(발행 게이트) — library_book_id PK/FK · status(draft/published/archived) · qc_verdict JSONB(지속) · panels_pass · panels_total · style/backend · RLS admin-only. 마이그레이션 `20260808120000` **적용됨(2026-08-08)** |
| `comic_pages` | — | — | **CCP** 컷 — (library_book_id,chapter_idx,page_order) UNIQUE · image_url(외부 URL) · bubbles JSONB · target_vocab[] · RLS admin-only, 학습자는 `select_book_comic`/`select_book_comic_all` RPC(published 게이트) read |
| `comic_read_progress` | — | — | **CCP** 만화 진도(기기 간 이어보기) — (user_id, library_book_id) PK · RLS **user-owns** · `save_comic_progress` RPC. 마이그레이션 `20260808160000` |
| `comic_gen_runs` | 1 | — | **CCP 관측** 드레인 실행 — backend/site/model·status·진행·iterations(자기발전)·비용·verbatim/rule · RLS admin. `20260808180000` |
| `comic_panel_events` | 90 | — | **CCP 관측** 컷 작업/평가 이력 — chapter/page·attempt·phase·status·score·verdict jsonb · RLS admin |
| `comic_gen_tests` | 1 | — | **CCP 관측** 생성 파이프라인 실험(A/B) — backend/model/params/result jsonb · RLS admin |
| `comic_gen_models` | 17 | — | **CCP** 이미지 생성 모델 레지스트리(시장조사) — run_envs[](runpod/kaggle/api)·min_vram·comic_fit·능력·상태 · RLS admin. `20260808200000/220000` |
| `comic_styles` | 20 | — | **CCP** 만화 스타일 프리셋 — 포맷×연령×장르×난이도 → art_prompt/negative/lettering · RLS admin. `comic_books.style_key` FK. `20260808240000` |

CCP RPC: `enqueue_comic_jobs` · `admin_set_comic_published`(panels_pass 강제) · `select_book_comic` · `select_book_comic_all` · `list_book_comic_catalog` · `book_comic_available` · `get_comic_format`(리더 구성 방식 → 웹툰=세로스크롤 자동, `20260809` 적용) — 학습자 read 전부 `comic_books.status='published' AND library_books.status='published'` 게이트(DEFINER + authenticated).

### 5️⃣ VCB (Vocabulary Curation Build) Pipeline

cast-2000 audit chain — 4 테이블 cascade:

| 테이블 | rows | size | 비고 |
|---|---:|---:|---|
| `vocab_runs` | 1 | 64 kB | run header (cast-2000) |
| `vocab_seed_candidates` | 2,000 | 576 kB | run FK CASCADE |
| `vocab_dict_hits` | 2,000 | 904 kB | seed FK CASCADE |
| `vocab_enrichment_queue` | 2,000 | 4.6 MB | seed FK CASCADE · `shared_words.source_queue_id` 가 역참조 (SET NULL) |
| `vocab_curation_decisions` | 2,000 | 344 kB | queue FK CASCADE |
| `vocab_sources` | 1 | 48 kB | source registry |
| `vocab_collections` | 1 | 64 kB | collection 그룹 |
| `vocab_raw_texts` | 0 | 32 kB | content_hash ref content_chunks |
| `frequency_data_sources` | 11 | 48 kB | 11 출처 메타 |

**발행 RPC** `vcb_publish_commit(p_run_id, p_slug, p_version, p_title, p_category, p_source_attributions jsonb, p_words jsonb, p_published_by)` — 세트→단어→컬렉션→`vocab_runs.status='published'` 를 단일 트랜잭션으로 원자 발행(실패 시 전량 롤백, orphan 불가). `SECURITY DEFINER` · `search_path=public` · 실행권한 `service_role` 한정. (P0-7 트랜잭션화)

### 6️⃣ VRL (Vocabulary Reading Level) 분류 시스템

| 테이블 | rows | size | 비고 |
|---|---:|---:|---|
| `vocaflow_levels` | 12 | 64 kB | V-Level 0-11 |
| `vocaflow_tracks` | 6 | 32 kB | 영역 중립 트랙 ID |
| `vocaflow_domains` | 8 | 32 kB | 도메인 |
| `vocaflow_skills` | 5 | 32 kB | 스킬 |
| `vrl_diagnostic_tests` | 5 | 32 kB | base + csat + business + academic + comprehensive |
| `vrl_diagnostic_questions` | 185 | 64 kB | 40 base + 31 csat + 32 biz + 32 acad + 50 comprehensive |
| `vrl_data_integrity_concerns` | 82 | 120 kB | 분류 정합 의심 row |
| `user_diagnostic_results` | 6 | 56 kB | 진단 결과 |
| `user_level_progress` | 0 | 32 kB | 학습 진행 |
| `user_level_snapshots` | 5 | 96 kB | audit chain — taken_reason · snapshot_type · snapshot_meta JSONB |

---

### 7️⃣ TCP (Topic Corpus Pipeline) — 주제별 어휘 관측 (2026-08-16, migration `20260816160000`)

**왜 만들었나**: 사전 주제 분류의 집은 이미 있었다 — `dictionary_categories` 566개(Oxford 3계층
18/76/472) + `dictionary_word_categories` 28,079 링크. 그런데 커버리지가 **21,712 / 47,137 = 46%**
이고, 링크가 전부 `source='imported'` 한 덩어리라 **한 번 부어 넣은 뒤로 자라지 않았다**.
게다가 그 taxonomy 는 사전 편찬 판정이라 "실제 담론에서 어떤 단어가 어떤 주제와 함께 나타나는가"
에 대한 증거가 없다. TCP 는 주제가 붙은 실제 글을 훑어 그 증거를 만든다.

| 테이블 | 용도 |
|---|---|
| `topic_corpus_sources` | 코퍼스 소스 레지스트리. TED 15주제 시드. `category_id` = 승격 목표(NULL 이면 통계만) |
| `topic_corpus_queue` | 드레인 큐. `claim`(SKIP LOCKED) → `ingest` → `done`. 30분 초과 claim 자동 회수 |
| `topic_corpus_docs` | 수확 원장. **본문 컬럼이 없다** — 아래 참조 |
| `topic_word_stats` | (source_id, word) → `doc_freq` · `term_freq`. **원시 카운트만** |

⚠️ **원문을 저장하지 않는 것은 누락이 아니라 설계다.** 대상 코퍼스(TED 자막)는 CC BY-NC-ND 4.0
(비영리·2차적저작물 금지)이라 보관이 불가하다. 그래서 토큰화는 메모리에서 끝내고 카운트만 남기며,
`topic_corpus_docs` 에는 URL·제목·`content_hash`(중복 수확 판정용)·집계 수치만 있다.
본문 컬럼을 추가하는 변경은 조용한 실수여선 안 되고 **라이선스 판단을 다시 해야 하는 사안**이다.

**두드러짐은 저장하지 않고 계산한다** — `v_topic_word_salience` 가 배경(다른 모든 주제) 대비
로그오즈비를 Dirichlet 평활로 낸다. 임계값을 바꿀 때 수천 편을 재수확하지 않기 위함이다.
승격 기본값 `doc_freq≥3` · `salience≥1.0`(≈2.7배 과대표집) — 강연 한 편의 특이 어휘가 카테고리를
만들지 못하게 하는 문턱.

**승격 출처 분리** — `dictionary_word_categories.source` CHECK 에 `'corpus-derived'` 추가.
관측 유래 링크만 출처로 골라 되돌릴 수 있고, 기존 `imported` 판정은 덮어쓰지 않는다(RPC 안에서 제외).

---

## Views — 실측 **8개** (2026-09-23 · `pg_class relkind='v'`)

> 아래 표는 **전량이 아니다**(설명이 있는 것만). 정본 목록은 DB 에 직접 묻는다:
> `select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='v'`.
> 2026-09-23 에 아무도 읽지 않는 뷰 6개를 지웠다(14 → 8) — 위 「DB 전수 조사 조치」 참조.

| view | 용도 |
|---|---|
| `v_topic_word_salience` | **2026-08-16 신규** — TCP 주제×표제어 두드러짐(배경 대비 로그오즈비). `salience>0` = 그 주제에서 과대표집 |
| `v_text_content` | `texts` + `library_chapters_master` + `content_chunks` JOIN — 워크스페이스 본문 fetch (v06.34: `user_book_group_id` 컬럼 추가) |
| `v_book_extraction_stats` | 도서별 추출 어휘 집계. **v06.35**: 기존 `lemma_*` 5컬럼 + 해석률 5컬럼(`noise_count` · `resolved_other_count` · `unresolved_count` · `resolved_pct` · `learnable_coverage_pct`) |
| `library_seed_catalog_view` | seed catalog UI 용 가공 |

**보안 옵션 (v06.47)**: 아래 view 는 `SECURITY INVOKER` (`ALTER VIEW ... SET (security_invoker = true)`) — 호출자 권한으로 기반 테이블 RLS 적용. SECURITY DEFINER (PG15 default) 의 RLS 우회 위험 차단. Supabase advisor "Security Definer View" 경고 해결 migration `20260614150000_views_security_invoker`.

---

## Functions (요약)

357 함수(`pg_proc` × `nspname='public'` 실측 2026-08-26 — 앞 판의 223 은 낡은 값이었다). 카테고리별:

### 표제어 해석 — 의미 보존 원칙 (v06.35 · 마이그레이션 4건)

| 함수 | 시그니처 | 용도 |
|---|---|---|
| `resolve_dict_headword(p_surface text)` | RETURNS text | 표면형 → 사전 표제어 **5계층** |
| `unresolved_dict_words(p_words text[])` | RETURNS text[] | 해석 실패분만 반환 (pending_words 기록용) |
| `textfit_resolve_levels(p_words text[])` | RETURNS TABLE(surface·headword·v_level) | TextFit 커버리지 — **필터 없음**(아는 단어도 세야 분자가 나온다). STABLE · SECURITY INVOKER · 입력 상한 4000. [20260826102758](../supabase/migrations/20260826102758_textfit_resolve_levels.sql) |
| `textfit_resolve_levels_public(p_words text[])` | RETURNS TABLE(surface·headword·v_level) | **공개(미로그인) TextFit 정본.** 위 함수의 SECURITY **DEFINER** 쌍둥이 — anon 은 `shared_dictionary` 를 못 읽어(RLS `authenticated read dictionary`) INVOKER 판이 **오류 없이 0행**을 준다. 반환 3열뿐(뜻·예문 미포함) · `search_path=public` 고정 · 입력 상한 4000 · `statement_timeout 15s` · EXECUTE 는 anon·authenticated 에만(PUBLIC REVOKE). 실측 112 표면형 **294ms**. [20260905084613](../supabase/migrations/20260905084613_textfit_resolve_levels_public.sql) |

**5계층**: ① 정확 일치 → ② 사전 등재 굴절형(`inflected_forms`) → ③ 규칙 굴절 역생성(`en_inflection_bases`)
→ ④ 의미 보존 파생 접미사 → ⑤ **영/미 철자 변이**.

**의도적으로 해석하지 않는 것** — 전부 실측 근거가 있다:

| 미해석 대상 | 근거 (2026-08-13 실측) |
|---|---|
| `-less` · `-iless` (④에서 **제거**) | `sugarless`→sugar("설탕") · `carbonless`→carbon("탄소") · `leaderless`→leader("지도자") — 뜻이 정반대 |
| 부정 접두사 `un-`/`mis-`/`non-` | 같은 극성 반전 |
| 학술 접두사 `geo-`/`bio-` 등 | `geochemist`→chemist→**"약사"**. 형태론적 부분집합이어도 **어기 다의성**에서 무너짐 |
| 어근 절단 `-ize` | `mineralized`→mineral — 근사 의미만 줌. `mineralize` 는 진성 사전 갭이라 미해결이 옳음 |

⑤ 철자 변이가 필요한 이유: 영국식 표제어에 대응하는 **미국식 철자 214개 누락**
(`-ise` 203 중 137 · `-our` 95 중 52 · `-isation` 48 중 11 · `-logue` 13 중 7 · `-yse` 9 중 7).
`optimize` 는 없고 `optimise` 만 있었다. 철자 변이는 같은 단어라 **의미 위험 0**.

> **원칙**: 틀린 뜻을 주느니 미해결로 남긴다. 해석 실패는 `pending_words` 로 쌓여 사전 확장의
> 근거가 되지만, 뒤집힌 해석은 되돌릴 수 없는 오학습이다.
> 회귀: `apps/web/src/lib/text-extract/__tests__/resolve-headword.integration.test.ts` (20건)

### admin_* (18)

| 함수 | 시그니처 | 용도 |
|---|---|---|
| `admin_enqueue_book(source, source_id, title, ...)` | RETURNS uuid | BulkFetch / ID 입력으로 도서 큐 등록 |
| `admin_requeue_book(p_book_id uuid)` | RETURNS text | 단일 도서 → queued. **pgmq 발행은 트리거가 한다** — 이 함수가 직접 넣는 것은 `이미 queued` 였을 때뿐(그때는 트리거가 발화하지 않는다). 없는 도서는 예외. [20260826103132](../supabase/migrations/20260826103132_admin_requeue_book_single_enqueue.sql) |
| `admin_bulk_set_books_curating(uuid[])` | RETURNS (updated, skipped, sets_deleted, blocked_users, blocked_published) | ready → curating, draft 단어장만 삭제 |
| `admin_bulk_requeue_books(uuid[])` | RETURNS (deleted, skipped, sets_deleted, **seed_unlocked**, blocked_users, blocked_published) | (ready ∪ in_progress) → DELETE library_books (소스 GET 복귀) — v06.34 시맨틱 |
| `admin_delete_book(p_book_id uuid)` | RETURNS table | 실패 도서 영구 삭제 (제한 status) |
| `admin_force_publish_book(p_book_id uuid)` | RETURNS void | cefr_confidence 낮아도 강제 publish |
| `admin_revert_published_book` | — | published 되돌리기 |
| `admin_requeue_article` | — | ACP article requeue |
| `unenroll_library_book(p_book_id uuid)` | RETURNS (texts_deleted, subs_deleted, vocabs_deleted) | 사용자 enroll 해제 (도서 단위 unenroll) |
| 나머지 | … | (admin_bulk_* / admin_pending_* / admin_concerns_* / VRL 분류 등) |

**큐 발행 규칙** — `status` 가 `queued` 로 **바뀌면** 큐에 들어간다 (2026-08-26 실측):

| 트리거 | 시점 | |
|---|---|---|
| `trg_lb_enqueue` | `AFTER INSERT` | 새 도서 |
| `trg_lb_requeue` | `AFTER UPDATE OF status` · `WHEN (NEW.status='queued' AND OLD.status IS DISTINCT FROM 'queued')` | 되살리기 ([20260826102742](../supabase/migrations/20260826102742_lcp_requeue_failed.sql)) |

⚠️ **`WHEN` 절이 없으면 안 된다** — `UPDATE OF status` 는 SET 목록에 status 가 있기만 하면
값이 같아도 발화하므로, 가드가 없으면 queued 행을 건드릴 때마다 중복 메시지가 쌓인다.

⚠️ **함수가 직접 `pgmq.send` 하면 트리거와 겹친다** — 실제로 `admin_requeue_book` 이 그랬고
([20260826103132](../supabase/migrations/20260826103132_admin_requeue_book_single_enqueue.sql)에서
해소), 새 경로를 만들 때 send 를 손으로 붙이면 같은 일이 반복된다. **status 만 바꾸면 된다.**

⚠️ **재큐 전에 묵은 메시지를 치울 것** — 큐는 처리 시점에만 archive 된다. dev 는
`get_lcp_config()` 가 NULL 이라 워커가 early return 하므로 메시지가 쌓인다
(2026-08-26 실측 **572건**). 실패 도서를 되살리면 옛 메시지 위에 새것이 얹혀 같은 도서가
두 번 처리된다 — `archive_book_pipeline_messages(book_id)` 를 먼저 부른다.

### Pipeline RPC

| 함수 | 용도 |
|---|---|
| `process_library_pipeline_batch(p_batch_size int)` | pg_cron worker — pgmq read N → POST /api/lcp/process. `get_lcp_config()` 가 NULL 이면 **큐가 비었을 때만** 0 을 돌려주고, 큐에 일이 있으면 예외 53400 (`20260908035616`). 그 전엔 무조건 early return 0 이라 cron 이 succeeded 로 세어 큐 6건이 12.7일 방치됐다 |
| `archive_book_pipeline_messages(p_book_id uuid)` | dev-process 후 pgmq archive |
| `auto_curate_book(p_book_id uuid)` | RETURNS 'auto_publish' / 'admin_review' / 'reject' — cefr_confidence 게이트 (0.85 / 0.60) |
| `compute_book_vrl(p_book_id uuid)` | V-Level type-based p75 centroid (v06.34: token → type) |
| `compute_book_cefrj(p_book_id uuid)` | CEFR-J 12-band (internal heuristic) + cefr_band auto |
| `compute_book_coverage(p_book_id uuid)` | 레벨별 기지어 커버리지 (i+1 판정) |
| `backfill_book_lemmas(p_book_id uuid)` | direct-bind / 추출 / percentile 정상화 게이트 |
| `fill_lbv_resolution(p_book_id uuid, p_only_new boolean)` | **v06.35** — `lemma IS NULL` 행에 `lookup_word_meaning` 해석(`resolved_via`/`lang`/`word`) + `noise_kind` 기록. `trg_lbv_fill_lemma` 가 INSERT 시 동일 로직 수행. **v06.36** ([20260813104500](../supabase/migrations/20260813104500_foreign_citation_marking.sql)) — `noise_kind` 에 `'foreign_citation'` 추가 (person/geo_noise 가 우선) |
| `en_inflection_bases(p text)` | 굴절 base 후보. **v06.36** ([20260814113000](../supabase/migrations/20260814113000_inflection_ves_and_ish_derivation.sql)) — `-ves` 복수 규칙 추가(`-f`/`-fe`). 동사 3인칭 `-ves` 와 충돌하므로 **`-ve` base 가 사전에 있으면 후보를 내지 않는다**(`saves→safe`·`caves→cafe`·`serves→serf` 차단). 실측 차단 182 / 통과 28 · 미바인딩 486행 회수 |
| `en_derivational_bases(p text)` | 파생 base 후보 — **재현율 우선**. seed 후보 생성과 진단 `deriv_base` 전용이며 뒤에서 사람/배치가 검수하는 것을 전제로 한다. ⚠️ **`lookup_word_meaning` 의 derivation 티어(12 규칙)와 일부러 분리돼 있다** — 통합하면 `ation→at`·`barant→bar`·`bative→bat` 류 오탐이 학습자에게 그대로 노출된다(ADR 0004 D4). **v06.36** — `-ish` 에 `+e` 복원 추가(`epicurish→epicure`) |
| `is_quoted_foreign_citation(p_sentence text, p_word text)` | **v06.36** IMMUTABLE — `<"인용문" ("번역>` 패턴을 찾아 단어가 인용문에만 있고 번역문에 없으면 true. 닫는 괄호를 요구하지 않는다(`first_sentence` 가 문장 단위라 번역이 잘리는 실측 사례). 전 카탈로그 79권 대상 마킹 17단어/1권 · 오탐 0 |
| `collect_archaic_candidates(p_book_id uuid)` | 미바인딩 단어를 archaic_candidates 로 수집 |
| `classify_archaic_candidates()` | 재출현 게이트 — derivational / inflection / variant 분류 |
| `run_content_quality_gates(p_scope text, p_id uuid)` | 불변식 게이트 (global/dict/book/article/word_set). **v06.35 수정** ([20260812160000](../supabase/migrations/20260812160000_fix_i10_gate_drop_cap40.sql)) — I10 비교 CTE 의 `sort_order<=40` 제거. 발행은 `republish_book_word_sets(p_cap DEFAULT NULL)`=무제한인데 비교만 40위로 잘라 **발행 도서 12권 전부 오탐 FAIL**(P&P 195 = `sort_order>40` 행 수와 일치). 수정 후 8권 PASS · 실드리프트 4권만 잔존. **v06.34 수정** ([20260815120000](../supabase/migrations/20260815120000_i7_phrase_unit_carveout.sql)) — I7 이 `phrase_unit` 을 전 세트 공통 노이즈로 하드코딩해 **구동사·관용어 단어장**(표제어가 곧 구)과 충돌(실측 52건). `curation_query->>'blueprint' = 'phrasal-idiom'` 인 세트의 `phrase_unit` **한 종류만** 면제 — global·word_set 두 scope 를 같이 고쳤다(갈리면 화면과 전역 리포트가 서로 다른 말을 한다). 예외가 유형을 안 가리고 넓어지는 것을 [content-quality-gate.integration.test.ts](../apps/web/src/lib/library/__tests__/content-quality-gate.integration.test.ts) 의 대조 2건(같은 단어 · 유형만 다름 → PASS/FAIL)이 막는다 |

### Dictation RPC (v07 · `20260812150000`)

모두 `security invoker` + `auth.uid()` 기준 — 파라미터로 남의 기록을 볼 수 없다.

| 함수 | 용도 |
|---|---|
| `dictation_overview()` | 허브 요약 jsonb — `streak`(받아쓰기 자체 연속일, KST 기준 · 오늘 미실시면 어제부터 계산 · 상한 400) · `span`(최장 무힌트 100% 문장 단어 수) · `weekly_accuracy` · `total_sentences` · `total_sessions` · `best_accuracy` |
| `dictation_weakness(p_days int default 14)` | 오류 태그 빈도 Top6 + 태그별 최근 예시 1쌍 (`error_tags` unnest 집계) |
| `dictation_recent_misses(p_limit int default 5)` | 최근 30일 정확도 85% 미만 문장(문장별 최신 1건) — 오늘의 받아쓰기 '재도전' 슬롯 원천 |

### VRL RPC

| 함수 | 용도 |
|---|---|
| `analyze_diagnostic_result` / `analyze_and_apply_diagnostic_result` | base V-Level 진단 분석 + apply (snapshot + Krashen i+1) |
| `analyze_track_diagnostic_result` / `analyze_and_apply_track_diagnostic_result` | track 진단 (csat/biz/academic) |
| `analyze_and_apply_comprehensive_diagnostic_result` | 4축 동시 분석 (base + 3 tracks) |
| `recommend_word_sets_for_user(uuid, text[])` | 6-tier 추천 (primary/stretch/review + track + specialty + book_iplus1: lexical_coverage 85~95% 도서 입문 챕터 세트, v06.129). **v06.34 수정** ([20260815150000](../supabase/migrations/20260815150000_recommend_by_blueprint.sql)) — 슬러그 하드코딩(`auto-vlevel-v*`·`etymology-core`·`kice-%`) 때문에 컴포저 발행 29세트가 hub 추천에 **하나도 뜨지 않았다**. 판정 근거를 `curation_query.blueprint`·`recipe.select.filters.v_level_*`·`source_book_id` 로 옮겨 7블록 추가(composer_level·track ×3·etymology·unlock·uncovered). 새 유형이 늘어도 추천이 따라온다. 함께: `DISTINCT ON (set_id)` 중복 제거 + `LIMIT 8`(화면이 전량 렌더하므로 여기서 막는다). 회귀 [recommend-blueprint.integration.test.ts](../apps/web/src/lib/library/__tests__/recommend-blueprint.integration.test.ts) 5건 |
| `auto_promote_v_level_for_user(uuid)` | i+1 zone ≥20 mastered → V+1 |
| `auto_promote_track_level_for_user(uuid, text)` | track promote (threshold 15) |
| `cron_auto_promote_all_users()` | pg_cron 새벽 03 KST 일괄 promote |

### Workflow / RLS Helper

| 함수 | 용도 |
|---|---|
| `is_admin_or_curator()` | RLS / SECURITY DEFINER 게이트 |
| `get_lcp_config()` | vercel_base_url + internal_token (dev 환경에선 NULL) |
| `enroll_library_book(p_book_id uuid)` | 사용자 enroll + 챕터 단어장 auto-subscribe + vocabulary auto-import |
| `extract_vocabulary_for_user(uuid, text[], text)` | Phase 3A 다축 추출 — user/text/auto level 선택 + composite scoring |
| `publish_book_word_sets(p_book_id uuid)` | 챕터 단어장 일괄 발행 trigger (L1 후보 풀, `p_cap` 기본 40) |
| `maintain_reference_stats()` | **읽기 전용 참조 테이블 ANALYZE**(화이트리스트 10종, `statement_timeout=0`). 사전 계열은 갱신이 없어 **autoanalyze 가 영원히 안 돈다** — `shared_dictionary`(219MB)가 `n_live_tup=0` 으로 방치돼 플래너가 계획을 잘못 세웠고 120권 배치의 83번 이후 37건이 연속 타임아웃했다. 대량 적재·사전 갱신 후 필수 |
| `audit_book_extraction(p_book_id uuid)` | 도서 1권의 결함 6종 계산 → `book_extraction_audit` 저장(멱등). 전수 뷰가 300권에서 타임아웃해 **증분으로 전환** |
| `books_needing_audit(p_limit int)` | 미감사/낡은 도서 목록 — 증분 감사 배치(`scripts/lcp/audit-books.mjs`)의 입력 |
| `deliver_chapter_vocab(p_book_id uuid, p_chapter_idx int)` | **L2 개인화 전달**(읽기 전용, ADR 0004 D7) — L1 풀에서 기보유 제외 + i+1 가우시안 재랭킹 + 밀도 기반 분량 `clamp(round(wc/1000×8), 8, 30)` |
| `commit_chapter_vocab(p_book_id uuid, p_chapter_idx int)` | 위 결과를 `vocabularies` 에 담는다(멱등). **삽입 건수 반환** — 쓰기를 별도 함수로 둔 이유는 `RETURNS TABLE(word …)` 의 출력 파라미터가 `INSERT … ON CONFLICT (user_id, word)` 와 이름 충돌(42702)을 일으켜서다 |
| `en_inflection_bases(text)` | 규칙 역굴절 후보 배열. `-men → -man` 은 그 형태가 사전 표제어일 때만 `-en` 규칙을 밀어낸다 (`seamen`→seaman ○ / `becomen`→become 보존) |

---

## Critical FK & Cascade 정합

도서 큐레이션 사이클의 핵심 cascade:

```
library_books (DELETE)
  ├─→ library_book_vocabularies (CASCADE)
  ├─→ library_chapters_master (CASCADE)
  ├─→ library_seed_catalog.imported_book_id (SET NULL — seed unlock!)
  ├─→ user_word_set_subscriptions.source_book_id (SET NULL)
  ├─→ echo_match_sessions.library_book_id (SET NULL)
  ├─→ archaic_candidates.first_seen_book_id (SET NULL — v06.34)
  └─→ texts.library_book_id (NO ACTION — RPC 안전 가드로 차단)

shared_word_sets (DELETE)
  ├─→ shared_words (CASCADE)
  └─→ user_word_set_subscriptions (CASCADE)

vocab_runs (DELETE)
  └─→ vocab_seed_candidates (CASCADE)
       ├─→ vocab_dict_hits (CASCADE)
       └─→ vocab_enrichment_queue (CASCADE)
            ├─→ vocab_curation_decisions (CASCADE)
            └─→ shared_words.source_queue_id (SET NULL — cast-2000 lineage)
```

---

## ENUM / CHECK constraints (선별)

```sql
-- module_id ENUM (실측 2026-08-14: 29 값 — 학습 모듈 9 + 아케이드 19 + echo)
CREATE TYPE module_id AS ENUM (
  'flashcard','spellforge','wordblitz','pairflip',
  'scriptquiz','dictation','wordvault','workspace','textviewer',
  'pirate-quest'
  -- … 아케이드 19종 …
  -- 'echo'  ← 20260814090000. EchoMatch 를 청각 면(F3) 기록 경로로 잇는다.
  --           **기록만 남기고 FSRS 카드는 안 움직인다** (문장이 화면에 떠 있으므로
  --           발화 모방이지 인출이 아니다 — apps/web/src/lib/echo/word-signal.ts).
  -- ⚠️ Postgres 는 enum 값 DROP 을 지원하지 않는다 — 'pirate_quest' 가 0행인 채 남아 있는 이유.
);

-- text_source ENUM
CREATE TYPE text_source AS ENUM ('library','direct-script','direct-file','shared-set');

-- library_books.status TEXT CHECK
'queued','ingesting','normalizing','segmenting','analyzing','curating',
'ready','published','archived','failed',
-- + 세분화 실패: fetch_failed / preview_failed / ingest_failed / enrich_failed

-- texts.user_book_group_id mutual exclusive (v06.34)
CONSTRAINT texts_book_group_exclusive
  CHECK (library_book_id IS NULL OR user_book_group_id IS NULL);

-- texts.cefr_level (A1-C2)
-- vocabularies.difficulty REAL CHECK BETWEEN 1.0 AND 10.0
-- learning_records.rating SMALLINT CHECK BETWEEN 1 AND 4 (FSRS)
-- user_profiles.role text DEFAULT 'user' (admin / curator / user)
-- user_profiles.theme TEXT CHECK ('light','dark','system')
-- user_profiles.locale TEXT CHECK ('ko','en')
-- shared_word_sets.category TEXT CHECK (8 enum)
-- vrl_diagnostic_tests.test_type TEXT (base_v_level / track / comprehensive)

-- shared_dictionary.classified_by TEXT CHECK — 생성 주체 화이트리스트 (v06.36 에 opus_5 추가)
'rule_v1','claude_code_opus_4_7','claude_code_sonnet_4_6',
'claude_code_derivational','claude_code_opus_4_8','claude_code_fable_5',
'claude_code_opus_5'
-- 새 모델로 드레인하려면 이 목록을 먼저 넓혀야 한다 (안 넓히면 INSERT 가 23514 로 막힌다)
-- ⚠️ NULL 도 CHECK 를 통과한다 — 그래서 `classified_by` 를 빠뜨린 INSERT 는 조용히 성공한다.
--    `resolve_dict_headword()` 는 L1~L5 **모든 경로**에서 `classified_by IS NOT NULL` 을 요구하므로
--    그 행은 사전에 존재하되 학습자 해석에는 한 번도 잡히지 않는 유령이 된다.
--    실제 발생: [20260815090000](../supabase/migrations/20260815090000_ngsl_top2000_basic_gaps.sql) 이
--    기초어 11종을 넣고도 해석 0건이었고 [20260815082641](../supabase/migrations/20260815082641_ngsl_basic_gaps_set_classified_by.sql) 로 보정.
--    **shared_dictionary 에 행을 넣는 모든 경로는 classified_by 를 함께 쓴다.**

-- noise_blacklist.category TEXT CHECK
'foreign_word','archaic_grammar','interjection_noise','proper_noun_marker','corrupt_token'
```

---

## RLS 정책 요약

모든 사용자 데이터 테이블 (`texts`, `vocabularies`, `learning_records`, `scores`, `dictation_*`, `echo_match_*`, `user_*`, `achievements`, `daily_activity`, `user_word_set_subscriptions`):

```sql
CREATE POLICY "own data" ON {table}
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

공용 자원 (`shared_word_sets`, `shared_words`, `shared_dictionary`, `dictionary_*`, `library_*`, `vocaflow_*`):
- 모든 인증 사용자 SELECT 가능
- INSERT/UPDATE/DELETE 는 admin/curator 만 (SECURITY DEFINER RPC + `is_admin_or_curator()`)

### 발행 세트는 원본 발행 상태를 상속한다 (v06.35 · [20260813110729](../supabase/migrations/20260813110729_word_set_rls_inherit_source_gate.sql))

`shared_word_sets` / `shared_words` 의 SELECT 정책은 `is_published` 만으로는 부족하다 —
소스 종속 세트(`library_book` · `library_article`)는 **원본이 발행됐는지**까지 본다.

```sql
is_published AND (
  category NOT IN ('library_book','library_article')
  OR (category='library_book'    AND EXISTS(SELECT 1 FROM library_books    b
        WHERE b.id::text = curation_query->>'book_id'
          AND b.status='published' AND b.copyright_safe_in_kr))
  OR (category='library_article' AND EXISTS(SELECT 1 FROM library_articles a
        WHERE a.id::text = curation_query->>'article_id'
          AND a.status='published' AND a.copyright_safe_in_kr))
)
```

**왜** — 이전 정책(`is_published` 단독)에서는 UI 3경로가 전부 막던 세트가 **공개 anon 키로는 읽혔다**.
실측: 미발행 도서 27권의 발행 세트 587개(20,907단어)가 anon 조회로 반환됐다(같은 키로 `library_books`
행 자체는 0 — 책은 막히는데 그 책의 단어장은 열려 있었다). `subscribeSet` 도 `is_published` 만 봐서
set id 만 알면 구독됐다. **화면 게이트는 노출 경계의 증거가 아니다.**

- 기준선은 `applyBookReadGate`(status only) — 카탈로그 게이트의 `published_at IS NOT NULL` 은
  요구하지 않는다([publish-gate.ts](../apps/web/src/lib/library/publish-gate.ts) 가 "카탈로그 ≠ 열람" 을 의도적으로 분리).
- ⚠️ 두 정책의 조건은 **같아야 한다**. 한쪽만 고치면 세트는 가려지는데 단어는 읽힌다.
- 적용 실측: anon 가시 세트 도서 993 → **406** · 아티클 135 유지 · 기타 176 무영향 ·
  service_role 1,169 전부 유지. 기존 구독 71건은 admin 계정이라 영향 0.
- 회귀: [word-set-rls.integration.test.ts](../apps/web/src/lib/library/__tests__/word-set-rls.integration.test.ts) 8건 (anon/service/일반 학습자 실조회).

#### ⚠️ RLS 만으로는 반쪽 — DEFINER RPC 는 별도로 게이트해야 한다 ([20260814024656](../supabase/migrations/20260814024656_rpc_inherit_book_gate.sql))

`SECURITY DEFINER` 함수는 정의자 권한으로 돌아 **RLS 를 통째로 우회한다**. 위 정책을 적용한
뒤에도 일반 학습자(role=user)가 `deliver_chapter_vocab(미발행 Dialogues, ch10)` 를 부르면
**단어 30개가 그대로 나왔다**(같은 세트를 PostgREST 로 조회하면 0행). 같은 데이터에 문이 둘이다.

| 함수 | 문제 | 조치 |
|---|---|---|
| `deliver_chapter_vocab` | 원본 발행 여부 미검사 | pool WHERE 에 `EXISTS(library_books … published+kr_safe)` → **0행 반환**. RAISE 금지 — 호출부가 "0행 = 단어장 없는 도서" 로 읽고 폴백을 탄다 |
| `_enroll_book_subscribe_word_sets` | `p_user_id` 를 **호출자가 지정**하는 DEFINER 쓰기 함수인데 anon·authenticated 에 EXECUTE 부여 → 남의 계정에 구독·단어 주입 가능 | `REVOKE EXECUTE`. 정당한 호출자 `enroll_library_book` 은 DEFINER 라 무영향 |
| `subscribe_article_word_set` | 글 발행 여부 미검사 (현재 135/135 발행이라 노출 0) | `display_only` 와 같은 계약으로 조용히 `RETURN` |

**새 DEFINER 함수를 만들 때 점검**: 그 함수가 읽는 테이블의 RLS 에 원본 발행 조건이 있다면,
같은 조건을 함수 본문에도 **직접** 넣어야 한다. RLS 는 DEFINER 를 지켜 주지 않는다.

`reports`: 본인 INSERT/SELECT, admin UPDATE. ⚠️ 단 테이블이 실재하지 않는다(§요약 드리프트 표 참조).

---

### 영상 (2026-09-13 적용)

`packages/video-factory` 가 찍은 영상을 학습자·교사에게 내보내는 두 조각.

| | |
|---|---|
| `storage.buckets.video` | **공개**(public=true) · 200MB/파일 · `video/mp4` `image/jpeg` `text/vtt` `text/plain` |
| 정책 3 | `video_public_read`(누구나 SELECT) · `video_admin_write` · `video_admin_update` |
| `funnel_events_event_check` | `video_started` · `video_completed` 추가 (17 → 19종) |
| `funnel_events_event_check` (2026-09-19 · 사용자 승인 후 적용, DB 버전 `20260918232454`) | `fit_level_moved` · `fit_sheet_opened` 추가 (38 → 40종) — `20260919100000_funnel_allow_fit_paint.sql`. 목록은 적용 시점 DB 제약에서 옮겼다 |
| `funnel_events_event_check` (2026-09-22 · 사용자 승인 후 적용, DB 버전 `20260922004102`) | `hub_promo_clicked` · `hub_hero_moved` 추가 (40 → 42종) — `20260922090000_funnel_allow_hub_portal.sql`. 목록은 2026-09-22 DB 제약에서 옮겼다 |
| `funnel_events_event_check` (2026-10-14 · 사용자 승인 후 적용) | 원문 이해 교수 판 6종 `csat_meaning_unit_selected` · `csat_meaning_depth_changed` · `csat_meaning_relation_opened` · `csat_meaning_whole_traced` · `csat_meaning_draft_compared` · `csat_meaning_bridge_followed` 추가 (83 → 89종) — `20261014091841_funnel_allow_csat_meaning.sql`. 목록은 적용 직전 DB 제약에서 옮겼다(재조회로 83 확인 뒤 적용) |
| `funnel_events_event_check` (2026-10-24 · 사용자 승인 후 적용, DB 버전 `20261024025906`) | 학습 정리 `csat_summary_opened` · `csat_summary_explored` 추가 (94 → 96종) — `20261024025906_funnel_events_csat_summary.sql`. 은퇴한 `csat_meaning_draft_compared`(T-0091) 는 과거 행 때문에 남김. ⚠️ `_pending_factory_dcp_learning` · `_pending_source_lesson_reflection` 은 이 제약을 두 이벤트 없이 다시 정의한다 — 적용 전 목록 갱신 필요 |
| `funnel_events_event_check` (2026-10-25 · 사용자 승인 후 적용, DB 버전 `20261025143031`) | LCP Story `story_catalog_viewed` · `story_reader_action` 추가 — `20261025143031_lcp_story_s5_reader_context.sql` §C. 목록을 복사하지 않고 적용 시점 식(`pg_get_expr`)에 `OR` 로 더했다. ⚠️ 목록을 손으로 복사해 DROP/ADD 하는 후속 SQL(위 두 `_pending_*` 포함)은 이 두 이름도 지운다 — 보존형으로 고친다 |

⚠️ **왜 공개 버킷인가**: 이 영상의 첫 독자는 로그인하지 않은 **교사**다
(허용 CAC ₩400 → 교사→학급 경로만 성립, `PLATFORM_AUDIT.md`). 로그인 뒤에 두면
"말하지 말고 증명하라" 의 증명이 다시 문 뒤로 들어간다. 만화 버킷(`comic`)과 같은 판단이다.

⚠️ **왜 허용목록을 같이 고쳤나**: 수신구(`/api/analytics/event`)는 계측이 화면을 깨뜨리지
않도록 **어떤 실패에도 204** 를 준다. 코드에만 이름을 늘리면 그 이벤트는 한 건도 안 쌓이면서
아무도 눈치채지 못한다 — 이 저장소가 두 번 겪은 사고다. 회귀
`analytics/__tests__/db-allowlist.integration.test.ts` 가 **실제로 넣어 보며** 지킨다.

## 최근 마이그레이션 (20개)

```
20260917150000  funnel_allow_csat_lecture                   ← 해설 강의 계측 2종 (30 → 32종 · csat_lecture_played · csat_lecture_ended)
20260916120000  funnel_allow_csat_rest                      ← 기출 계측 8종 (22 → 30종). **그중 6종은 코드가 이미 보내던 것** — 지도/계획/훈련이 한 건도 안 쌓이고 있었다
20260915143000  funnel_allow_csat_overlay                  ← 오버레이 관측 2종 (20 → 22종)
20260926130000  video_request_supersede_restore            ← 요청 applied_at + 옛 failed 재시도 차단 + purge 뒤 다시 찍기 되살리기(rerender_requested_at · video_retire_rerendered) — **2026-09-26 적용(사용자 승인)**
20260924150000  video_retire_replace                       ← 내린 편 표 + 요청 교체 모드 + RPC 4 (내리기·되살리기·purge 기록·큐 되돌리기)
20260924130000  video_requests_format_ids                  ← 요청 규격 이름을 코드 정본(wide/vertical/square)에 맞춤
20260924120000  video_requests                             ← 영상 요청 순환(분야·요청·rev·검토·평가 5표) + RPC 6 (아래 참조)
20260915033000  funnel_allow_csat_evidence_opened          ← 기출 해설 「지문 지도」 상호작용 1종 (19 → 20종)
20260914090000  video_job_eval                             ← 영상 평가 결과 5열 + 기록/요약 RPC 2 (아래 참조)
20260913120000  video_jobs                                 ← 영상 공장 큐(편당 1행) + 단계 전진 RPC 2 (아래 참조)
20260913013946  csat_exams_paper_form                      ← 인쇄 형(홀수/짝수/단일). `form`(수준별 A/B)과 다른 축
20260927153152  csat_exams_hakpyeong                       ← 학평 수용: kind+hakpyeong · organizer(kice|edu_office) · grade · exam_year. csat_items_public·csat_coverage 는 평가원만
20260927161216  csat_items_public_restore_authenticated_select  ← ⚠ 오판(hide_stem 을 무력화) — 20260927172604 으로 원복
20260927172604  csat_items_public_rehide_stem                ← authenticated 는 컬럼 단위 SELECT 만(stem 제외) — hide_stem 원복
20260928140054  csat_hakpyeong_hold_self_reviewed            ← 학평 분석 328건(첫 묶음 300 + 파일럿 28) published → in_review — 자기 검수(틀 찍기)라 독립 검수 전 보류
20260928141215  csat_hakpyeong_independent_review_gate       ← 학평 발행 게이트: csat_review_runs(실행·두 단계 독립 풀이) · csat_independent_reviews(회차 누적) · DB 계산 해시 박제 · 자기 검수/풀이 전 공개/변경 뒤 승인 차단 · 변경·철회 시 자동 in_review
20260928141253  csat_hakpyeong_gate_hygiene                  ← csat_analysis_hash search_path 고정 · 새 트리거 함수 anon/authenticated 실행 회수
20260928143924  csat_hakpyeong_rereview_link                 ← 게이트 v2: csat_review_runs.kind(blind|rereview)·parent_run_id·solve_answer_hash(+backfilled 18) · 분석만 바뀐 재검수는 같은 문항·페르소나의 최초 블라인드 풀이에 잇는다(원문·정답이 풀이 때와 같을 때만) · rereview 는 solve 불가
20260928152323  csat_item_units                              ← 근거 단위 목록 csat_item_units(원문 해시·버전별 1행 · lib-evidence-units.mjs 생성 · 학평 2,910) · 분석/검수 units_hash · 학평 게이트: 목록 불일치·목록 없이 박제된 승인 불인정 · 목록 변경 시 자동 in_review · R-CHART 발행 보류(도표 이미지 근거 없음)
20260930190349  csat_review_stamp_at_reveal                  ← 게이트 v3(PR #126 리뷰): 검수 해시를 공개(reveal) 시점에 박제·제출 시 대조 · blind 풀이=공개 입력 · 게이트는 NEW 로 판정(csat_valid_review_personas_row)·현재 근거 목록 대조 · 게이트 트리거가 analyst_run/units_hash/units_version 변경에도 · 발행·목록 쓰기 같은 행 잠금 · 목록 쓰기 시점 원문 대조 · RPC csat_current_units_many / csat_units_build_input / csat_valid_review_personas_many / csat_rereview_parent / csat_publish_hakpyeong
20260930203522  csat_review_ledgers                          ← 학평 검수 모니터 원장 3개: csat_review_prechecks(사전 검사 · 키=분석·분석 해시·단위 해시·검사기 버전) · csat_review_batches(배치 비용 · tokens null=미기록) · csat_review_followups(추적 목록) — RLS on · anon/authenticated 권한 없음
20261001062641  csat_review_prechecks_input_hash             ← csat_review_prechecks 에 input_hash(지문 입력 해시) 추가 · PK 에 포함 — units_hash 는 경계만 해시해 지문 글자 변경을 못 가른다(Codex 리뷰). 기존 행은 '' → 화면에서 「사전 검사 다시」
20261001101635  csat_scope_type_reports_coverage             ← 학평 전면 적용 P1: csat_type_reports 에 organizer(kice·edu_office)·grade(평가원 0 · 학평 1~3) 열 + 짝 CHECK — 기존 26행 kice·0, 키는 아직 type_id(옛 importer 호환 · 확장은 P4) · csat_coverage_scoped(p_organizer, p_grade) 신설(service_role 만) — 기존 csat_coverage() 무변
20261014091841  funnel_allow_csat_meaning                     ← 원문 이해 교수 판 계측 6종(83 → 89종 · 속성은 닫힌 열거형만 · 의미 id · 학습자 글 없음)
20261002060000  csat_type_reports_scope_pk                    ← 학평 전면 적용 P4: csat_type_reports 기본 키 (type_id) → (type_id, organizer, grade) — 한 유형에 평가원(kice·0)과 학평(edu_office·1~3) 리포트가 함께 있게 · 기존 26행은 전부 (kice, 0) · importer upsert onConflict 동반 변경
20261001110017  csat_hakpyeong_learner_exposure              ← 학평 전면 적용 P2: csat_items_public = 평가원 + 발행된 분석이 있는 학평(뷰가 정본) · 끝에 organizer·grade 열(+authenticated 열 권한, stem 차단 유지) · csat_item_skeletons(학평 골격 — 학평 원문 조각을 저장소 대신 DB에, 학습자는 발행분만 RLS, 쓰기 서비스 역할, item_id like 'H%' CHECK)
20260913000100  video_bucket                               ← 공개 Storage 버킷 `video` + 정책 3 (아래 참조)
20260912235900  funnel_events_video                        ← 영상 관측 2종을 허용목록에 (없으면 조용히 버려진다)
20260906093000  grade_dcp_item_explain_on_correct          ← 정답일 때도 해설을 돌려준다
20260906080000  idx_dcp_items_ref_id                       ← (ref_id, id) 31 MB
20260906030000  funnel_events_allow_missing_events         ← 없는 이벤트를 0 으로 세지 않는다
20260906001200  drop_csat_dcp_inventory_superseded         ← 만들었다가 지웠다. 같은 집계표가 이미 있었다(위 🧮)
20260906000100  acp_article_rollup_published_only          ← 91,356행 전수 → 발행분 293행. 29.8초 → 75ms
20260905225539  acp_article_rollup                         ← ACP 콘솔 카운트 38개를 1회로 (위 🧮)
20260905161000  lbv_lemma_prefer_frequent                  ← 표제어 동률 시 빈도 높은 쪽
20260905160000  shared_words_pronunciation_sync            ← 발음 동기화
20260905100000  frym_and_ocean_facts_source                ← ACP 피드 2종
20260830140000  textbook_volume_renders                    ← TBP 조판 기록(권당 1행 · admin 읽기). 아래 참조
20260822013136  dictionary_categories_public_read           ← 분류 트리 anon 읽기(is_active 만)
20260822090000  textbook_shelf_sources                     ← 지문 출처 집계 + 교육과정 어휘 개수 (둘 다 anon 실행 가능)
20260821140000  user_textbook_selections                   ← 내가 고른 교재(step 번호만). RLS 본인 전용
20260821120000  textbook_shelf_inventory                   ← 학습자용 재고 집계 RPC (테이블은 admin 전용 유지)
20260815020000  close_client_writable_gaps                 ← 🔴 고아 테이블 anon 개방 + 초대코드 우회 (아래 참조)
20260814150000  user_profiles_privilege_escalation_guard   ← 🔴 권한 상승 차단 (아래 참조)
20260813090000  scores_content_ref                         ← v07 "어떤 자료로 학습했나" (프레임워크 Phase 1)
20260812150000  dictation_persistence                      ← v07 받아쓰기 영속화 (2 table + 3 RPC)
20260608222931  v_text_content_user_book_group_v2          ← v06.34
20260608222229  texts_user_book_group_id
```

전체 누적 115건 (파일 기준 실측 2026-06-28). 디렉토리: `supabase/migrations/`. (최신: `20260628220000_p1_plan_weekday_per_item` — study_plan_items weekdays int[] 추가 + study_plan_schedule DROP(요일을 항목별로·시간 제거) · 직전: `20260628210000_p1_plan_rich_compose`)

v06.140 이후 추가: `20260706000000_admin_collect_quality_metrics` — `admin_collect_quality_metrics()` RPC(SECURITY DEFINER, role='admin' 검사 후 `collect_quality_metrics()` 위임, EXECUTE→authenticated). `/admin/quality` 수동 수집 버튼용.

v06.35: `collect_quality_metrics()` 에 **M7 SSoT 드리프트** 추가 ([20260814015130](../supabase/migrations/20260814015130_quality_metrics_ssot_drift.sql)) —
`published_set_ssot_drift_books` · `_words` 2행(stage=publish). 발행 도서의 발행 세트를 현
`select_book_chapter_vocab` 결과와 대칭차집합으로 비교한다(I10 과 같은 정의). `dims.drifted` =
`{도서명: 건수}`. **왜 필요했나** — I10 은 `run_content_quality_gates('book', id)` 에만 있어
전역 게이트에도 `/admin/quality` 에도 뜨지 않았고, 그래서 발행 도서 전권이 어긋난 채 몇 주가 갔다.
비용: 도서당 추출 1회 — 발행 12권 기준 수집 전체가 9행/즉시 → **11행/21.9초**로 늘어난다(야간 03:10).
⚠️ 드리프트 서브쿼리는 **temp table 로 1회만** 평가할 것 — CTE 로 두면 outer 참조 수만큼 재실행돼
19초가 37.9초가 된다(`EXPLAIN ANALYZE` 로 SubPlan 2개 확인).

### 영상 공장 큐 — `video_jobs` (2026-09-13)

영상 **73편**을 찍어 발행하는 동안 그 과정이 **어디에도 남지 않았다.** 진행은 오직 「파일의
존재」로만 표현됐고(mp4 가 있으면 찍은 것), 그래서 실패는 콘솔에 한 줄 찍히고 사라졌으며
「언제 찍었나」의 근거가 없었다. `book_quiz_jobs`·큐레이션 잡은 전부 이걸 갖는다.

| | |
|---|---|
| 테이블 | `video_jobs` — **편당 한 행**. 자연키 `video_id` UNIQUE · admin RLS · `set_updated_at` 트리거 |
| 단계 | `queued → voiced → rendered → packaged → published` (+ `failed`) |
| 진척 | `scenes` · `voice_clips` · `formats_rendered` · `seconds` · `bytes` · `thumb` · `captions` — **못 잰 것은 null**(0 으로 뭉개면 「없다」는 거짓이 된다) |
| 이력 | `voiced_at` · `rendered_at` · `packaged_at` · `published_at` |
| RPC | `video_job_advance(video_id, kind, stage, metrics, error)` → service_role · `video_jobs_overview()` → service_role·authenticated |

**왜 편당 한 행인가** — 단계는 여섯인데 관리자가 묻는 것은 「이 편이 어디까지 왔나」 하나다.
단계마다 행을 만들면 73×6=438행을 훑어야 그 답이 나온다.

**왜 UPDATE 가 아니라 RPC 인가** — 단계는 **앞으로만** 간다. 그냥 UPDATE 를 허용하면 늦게 끝난
단계가 먼저 끝난 단계를 덮어 뒤로 돌린다(렌더를 두 번 돌리면 실제로 그렇게 된다). 순서를 RPC
안에서 한 번만 정의하고, 낮은 단계로 가는 호출은 **조용히 무시**한다 — 그래서 전 단계가 재실행 안전이다.

⚠️ `kind` CHECK 는 `packages/video-factory/src/spec/types.ts` 의 `VideoKind` 와 **같은 목록이어야**
한다. 적용 직전에 `method`·`advice` 를 넣었는데, 안 넣었으면 그 11편의 등재가 CHECK 위반으로 죽는다.

⚠️ 쓰는 쪽(`packages/video-factory/src/jobs/client.ts`)은 **8초 타임아웃 + 첫 실패 시 그 실행 동안
기록 끄기 + 예외 안 던지기**를 지킨다. 기록은 본 작업의 곁가지인데, 곁가지가 본 작업을 인질로
잡은 적이 있다(실측: DB 가 응답하지 않는 동안 `enqueue` 가 62번 타임아웃을 기다려 10분을 넘겼다).

### 영상 요청 — 요청 → 기획 → 설계 → 검토 → 적용 → 평가 (2026-09-24)

`/admin/video` 는 보기만 하던 화면이었다. 목록은 코드 규칙이 만들고 나레이션도 코드에 박혀 있어, 분야를 늘리려면 코드를 써야 했고 사람이 승인하는 단계가 없었다.

| | |
|---|---|
| 테이블 | `video_domains`(분야 = 설정, 시드 5 · `target_kinds` = 기획 후보 종류) · `video_requests`(요청 1행 · `phase`) · `video_request_revisions`(기획·설계 초안, `(request_id, rev)` UNIQUE) · `video_request_reviews`(결정·코멘트) · `video_request_evaluations`(규격 + 목적 평가, `(request_id, rev)` UNIQUE) |
| RLS | 5표 모두 admin 읽기(`video_is_admin()`). 쓰기는 **RPC 로만** — `video_domains` 만 admin 전체 권한 |
| RPC (화면 · authenticated, 안에서 admin 확인) | `video_request_create` · `video_request_review(id, rev, decision, comment)` — `designed` 의 **최신 rev** 에만, 수정·반려는 코멘트 필수 · `video_request_cancel` |
| RPC (CLI · service_role) | `video_request_add_revision` → `designed` · `video_request_advance` — **현재 rev 에 approve 결정이 없으면 `applying` 불가** · `video_request_record_evaluation` → `evaluated` |
| 변경 | `video_jobs_kind_check` 에 `'request'` 추가 — 요청 편이 기존 큐로 흐른다 |

phase: `requested → designed → (changes_requested ↺ | approved | rejected) → applying → applied → evaluated` · `failed` · `cancelled`.
전이 규칙은 DB 한 곳(RPC)에 있다 — 화면·드레인 어느 쪽도 phase 를 직접 UPDATE 하지 않는다.

### 영상 내리기 · 교체 — `video_retirements` · `video_requests.mode` (2026-09-24)

| | |
|---|---|
| 테이블 | `video_retirements` — `video_id` PK · `reason` NOT NULL · `retired_at` · `restored_at`(null = 지금 내림) · `purged_at`(파일 삭제) · admin 읽기 RLS |
| 열 | `video_requests.mode` new/replace — replace 면 `video_id` = 대상 id(요청 때 확정) |
| 인덱스 | `video_requests_video_id_live_uniq` — 부분 유일(approved·applying·applied). 옛 `video_requests_video_id_key` UNIQUE 는 제거(같은 자리를 여러 번 교체) |
| RPC (화면) | `video_retire(id, reason)` · `video_restore(id)` — purged 면 거절 · `video_request_create(…, p_mode)` |
| RPC (service_role) | `video_retire_mark_purged(id)` · `video_job_restart(id, kind)` — 교체 시작 때 큐 행을 queued 로 |
| 20260926130000 | `video_requests.applied_at`(applied 전이 순간의 `video_jobs.published_at` — 평가 창의 시작) · `video_request_advance` 가 같은 자리에 더 새 요청이 있는 `failed` 의 재시도를 거절 · `video_retirements.rerender_requested_at` · `video_restore` 는 purged 면 거절 대신 다시 찍기 요청 · `video_retire` 는 재내림 때 요청을 지움 · `video_retire_rerendered(id)`(service_role — 렌더 완료 뒤 purged_at 해제 + 되살림) |

### 영상 평가 결과 — `video_jobs` 의 평가 열 (2026-09-14)

큐는 **어디까지 왔나**(단계)는 답해도 **잘 찍었나**는 못 답했다. 그래서 결함은 스틸을 띄워
눈으로 볼 때만 드러났고, 219개 컴포지션에서 되풀이할 수 없는 방식이었다.

| | |
|---|---|
| 열 | `eval_at` · `eval_pass` · `eval_fail` · `eval_unknown` · `eval_axes jsonb` |
| 인덱스 | `idx_video_jobs_eval_fail` — **부분**(`eval_fail > 0`). 대부분 0 이라 전체 인덱스는 낭비다 |
| RPC | `video_job_evaluate(video_id, pass, fail, unknown, axes)` → service_role · `video_eval_overview()` → service_role·authenticated |

**왜 같은 행인가** — 관리자가 묻는 것은 「이 편이 어디까지 왔고 규격 안인가」 하나다.
두 표를 맞대야 답이 나오면 화면이 그 조인을 매번 해야 하고, 한쪽만 갱신되면 둘이 갈린다.

**왜 축을 jsonb 로 두나** — 축은 늘어난다(지금 7종 + 규격별 음량 3). 축마다 열을 만들면
축을 더할 때마다 마이그레이션이 필요하고, 그러면 **축을 안 더하게 된다.** 판정 규칙의 정본은
`packages/video-factory/src/spec/evaluate.ts` 이고 DB 는 결과를 담기만 한다.

⚠️ **합계 세 개를 따로 두는 이유**: jsonb 안을 세면 화면이 매번 배열을 훑어야 하고, 무엇보다
**못 잰 축(unknown)이 조용히 합격으로 접힌다.** 세 수를 분리해 두면 `pass + fail ≠ 전체` 가
눈에 보인다.

⚠️ **`stage` 를 건드리지 않는다.** 평가는 제작의 단계가 아니라 그 위의 판정이다 —
섞으면 「평가에서 떨어졌다」가 「아직 안 찍었다」로 읽힌다. 그래서 기록 RPC 는 **행을 만들지도
않는다**(없는 편의 평가를 받아 행을 만들면 큐에 유령이 생긴다).

### DB 헬스 수집층 — `db_health_metrics` (2026-09-06)

인프라(콘텐츠가 아니라 **DB 자체**)를 재는 스냅샷. `quality_metrics` 와 같은 형태이고 목적만 다르다 —
`quality_metrics` 는 파이프라인 산출물의 품질을, 이쪽은 그 산출물을 담는 그릇의 상태를 본다.

| | |
|---|---|
| 테이블 | `db_health_metrics(id, measured_at, axis, metric, value numeric, dims jsonb)` · RLS read=admin · 인덱스 3 (metric·axis·`(metric, dims->>'table')` 추세용) · 보존 180일(수집기가 직접 purge) |
| 일 1회 | `collect_db_health_metrics()` — 5축 capacity·cron·latency·connections·advisor. **jobid=15** `40 18 * * *`(KST 03:40). 첫 실행 38행. `stats_stale_tables` 는 **`pg_statistic` 실재 여부**로 판정하고 드리프트 절은 `counter_age_min >= 1440` 일 때만 적용한다 (`20260908035514`) — 활동 카운터로 판정하던 동안 재기동마다 16/16 오탐이었다 |
| 주 1회 | `collect_db_health_integrity()` — ⑥ integrity. **jobid=16** `50 18 * * 0`(일 KST 03:50). 첫 실행 4행 |
| 화면 버튼 | `admin_collect_db_health_metrics()` · `admin_collect_db_health_integrity()` (role='admin' 검사 후 위임, EXECUTE→authenticated) |
| 마이그레이션 | [20260906010000](../supabase/migrations/20260906010000_db_health_metrics.sql) · [010500](../supabase/migrations/20260906010500_db_health_integrity.sql) · [011000](../supabase/migrations/20260906011000_db_health_advisor_fix.sql) · [011500](../supabase/migrations/20260906011500_db_health_integrity_noise_filter.sql) |

**설계 원칙 — 수집기는 판정하지 않는다.** 임계값이 하나도 없다. `dims` 에 목록·상위 표본을 통째로
싣고("어느 인덱스가 미사용인지", "어느 잡이 몇 시간째 미성공인지"), 위험 여부는 DB 밖 에이전트가
추세와 원인을 보고 정한다. 상수를 SQL 에 굳히면 그 상수가 판단을 대신하고, 그때부터 아무도 안 고친다.

새 지표(축별): `db_size_mb` · `table_size_mb`(상위 25 · 테이블당 1행) · `stats_stale_tables` ·
`unused_index_mb` · `bloat_sampled_pct`(회전 표본) / `cron_fail_24h` · `cron_stale_max_hours` /
`slow_stmt_count` / `conn_used_pct` / `anon_exposed_tables` · `anon_exposed_without_rls` ·
`rls_missing_tables` · `exposed_secdef_funcs` · `mutable_search_path_funcs` /
`function_errors` · `cron_broken_commands` · `unindexed_fk` · `invalid_objects`.

⚠️ **비용 함정 3개 (실측)**
1. `pgstattuple_approx` 를 상위 6표에 한 번에 → **120초 타임아웃**. 1,974MB 짜리
   `library_article_vocabularies` 는 **단독으로도 초과**한다. → 회전 표본 1회 1표 · heap 200MB 이하 ·
   `set local statement_timeout='25s'` · 실패해도 앞 축의 행은 남긴다(블록을 맨 뒤에 둔 이유).
2. 함수 정적 분석(128개)은 일 1회 배치에 넣지 않는다. 지금 야간 잡이 죽는 이유가 정확히
   "한 배치가 너무 많은 일을 한다" 이다.
3. `plpgsql_check` 는 `create temp table _x` 를 못 본다 → 첫 실행 25건 중 **21건 오탐**.
   밑줄 접두 임시 테이블(42P01)과 record 미할당(55000)을 `suppressed` 로 분리해 4건으로 줄였다.
   억제 건수·사유는 `dims` 에 남긴다(규칙이 틀렸는지 되짚을 수 있어야 한다).

추가 확장: `plpgsql_check` 2.8 (schema `extensions`). `pgstattuple` · `pg_stat_statements` 는 기존 설치분 사용.

### DB 헬스 판정층이 결과를 남기는 자리 — `db_health_findings` (2026-09-06)

수집(`db_health_metrics`)이 **사실의 이력**이라면 이 표는 **판단의 이력**이다.
판정은 DB 밖(Claude Code 명령 `/db-health-audit`)에서 하는데, 판정이 대화 안에서만 살면
다음 실행 때 처음부터 다시 세고 "이건 지난주에 이미 봤다 / 이건 이번에 새로 생겼다" 를 구별하지 못한다.

| | |
|---|---|
| 테이블 | `db_health_findings(fingerprint UNIQUE, axis, severity, title, detail, evidence jsonb, suggested_sql, status, first_seen_at, last_seen_at, occurrences, resolved_at, note)` · RLS read=admin |
| 쓰기 | `upsert_db_health_finding(...)` — 같은 지문은 갱신 + `occurrences` 증가. **resolved 였다면 다시 open** (재발은 신규보다 나쁜 신호다) |
| 닫기 | `close_missing_db_health_findings(text[])` — 이번 판정에서 안 보인 open/ack 를 resolved 로. 고쳐진 문제가 화면에 남으면 화면 전체를 못 믿게 된다 |
| 사람 조작 | `admin_set_db_health_finding_status(id, status, note)` — role='admin' 검사. ack/resolved 표시만 |
| 마이그레이션 | [20260906020000](../supabase/migrations/20260906020000_db_health_findings.sql) |

**`suggested_sql` 은 실행 경로가 없는 문자열이다.** `VACUUM FULL`·`DROP INDEX` 는 되돌릴 수 없거나
되돌리는 데 몇 분씩 락을 잡는다. 조치는 사람이 SQL 을 보고 승인한다(CLAUDE.md — 마이그레이션 자동 적용 금지).

`upsert_db_health_finding` · `close_missing_db_health_findings` 는 role 검사를 하지 않는다 —
에이전트가 MCP 로 postgres 권한에서 부르므로 `auth.uid()` 가 없다. 대신 **권한 자체를 좁혀서** 막는다
(public·anon·authenticated 에서 EXECUTE 회수).

**이상 감지 · 위험 작업 체크포인트** (마이그레이션 [20260906040000](../supabase/migrations/20260906040000_db_health_anomaly_checkpoint.sql))

| | |
|---|---|
| `db_health_anomalies(p_window_days=30, p_min_samples=5)` | 지표별 자기 이력 대비 **MAD 기반 robust z** + 직전 대비 변화율. 임계값을 돌려주지 않는다 — 판정은 여전히 DB 밖. `SECURITY INVOKER` 라 RLS 가 그대로 적용된다 |
| `db_health_checkpoints(label, phase, measured_at, note)` | 위험 작업 앞뒤의 라벨 붙은 스냅샷. `unique(label, phase)` — 같은 키를 다시 찍으면 덮어쓴다(작업을 다시 시작했는데 옛 before 가 남으면 비교가 거짓이 된다) |
| `record_db_health_checkpoint(label, phase, note)` | 스냅샷을 찍고 라벨을 건다. SECURITY DEFINER · anon·authenticated 회수 |
| `db_health_checkpoint_diff(label)` | before/after 비교. **full outer join** |
| `admin_record_db_health_checkpoint(...)` | 화면용 admin wrapper |

⚠️ **왜 표준편차가 아니라 MAD 인가** — 표본이 적고 이상치가 섞이면 표준편차는 이상치 자신에게 끌려간다
(한 번 튄 값이 σ 를 키워 그 다음부터는 아무것도 이상해 보이지 않는다). MAD 는 절반이 오염돼야 무너진다.
`1.4826` 은 정규분포에서 MAD 를 σ 눈금으로 맞추는 상수다.

⚠️ **표본이 모자라면 숫자를 지어내지 않는다.** 실측: **n=2 면 robust_z 가 수학적으로 항상 0.67** 이다
(MAD = |x−median| 이므로 |x−median|/(1.4826·MAD) = 1/1.4826). 그래서 `p_min_samples` 미만인 계열은
아예 돌려주지 않는다 — 소음을 이상 징후로 인쇄하면 그 화면은 곧 꺼진다.

⚠️ **diff 가 full outer join 인 이유** — `disappeared`(after 에 그 지표가 없다 = 그 축의 수집이 실패했다)가
가장 중요한 신호인데, 수집기는 축마다 예외를 삼키도록 만들어져 있어 함수는 성공으로 끝난다.
inner join 으로 비교하면 그 줄이 조용히 빠져 "아무 변화 없음" 으로 보인다.
**알려진 양성**: `bloat_sampled_pct` 는 회전 표본이라 거의 항상 `disappeared` 1 + `appeared` 1 이 함께 나온다.

⚠️ `percentile_cont` 는 **double precision** 을 돌려주는데 `round(double, int)` 는 존재하지 않는다
(`round` 는 numeric 2인자와 double 1인자만 있다). 그래서 본문에 `::numeric` 캐스트가 붙어 있다.

**면제** `db_health_exceptions(fingerprint PK, reason, evidence, created_at, expires_at)` —
저장소가 이미 내린 결정을 판정층이 다시 올리지 않게 한다(마이그레이션 [20260906031000](../supabase/migrations/20260906031000_db_health_exceptions.sql)).
`upsert_db_health_finding` 이 살아 있는 면제를 보면 `status='excepted'` 로 넣고 사유·근거를 `note` 에 단다.
`close_missing_db_health_findings` 는 면제를 건드리지 않는다 — 안 보인 것이 아니라 **건너뛴** 것이다.
`evidence`(그 결정이 어디 적혀 있는지)는 **필수**다. 근거 없는 면제는 면제가 아니라 은폐다.
`expires_at` 이 지나면 면제가 풀려 다시 판정 대상이 된다 — 「지금은 이렇게 두기로 했다」와
「영원히 괜찮다」는 다르다. 등록된 면제 1건: `advisor:security_definer_view:csat_items_public`
(csat_items 는 RLS + authenticated 전용, 뷰는 저작권 있는 지문·선지를 뺀 열만 투영 — 뒤집으면 공개 CSAT 화면이 빈다).

지문 규칙 `<axis>:<대상>:<증상>` — 예 `cron:content-gate-nightly:failing` ·
`integrity:function:analyze_book_vrl` · `advisor:security_definer_view:csat_items_public`.

### CSAT 소재 소스 콘솔 — `csat_source_rollup()` (2026-09-06 · **적용됨**)

④ 소재 화면이 방문마다 `library_articles` 91,360행을 훑던 것을 DB 쪽 집계로 내렸다.

| | |
|---|---|
| 표 | `csat_source_snapshots`(추이 · `taken_at desc` 인덱스) · `csat_source_registry`(원천 등록부) · `csat_source_targets`(소재별 수확 목표) |
| 집계 | `csat_source_rollup()` → 실측 1.4~2.6초. EXECUTE→service_role 만 |
| 스냅샷 적재 | `csat_source_snapshot_take(p_by text default 'cron')` |
| 읽는 곳 | `apps/web/src/lib/csat/source-console.ts` — 스냅샷 **2행**(증감을 내려면 직전 행이 필요하다) |
| 마이그레이션 | [20260906200000](../supabase/migrations/20260906200000_csat_source_console.sql) (원격 적용 버전 `20260906111534`) |

⚠️ 조회가 죽으면 화면은 빈 표가 아니라 `error` 를 받는다 — **「0편」과 「못 잼」은 다른 말이다.**

### first_sentence 일괄 보정 — `repair_vocab_first_sentences()` (2026-09-12 **적용됨**)

2026-09-05 폭주(분당 최대 6,859건 · 피크 초당 114)의 대체 경로. 청크 500행을 jsonb 배열로
받아 한 트랜잭션으로 UPDATE 하고, `is distinct from` 으로 값이 같은 행은 쓰지 않는다(WAL 을
만들지 않는다). 표 이름을 문자열로 받으므로 **화이트리스트 2종**(`library_book_vocabularies` ·
`library_article_vocabularies`)이 유일한 방어선이다.

| | |
|---|---|
| 시그니처 | `repair_vocab_first_sentences(p_table text, p_rows jsonb) → integer` (고친 행 수) |
| 보안 | SECURITY **INVOKER** — 호출자가 service_role 이라 DEFINER 가 필요 없다. EXECUTE 는 `service_role` 만(public·anon·authenticated 회수) |
| 부르는 곳 | `scripts/dict/repair-first-sentence.mts` |
| 마이그레이션 | [20260906074500](../supabase/migrations/20260906074500_batch_first_sentence_repair.sql) (원격 버전 `batch_first_sentence_repair`) |

적용 직후 실호출로 검증(2026-09-12): 빈 배열 두 표 모두 0 · 허용되지 않은 표와 비배열은 각각
exception · 같은 값을 보내면 **0행**(`is distinct from`) · 다른 값을 보내면 1행이 실제로 바뀌고
되돌리기도 1행. `create function` 은 본문을 검증하지 않으므로 **적용 성공 = 동작 확인이 아니다.**

⚠️ **같은 파일에 있던 `collect_db_health_snapshot()` 래퍼는 적용하지 않고 버렸다.** 이 파일이
적용을 기다리는 6일 사이에 [20260908035514](../supabase/migrations/20260908035514_db_health_stats_criterion_pg_statistic.sql) 가
더 나은 자리에서 같은 문제를 해결했다 — `collect_db_health_metrics()` 본문이 카운터 나이를 직접
계산하고 `pg_statistic` 실재 여부로 판정한다. 2026-09-12 원격 실측 `stats_counter_age_min` **14행** ·
`unreliable` 낙인 **14행** · cron `db-health-daily` 는 이미 `collect_db_health_metrics()` 를 부른다.
지금 래퍼를 얹으면 같은 지표가 실행마다 **중복 삽입**된다. 고치는 게 아니라 되돌리는 변경이다.

### DB 헬스 라이브층 — `admin_db_health_live()` (2026-09-06)

스냅샷(`db_health_metrics`)은 일 1회다. 그건 「어제 어땠나」에 답하지 **「지금 무슨 일이 벌어지고
있나」에는 답하지 못한다.** 이 저장소의 실제 장애 두 건(09-06 08:06 UTC 55분 전면 정지 ·
09-05 단건 PATCH 폭주)은 둘 다 스냅샷 사이에서 시작해 스냅샷 사이에서 끝났고,
그동안 `/admin/db` 는 어제 숫자를 최신처럼 그리고 있었다.

| | |
|---|---|
| 본체 | `db_health_live_snapshot()` → `jsonb`. **권한 검사 없음** — 실행 권한을 public·anon·authenticated 에서 전부 회수해서 막는다. 갈라 둔 이유는 이 본체를 실 DB 에서 그대로 검증할 수 있게 하려고 |
| 화면용 | `admin_db_health_live()` — role='admin' 검사 후 위임. EXECUTE→authenticated |
| 읽는 곳 | `pg_stat_activity` · `pg_locks` · `pg_stat_database` · `pg_settings` · `cron.job_run_details` — **카탈로그 뷰만**. 테이블 스캔·쓰기 없음 |
| 돌려주는 키 | `conn{max,total,active,idle,idle_in_tx,waiting,used_pct}` · `cache_hit_pct` · `db_size_mb` · `blocked_locks` · `longest_query_s` · `longest_xact_s` · `oldest_idle_in_tx_s` · `deadlocks` · `rollbacks` · `cron_fail_24h` · `cron_running` · `sessions[12]` · `blockers[]` · `cron_recent[10]` |
| 판정 창 | `cron_fail_1h` 와 `blks_hit`/`blks_read` **증분**. 24시간 누적치·`uptime_h`·누적 `cache_hit_pct` 는 맥락으로만 돌려준다 ([20260906215000](../supabase/migrations/20260906215000_db_health_live_now_window.sql)) |
| 마이그레이션 | [20260906190000](../supabase/migrations/20260906190000_db_health_live.sql) · [215000](../supabase/migrations/20260906215000_db_health_live_now_window.sql) |

⚠️ **누적 통계로 「지금」을 판정하면 재시작할 때마다 장애가 뜬다.** 실측 2026-09-06 12:40 UTC —
화면이 「장애」였는데 근거 둘이 모두 과거였다: 예약 실패 61 중 **60건이 10:21 UTC 재시작 이전**
(재시작 후 성공 142 · 실패 1)이고, 캐시 적중 92.8% 는 `pg_stat_database` 가 **재시작 이후 누적**이라
캐시가 빈 채로 시작한 2시간 평균이었다(그 사이 92.8 → 93.2 로 **오르는 중**이었다).
그래서 판정은 1시간 창과 폴링 증분에서만 하고, 표본이 하나뿐이면 「모름」으로 둔다.

⚠️ **`cron.job_run_details` 에는 `jobname` 컬럼이 없다**(`jobid` 만). 첫 정의가 그 컬럼을 읽어
호출 즉시 `42703` 으로 죽었다 — 잡 이름은 `cron.job` 을 `jobid` 로 조인해서 얻는다.
`create function` 은 본문을 검증하지 않으므로 **적용 성공 = 동작 확인이 아니다.**

⚠️ **jsonb 한 덩어리로 돌려주는 이유** — 열 여섯 개짜리 composite 을 만들면 지표를 하나 더할
때마다 마이그레이션이 필요해지고, 그러면 화면이 먼저 굶는다.

⚠️ **여기에 집계 쿼리를 더하지 말 것.** 화면이 15초마다 부르므로 비용이 그대로 상시 부하가 된다
(직전 장애 원인이 **읽기 포화**였다). 무거운 것은 스냅샷 수집기로 보낸다.

### DB 헬스 조치층 — `db_health_action_log` + 허용 목록 (2026-09-06)

지금까지 `/admin/db` 는 조치 SQL 을 **보여 주기만** 했다. 그 선택은 `VACUUM FULL`·`DROP INDEX`
같은 되돌릴 수 없는 조작을 막기 위한 것이었고 그건 여전히 옳다. 하지만 장애 대응에는 **초 단위로
눌러야 하는 조치**가 따로 있다 — 폭주하는 잡을 끄고, 걸린 세션을 끊고, 통계를 다시 뜨는 일이다.

| 등급 | 조치 | 무엇이 일어나나 |
|---|---|---|
| safe | `analyze_table(대상)` | 그 표의 실행계획 통계 갱신. 락 없음 |
| safe | `analyze_stale_tables` | 7일 넘게 안 뜬 public 표 최대 20개 ANALYZE |
| safe | `cancel_query(pid)` | `pg_cancel_backend` — 쿼리만 중단, 연결은 산다 |
| safe | `cron_enable_job(잡이름)` | `cron.alter_job(active := true)` |
| guarded | `terminate_backend(pid)` | `pg_terminate_backend` — 연결을 끊고 트랜잭션 롤백 |
| guarded | `terminate_idle_in_tx` | idle in transaction 5분 초과 세션 전부 종료 |
| guarded | `cron_disable_job(잡이름)` | `cron.alter_job(active := false)` |
| **없음** | `VACUUM FULL` · `DROP INDEX` · `ALTER SYSTEM` · 마이그레이션 | 화면이 실행하지 않는다. SQL 만 건넨다 |

| | |
|---|---|
| 감사표 | `db_health_action_log(action, tier, target, reason, actor, finding_id, started_at, finished_at, ok, result, error)` · RLS read=admin · 쓰기 정책 없음 |
| 본체 | `db_health_run_action(action, target, reason, finding_id, actor)` — 권한 검사 없음, EXECUTE 회수로 막는다 |
| 화면용 | `admin_run_db_health_action(action, target, reason, finding_id)` — role='admin' 검사 후 위임 |
| 마이그레이션 | [20260906190500](../supabase/migrations/20260906190500_db_health_actions.sql) |

⚠️ **허용 목록은 함수 본문에 박혀 있다.** 표로 빼면 표에 행 하나를 넣는 것으로 임의 SQL 실행이
되고, 그 표에 쓸 수 있는 사람은 곧 DB 전체에 쓸 수 있는 사람이다.
`analyze_table` 은 `to_regclass` 를 거치고 `relkind in ('r','p') and nspname='public'` 을 확인하므로
주입 경로가 닫혀 있다.

⚠️ **실패를 `raise` 로 올리면 감사 로그가 함께 롤백된다.** PostgREST 는 오류 시 트랜잭션을 통째로
되돌리고 Postgres 에는 자율 트랜잭션이 없다. 실측(2026-09-06): 실패 5건을 일으켰더니 로그에 남은
것은 **성공 1건뿐**이었다. 그래서 실패는 예외가 아니라 **결과값**(`ok=false`)으로 돌려준다.
`guarded` 는 사유 5자 미만이면 실행 전에 거절한다 — 사유 없는 강제 종료는 다음 사람이 해석하지 못한다.

⚠️ **화면 카탈로그와 이 목록이 갈리면 안 된다.** 화면 쪽 `ACTION_CATALOG`
(`lib/admin/db-health/types.ts`)가 여기와 어긋나면 눌러도 `허용 목록에 없는 조치` 로 거절당하는
버튼이 생기고, 거절당하는 버튼은 다음부터 아무도 안 누른다.
회귀 `lib/admin/db-health/__tests__/live-signals.test.ts` 가 키와 등급을 대조한다.


---

### TBP 조판 기록 ([20260830140000](../supabase/migrations/20260830140000_textbook_volume_renders.sql))

`textbook_volume_renders` — **교재 한 권을 조판했다는 사실**을 남긴다. `band` 가 PK 라 권당 한 행이고,
`render-volume.mjs` 가 다시 돌 때마다 **덮어쓴다**(재실행 안전 — 열 번 찍어도 행이 안 늘고
`render_count` 만 오른다).

왜 필요했나: 브랜딩(`packages/library-pipeline/src/textbook/brand.ts` — 팔레트·서체·판권면)과
조판기는 코드로만 있었고 결과는 `--out volume-v5.html` 로컬 파일이라, `/admin/textbook` 이 읽을
레코드가 **하나도 없었다.**

| 컬럼 | 무엇 |
|---|---|
| `band` (PK) | 사다리의 한 권 = V-Level (`SERIES_SPINE`) |
| `volume_title` · `step` · `school_band` | 판권면에 실린 그대로 |
| `units` · `items` | 단원 수 · 인쇄된 문항 수 |
| `auto_passed` / `auto_total` · `failed_checks` | 자동 검수. **떨어진 항목의 이름까지** 남긴다 |
| `explained_batch` · `explained_rule` | 해설 출처별 수. 없음 = `items` − 둘의 합 |
| `type_mix_fit` | 시중 밀도 대비 적합도(0~1). 못 쟀으면 **NULL** — 0 으로 뭉개지 않는다 |
| `distinct_volumes` | 겹치지 않게 줄 수 있는 권수. 원글을 안 쓰는 권(초등 3종)은 **NULL**(20260830141000) |
| `articles_with_items` · `articles_idle` | 문항이 붙은 원글 / 안 붙은 원글(20260830230000). 조판이 세는 재고는 앞의 것이고, 뒤의 것이 0 이 아니면 **집필보다 `store-new-types --band N` 이 먼저**다 |
| `brand_fingerprint` | `brandFingerprint()` — 조판 CSS 변수 + 서체 스택의 8자리 해시 |
| `colophon` (jsonb) | 판권면 전체 |

⚠️ **색을 저장하지 않는다.** 값의 정본은 `@vocaflow/design-tokens` 하나이고, 기록은 "언제 규격의
것이냐" 만 안다. 토큰이 바뀌면 지문이 달라져 화면이 그 권을 **"옛 규격 — 재조판"** 으로 표시한다.

RLS: `SELECT` 는 `is_admin_or_curator()`. 쓰기 정책은 없다 — 조판기(service role)만 쓴다.

---

### 내가 고른 교재 ([20260821140000](../supabase/migrations/20260821140000_user_textbook_selections.sql))

```
user_textbook_selections (user_id uuid, step smallint, selected_at timestamptz)
  PK (user_id, step) · FK user_id → auth.users ON DELETE CASCADE
  CHECK step BETWEEN 1 AND 99
  RLS ON · 정책 1개: "own textbook selections" FOR ALL USING/WITH CHECK (auth.uid() = user_id)
```

**step 번호 하나만 저장한다.** 권의 제목·학령·V레벨·유형은 `SERIES_SPINE`(코드,
`packages/library-pipeline`)이 소유하므로 복사하지 않는다 — 복사하면 시리즈를 고칠 때
DB 가 낡은 이름을 계속 말한다("눈금이 둘이면 갈린다").

기존 표를 재사용하지 않은 이유(먼저 재 봤다):
- `study_plan_items` — `material_type` CHECK 가 `book|article|word_set|script` 4종이고
  `material_id` 가 **uuid** 다. 교재 권은 DB 행이 아니라 step 번호라 넣을 uuid 가 없다.
- V-Level 자동 매칭 — 실측(2026-08-21) 전 계정 `current_v_level` 이 0(미진단) 2명 · 11 1명.
  **V1~V7 에 아무도 없고** 시리즈는 V8+(성인)을 일부러 제외한다. 동작하지도 않고 "선택" 도 아니다.

되돌리기: `DROP TABLE public.user_textbook_selections;` 하나. 다른 표를 건드리지 않는다.

## DB 사이즈 현황 (v06.34 VACUUM FULL 후, 2026-06-08)

| 카테고리 | 사용 | 비고 |
|---|---:|---|
| 전체 DB | **350 MB** | (이전 606 MB → 42% 감소) |
| shared_dictionary | 183 MB | 마스터 사전 (45,292 row · 100% meaning_ko) |
| shared_words | 46 MB | 공용 단어장 |
| library_book_vocabularies | 39 MB | VACUUM FULL 후 (233→39) |
| content_chunks | 13 MB | (58→13) — orphan 정리 + TOAST |
| archaic_candidates | 9.5 MB | (21→9.5) |
| dictionary_word_categories | 7.7 MB | M:N 28k 매핑 |

---

## 검증 방법

본 문서의 사실은 다음 SQL 로 재현 가능 (Supabase MCP `execute_sql`):

```sql
-- 테이블 + row + size
SELECT c.relname, s.n_live_tup, pg_size_pretty(pg_total_relation_size(c.oid))
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
LEFT JOIN pg_stat_user_tables s ON s.relid=c.oid
WHERE c.relkind='r' AND n.nspname='public' ORDER BY c.relname;

-- 함수 카운트
SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public';

-- 마이그레이션 이력
SELECT version, name FROM supabase_migrations.schema_migrations
ORDER BY version DESC LIMIT 20;
```

## PDCP — 퍼블릭도메인 스캔 만화 (2026-08-09)

**CCP(`comic_books`/`comic_pages`)와 완전 별도 테이블.** 왜 합치지 않았나: PDCP 는 발행 전에
**저작권 근거를 사람이 입증**해야 하고 CCP 는 그럴 필요가 없다. 한 테이블에 조건부 게이트를
얹으면 판별 컬럼 하나가 틀리는 순간 게이트가 통째로 무너진다.

| 테이블 | 키 | 비고 |
|---|---|---|
| `pd_comic_issues` | `slug` unique · `(source_adapter, source_identifier)` unique | 호 헤더 + 파이프라인 상태 + 발행 게이트 |
| `pd_comic_panels` | `(issue_id, panel_order)` | 컷 단위 이미지 + 말풍선 jsonb |
| `pd_comic_kinds` | `key` PK | **유형 마스터 12행** — 어휘 도메인 축 + `learner_note`(팝업이 읽음) |
| `pd_comic_series` | `key` PK · `kind` FK | **시리즈 마스터** — 행은 `ingest-bulk.mjs` 가 규칙표에서 upsert |

### 분류 축 ([20260816200000](../supabase/migrations/20260816200000_pd_comic_taxonomy.sql))

`pd_comic_issues.kind` · `series_key` (둘 다 FK). 자유 텍스트 `series_title` 은 **원본 표기 보존용**으로 남긴다.

왜 필요했나: 원본 제목이 `Fawcett Comics: Whiz Comics 022 (b and w) (coverless)` 처럼 들어와
자유 텍스트 한 칸으로는 같은 시리즈가 표기마다 갈렸다 — **실측 1,020건에서 자유 텍스트 값 168개 vs 실제 시리즈 90개.**

분류 정본은 `scripts/comic/pd/taxonomy.mjs` 의 **순서 있는 규칙표**(휴리스틱 금지 — 우연히 맞는 것과
규칙으로 맞는 것을 구분할 수 없으면 조용히 갈라져도 모른다). `kind` FK 가 규칙표↔DB 드리프트를
**적재 시점에 실패**시킨다. 파생 카운터(`issues_total`)는 **컬럼으로 두지 않고** RPC 에서 집계한다.

실측 적재(2026-08-16): **969호 · 101시리즈 · 10유형 · 미분류 0**.

### 상태 (`pd_issues_status_chk`)

`queued → acquired → restored → segmented → ocr → [modernized] → review → published` (+ `archived`).

`modernized` 는 **선택 단계**다 — 드레인 체인에 없고 별도 트리거(`/api/pdcp/modernize`)로만 들어간다.
건너뛸 수 있고(ocr→review 직행이 기본), 산출물은 `panels/` 를 덮지 않고 `modern/` 에 따로 쓴다.

`failed` 는 CHECK 에 남아 있지만 **드레인이 쓰지 않는다** — status 를 덮으면 어느 단계에서
멈췄는지가 사라져 재시도 지점을 복원할 수 없기 때문. 실패는 `last_error` 로만 표시하고
단계는 보존한다(재시도 = `last_error` 를 NULL 로).

### 발행 게이트 (`pd_issues_publish_gate`)

```
status <> 'published' OR (pd_basis IS NOT NULL AND pd_checked_at IS NOT NULL
                          AND pd_checked_by IS NOT NULL AND source_url IS NOT NULL)
```

근거·검증자·시각·출처URL 없이는 **DB 가 발행을 거부한다**. 애플리케이션 검증이 아니라 제약이다.

### PD 근거 토큰 (`pd_issues_basis_chk`)

`term-expired` · `no-renewal` · `explicit-license` (+ 레거시 `pre-1929`).

`pre-1929` 처럼 연도를 박은 토큰은 **매년 1월 1일에 거짓**이 된다(2026-01-01 부로 1930년물도 PD).
연도 상한은 코드의 `PD_YEAR_CUTOFF` 한 곳에만 둔다.

### 어댑터 (`pd_issues_adapter_chk`)

`internet-archive` · `browser-assist` · `local-dir` · `iiif`.

### 현대화 기록

`modernize_track`(preserve=CPU 보존 / restyle=모델 재작화) · `modernize_model` · `modernize_env`.

**restyle 이면 모델·환경이 반드시 남는다**(CHECK 강제) — 없으면 어느 모델 산출물인지
나중에 알 방법이 없어 재현도 라이선스 감사도 불가능하다.

CCP 의 `comic_gen_runs` 를 PDCP 도 쓴다: `library_book_id` 를 nullable 로 완화하고
`pd_issue_id` 를 추가, 둘 중 하나는 반드시 있어야 한다(앵커 없는 고아 run 차단).

### 관측 컬럼

`last_error` · `last_run_at` · `attempts` · `acquire_pages`(테스트 모드 — NULL 이면 전권).
큐 부분 인덱스 `pd_issues_queue_idx (status, created_at) WHERE status IN (미완 5단계)`.

### 학습자 RPC (SECURITY DEFINER · 발행 게이트)

`list_pd_comic_shelf()` · `list_pd_comics(p_series_key)` · `select_pd_comic(slug)` ·
`select_pd_comic_info(slug)` · `select_pd_comic_provenance(slug)`.

**같은 호의 여러 스캔본은 보이는 지점에서만 접는다** ([20260817120000](../supabase/migrations/20260817120000_pd_comic_dedupe_scans.sql)).
실측 969건에 **32그룹·36행**이 중복이다(`atomic-war #3` 3본 · `whiz-comics #2` 원본/Millennium reprint/legal notice).
전부 `(adapter, identifier)` 가 달라 유니크 제약에 안 걸린다 — **다른 파일이지만 같은 만화**다.
지우지 않는 이유: 어느 스캔이 온전한지는 취득해 봐야 안다(coverless·흑백·페이지 수가 제각각).
그래서 파이프라인에는 전부 남기고 학습자 RPC 3개에서만 `DISTINCT ON (series_key, coalesce(issue_no::text, id::text))`
로 호당 1본(컷 많은 순 → 먼저 등록 순)을 고른다. ⚠️ `coalesce(…, id)` 가 핵심 —
NULL 은 `DISTINCT ON` 상 서로 같게 취급돼 **번호 없는 별책 75건이 한 권으로 사라진다**.
권수 집계도 같은 기준이어야 한다(카드가 "9권"인데 열면 4권이면 그 숫자는 거짓말이다).

- `list_pd_comic_shelf()` — **유형 → 시리즈** 평면 행(발행본 있는 것만). 화면이 접는다(`foldShelf`).
- `list_pd_comics(p_series_key)` — ⚠️ 20260816200000 에서 **반환 컬럼이 늘어 drop 후 재생성**했다.
  무인자 오버로드를 남기면 `list_pd_comics()` 호출이 42725 ambiguous 로 죽으므로 함께 삭제한다.
- `select_pd_comic_info(slug)` — 학습자 콘텐츠 정보 팝업(서지 + 유형 학습노트 + 출처·PD 근거 + 대사 수).
  출처·근거를 학습자에게 **내보이는 것이 요건**이다 — 숨기면 정당한 PD 콘텐츠가 해적판처럼 보인다.

RLS 는 `status='published'` 읽기만 허용하고, 컷은 **부모 호의 발행 상태**를 따른다
(`EXISTS (SELECT 1 FROM pd_comic_issues i WHERE i.id = issue_id AND i.status='published')`).
anon 세션으로 실측 검증: 미발행 호 0건 노출.

---

## CSAT 기출 분석 파이프라인 ([20260902055354](../supabase/migrations/20260902055354_csat_analysis_pipeline.sql))

원장 6표 + 검수 게이트 2종 + 커버리지 RPC 1.

| 테이블 | 무엇 | 행(2026-09-13) |
|---|---|---|
| `csat_types` | 문항 유형(정본은 `scripts/csat/classify-types.mjs`) | 44 (사정권 26) |
| `csat_exams` | 회차. `listening_end` 로 듣기 경계를 회차마다 갖는다. **`paper_form`**(홀수/짝수/단일)은 `form`(2014 수준별 A/B)과 **다른 축** — `choices` 순서·`answer` 번호가 형마다 다르므로 선지를 자리로 가리키는 화면이 대조해야 한다(마이그레이션 `20260913013946`). **`organizer`**(kice 평가원 = 본 근거 집합 · edu_office 교육청 학평 = 보조·검증 집합) · `grade`(1~3) · `exam_year`(시행연도; `year` 는 학년도 정렬 축, 학평은 `year = exam_year + 1`). 학평 id `H{시행YY}{MM}G{학년}` 을 `csat_exams_kind_shape_check` 가 강제한다. `csat_coverage()` 는 평가원만 집계하며, `csat_items_public` 은 평가원과 **발행된 분석이 있는 학평 문항**을 공개한다(`20261001110017`, 현재 DB 뷰 정의 확인) | 134 (평가원 수능 14 · 모평 16 · 학평 104, 2026-10-04 DB 실측) |
| `csat_items` | 문항. `in_scope` = 듣기 아님. `passage` 는 평가원 저작물(RLS `USING (false)` + `csat_items_public` 뷰) | 802 (전부 사정권 · 듣기 500행은 2026-09-03 지시로 제외) |
| `csat_item_analyses` | 문항 분석. 덮지 않고 `version` 을 올린다. ⚠️ 적재의 중복 판정이 2026-09-13 까지 jsonb 키 순서 때문에 늘 「다르다」로 나와 전량 적재마다 802행이 늘었다 — 행 수에 그 자국이 있다 | 3,069 published (802문항 · 최대 v5) |
| `csat_analysis_reviews` | 3인 검수. `unique(analysis_id, persona)` | 9,207 |
| `csat_type_reports` | 유형별 분석 결과 | 26 |

### 검수 3인을 스키마가 강제한다

`csat_guard_published()` (BEFORE INSERT/UPDATE OF status) — `status='published'` 는 **서로 다른
페르소나 3인의 pass** 가 있어야 통과한다. `csat_demote_on_review_change()` (AFTER on reviews) —
검수가 내려가면 published 도 `in_review` 로 자동 강등한다. 삽입 시점에만 사는 문이면 게이트가 아니다.

적용 직후 실측 5종: 검수 0 → 차단 · 같은 페르소나 2회 → 차단 · 2인 → 차단 · 3인 → published ·
한 명이 revise → in_review 강등. **"3인 검수" 가 문서상 약속이 아니라 DB 제약이다.**

### RPC

`csat_coverage()` — 회차별 `(in_scope_items, analyzed, published, scope_points, covered_points, covers_99)`.
`covers_99` 는 사정권 배점을 **전부** 덮었을 때만 true. 총점 100 = 듣기 37 + 독해 63이고 배점
단위가 2·3점이라 99점 이상은 곧 독해 실점 0이기 때문이다. 커버리지는 저장하지 않고 그때 센다.

### RLS — 지문 원문은 학습자에게 열지 않는다

`csat_items` 는 authenticated 에 `USING (false)` 다. 학습자는 뷰 `csat_items_public`(=
`passage`·`choices`·`raw_block` 를 뺀 것)만 본다. 분석·유형 리포트는 `status='published'` 만 열린다.
검수 기록은 정책이 없어 service_role 전용이다.

### `csat_trap_attempts` — 오답 감별 훈련 기록 ([20260916021500](../supabase/migrations/20260916021500_csat_trap_attempts.sql))

`/csat/drill` 이 **문제마다** 한 행을 쓴다(세트 끝이 아니라 — 중간에 그만둔 것도 기록이다).
`/csat` 지도의 「내 기록」 칩이 이것을 함정별로 접어 **같은 막대를 내 오답으로 다시 센다.**

| 칸 | 무엇 |
|---|---|
| `item_id` **text** | `csat_items.id`(`M2309#42`) 참조 |
| `choice` smallint | 몇 번 선지에 대한 판정이었나 — 같은 문항의 다른 오답이 다른 문제가 된다 |
| `answer_trap` · `picked_trap` | 실제 수법과 고른 수법. **FK 를 걸지 않는다** — 이름이 바뀌어도 과거 기록은 그때의 이름으로 남는 것이 옳다 |
| `is_correct` | `generated always as (answer_trap = picked_trap) stored` |

⚠️ **기존 `csat_item_attempts` 를 못 쓴다.** 그 표의 문항 칸(`question_id`·`text_id`·`dcp_item_id`)이
전부 `uuid` 인데 `csat_items.id` 는 TEXT 다. 덧대면 「어떤 문항 체계의 기록인가」가 행마다 달라져
읽는 쪽이 매번 분기해야 한다.

RLS: 자기 행만 `select`/`insert`. **`update`·`delete` 정책은 일부러 없다** — 지난 답을 고칠 수
있으면 기록이 아니다. 색인 둘: `(user_id, answered_at desc)` · `(user_id, answer_trap)`.

표본 문턱은 코드가 쥔다(`lib/csat/my-traps.ts`): 함정 하나에 **3회 이상**, 전체 **20회 이상**이라야
배수를 말한다. 그 아래에서는 센 것만 보여 준다 — 얇은 표본으로 「당신의 약점」을 적으면
학습자가 없는 결함을 고치러 간다.

## 영어 진단 — `csat_dx_*` ([20261001150000](../supabase/migrations/20261001150000_csat_diagnosis_mvp.sql))

기존 표는 컬럼 추가만: `csat_exams.official_grade1_ratio · official_stats_source · diagnosis_ready(NOT NULL false)` · `csat_items.official_error_rate · ebs_linked(null=미확인)`.

| 표 | 내용 | 접근 |
|---|---|---|
| `csat_dx_answer_key` | 회차 × 1~45 정답(`answers smallint[]`)·배점 — csat_items 에 없는 듣기 포함 | service role |
| `csat_dx_type_attribute` · `csat_dx_item_attribute` | 유형 기본 / 문항 역량 가중치 A1~A9(0~2), `source type_default|admin` · `reviewed_at`(검수 완료 = A1 행에 찍힘) | service role |
| `csat_dx_trap_family` · `csat_dx_option_trap` | 함정 라벨 → C1~C9 · 선지별 함정(최신 published 분석에서 시드, 원래 라벨 보존) | service role |
| `csat_dx_pool` | 진단 테스트 문항 풀 | service role |
| `csat_dx_settings` | 엔진 설정 jsonb, 버전으로 쌓고 활성 1개(부분 유니크) | service role |
| `csat_dx_profile_hist` · `csat_dx_session` · `csat_dx_response` · `csat_dx_snapshot` · `csat_dx_habit_feedback` | 프로필 이력 · 시험 기록(`client_key` 멱등) · 응답 · 진단 누적(`settings_id`·`engine_version`) · 습관 응답 | 본인 SELECT 만, 쓰기는 서버 |

RPC `csat_dx_record_session(p_session, p_responses)` — 세션+응답 한 트랜잭션, service_role 전용.
RPC `csat_dx_activate_settings(p_settings, p_note, p_by)` · `csat_dx_save_item_tagging(p_item_id, p_weights, p_traps, p_error_rate, p_ebs, p_by)` ([20261001170000](../supabase/migrations/20261001170000_csat_diagnosis_atomic_writes.sql)) — 설정 전환 · 문항 검수 저장을 한 트랜잭션으로, service_role 전용.
고유 인덱스 `csat_dx_snapshot_once_per_session` ([20261001180000](../supabase/migrations/20261001180000_csat_dx_snapshot_once_per_session.sql)) — 기록 저장으로 생긴 스냅샷은 세션당 하나.

**학습 지도(`csat_map_*`, [20261002120000](../supabase/migrations/20261002120000_csat_map.sql))** — 내 진단 「학습 지도」 저장소. 기존 테이블은 바꾸지 않았다.
| 테이블 | 내용 | 접근 |
|---|---|---|
| `csat_map_node` · `csat_map_edge` | 노드(목표 1 · 영역 6 · 라인 54 · 원리 8 · 트랙 3) · 연결선 160(goal 6 · member 54 · reason 87 · route 13). `basis`(저장된 유효 근거 유형) · `evidence_status` 는 트리거가 출처 수로 맞춘다 — 출처 0건이면 `pending`(보류). 직접 써도 덮인다 | authenticated SELECT 만 |
| `csat_map_source` · `csat_map_node_source` · `csat_map_edge_source` | 출처(확인됨 8 · 검토 필요 1) · 노드/연결선↔출처 | SELECT 만 |
| `csat_map_task` · `csat_map_line_link` · `csat_map_item_rate` | 과제 162 · 라인↔문항·신호 대응(B 듣기 번호표는 승인된 6회만) · 문항 오답률 **관측 원장**(`metric`=`wrong_rate_top15` · `retrieved_at` · `rank` · `unreported_choice_rate` — EBSi 응답자 집계, 시험별 TOP15 만이라 나머지는 미관측. [20261002130000](../supabase/migrations/20261002130000_csat_map_item_rate_ledger.sql)). `csat_items.official_error_rate` 는 불변 | SELECT 만 |
| `csat_item_response_stats` | 출처별 **전 문항** 응답 통계(PK exam_id · no · source_id). `correct_rate`(오답률 = 1 − 값) · `choice_rates`(선지 1~5) · `unreported_choice_rate` · `difficulty` · `points` · `answer` · `paper_form`(odd/even/NULL — DB 수능 2017~2022·2025 는 짝수형 키와 일치) · `verified`(false = 문항 없는 회차를 날짜로만 대응). 출처 `megastudy`(사설 응답자 집계 · 공식값 아님) — 127회 5,715행, 듣기 포함 45문항. 적재 `scripts/csat/rates/import-megastudy.mjs`(정답 키 대조 통과 회차만). [20261023020321](../supabase/migrations/20261023020321_csat_item_response_stats.sql) | SELECT 만(authenticated) |
| `csat_map_goal` · `csat_map_task_done` | 학습자 목표 점수(0–100) · 과제 완료 | 본인 SELECT 만, 쓰기는 서버 API |
| `csat_map_settings` | 지도 설정(활성 1행: 목표 기본값 · 기준 시험 수 · 근접 기준 · 최소 진단 범위) | SELECT 만 |
RPC `csat_map_seed(jsonb)`(service_role 전용 · 한 트랜잭션 · advisory lock) — 시드 `scripts/csat/map/seed.mjs`. 목표율 · 성취율은 저장하지 않고 화면을 열 때 계산한다(`lib/csat/map/target.ts`).

 — `user_textbook_selections.series` ([20260912221500](../supabase/migrations/20260912221500_user_textbook_selections_series.sql))

PK 가 `(user_id, step)` 이던 동안 **어휘 5단과 독해 5단이 같은 행**이었다 — 어휘 권을 담으면
독해를 담은 것으로 기록되고, 하나를 빼면 둘이 같이 빠졌다. 시리즈 셋이 정의됐는데(각 6~7단,
재고 찼음) 어휘·구문이 **학습자에게 도달하지 않은** 이유의 절반이 이 주소 체계다(나머지 절반은
라우트 `/library/textbooks/[step]`).

| 열 | 무엇 |
|---|---|
| `series` | 시리즈 id · `not null default 'reading'` — 이 열이 생기기 전 담긴 책은 **전부 독해였다**(실측 2행) |
| PK | `(user_id, series, step)` — 전 `(user_id, step)` |

적용 직후 실측: 기존 2행 보존(reading/3 · reading/4) · 같은 step 을 시리즈 둘로 넣으면 **두 행**
(전에는 하나) · 같은 (시리즈, 단)은 여전히 `unique_violation` 으로 막힘.

## 오답 원인 근거 · Reveal Gate — `csat_ec_*` (PR #238 반입 · 2026-10-13)

> 정본은 cc32a3632(feat/ec-pilot-gate 등 4개 브랜치 동일 blob). 공유 개발 DB 에는 2026-10-05 에 이미 같은 버전 · 같은 함수 본문으로 적용돼 있다(읽기 전용 대조). 저장소 반입은 격리 CI 검증용이고, main 병합 · 공유 DB 적용은 별도 승인이다.

| 순서 | 마이그레이션 | 하는 일 |
|---|---|---|
| ① | [20261003230000](../supabase/migrations/20261003230000_csat_error_evidence.sql) | taxonomy 버전 · 코드 · 검수 회차 · 판정 · 근거 표 9개. taxonomy 표 쓰기는 모든 런타임 역할에서 회수(authenticated SELECT 만) · 봉인 트리거 |
| ② | [20261005130000](../supabase/migrations/20261005130000_csat_ec_pilot_evidence.sql) | `csat_ec_boundary`(코드 경계) · 경계 관찰 · 봉인 식에 경계 포함(`csat_ec_taxonomy_seal`) |
| ②′ | [20261005140000](../supabase/migrations/20261005140000_csat_ec_taxonomy_v01_restore.sql) | **taxonomy v0.1 봉인 정본 복원 시드** — 코드 19 · 경계 1, 봉인값 `303e5140…934ced`. 없으면 draft 적재 → 봉인 식 재계산 단언 → draft→sealed, 있으면 전체 대조(같으면 쓰기 0 · 다르면 중단). 관리자 봉인 RPC 검증이 아니다 |
| ③ | [20261005150000](../supabase/migrations/20261005150000_csat_ec_capture_support.sql) | 수집(capture) 지원 · funnel CHECK 65 → 67 |
| ④ | [20261005170000](../supabase/migrations/20261005170000_csat_ec_reveal_gate.sql) | 게이트 RPC `csat_ec_embargoed_items/exams(text[])` · `csat_ec_reveal_state(uuid)` · `exam/item_answer_embargoed` · 수집 세션/묘비/outbox 표 · 정책 10개 수정(보류 회차 문항 읽기 · 쓰기 차단, `csat_session_attempts_own` 포함) · `csat_items_public` 재정의(보류 문항 answer null) · funnel CHECK 67 → 68 |

- 앱 계약: `lib/csat/embargo-gate.ts` 가 service role 로 게이트 RPC 를 부른다. 실패 · 부재는 보류(fail-closed).
- funnel CHECK 집합: ③ 앞 65 = ③ 기대 · ③ 결과 67 = ④ 기대 · ④ 결과 68 ⊆ 20261008160000 의 83 — 기존 이벤트 보존.
- 제외(별도 범위): 권한 회수 `20261005170100` · `20261006110000`, function_exec_policy, detector · auto_promote · spelling.
- 공유 DB DOWN(설명만 · 이 브랜치에는 없는 파일): feat/ec-smoke 브랜치의 error-evidence 롤백 스크립트 4종을 reveal-gate → capture → pilot → 기본 순서로.

## 교재 문항 3인 검수 — `csat_item_reviews` ([20260912210000](../supabase/migrations/20260912210000_csat_item_reviews.sql))

**검증이 거꾸로 걸려 있었다** (DB 실측 2026-09-12):

| 대상 | 3인 검수 | 학습자에게 가는가 |
|---|--:|---|
| `csat_item_analyses` 2,234건 | `csat_analysis_reviews` **6,702행**(정확히 ×3) | 아니오 — 분석물이다 |
| 조판된 19권 · 지면 **1,860문항** | **0행** | **예 — 손에 쥐는 책이다** |

0행이었던 이유는 담을 표가 없어서다. 그런데 ⑦ 검수 화면의 「L2 3인 페르소나」 눈금은 기출 쪽
수를 세고 있어서 그 구멍이 **초록으로 가려졌다** — 눈금이 있는데 다른 것을 세는 것은 눈금이
없는 것보다 나쁘다.

| 열 | 무엇 |
|---|---|
| `item_id` | `csat_dcp_items(id)` FK · ON DELETE CASCADE |
| `persona` | CHECK `setter` / `analyst` / `tutor` — 기출 쪽과 같은 셋 |
| `verdict` | CHECK `pass` / `revise` / `fail` |
| `findings` | jsonb `[]` — **빈 배열 = 봤는데 깨끗하다. 행이 없음 = 아직 안 봤다** |
| `checked` | jsonb `[]` — 무엇을 봤는가. 없으면 pass 가 무엇에 대한 pass 인지 알 수 없다 |
| `reviewed_digest` | **그 판정이 읽은 문항의 판** — sha256(canonical JSON of {payload, answer_key}). CHECK 64자 hex. **NULL 은 「같다」가 아니라 「모른다」**(2026-09-14 이전 516행) |
| `unique (item_id, persona)` | **이 제약이 표의 존재 이유다** — 같은 눈이 세 번 봐도 3인이 안 된다 |

인덱스 3: `(item_id)` · `(verdict, item_id)`(조판기 질의 모양 그대로 — 실측 0.1ms) ·
`(item_id, reviewed_digest)`([20260914120000](../supabase/migrations/20260914120000_csat_item_reviews_digest.sql)).
RLS 켜고 **정책 없음** — 기출 검수표와 같다(서버만 읽고 쓴다).

### 왜 판(digest)을 적는가 — 고쳐도 안 풀리던 판정 (2026-09-14)

세 회차의 3인 검수 통과율이 5/60 · 0/55 · 4/57 로 제자리였다. 재고 품질 탓인 줄 알았는데
아니었다. 차단 사유 1위가 「해설」(17.0% · 117문항)이었고 그 해설은 같은 날 고쳐져
**38,522문항이 다시 쓰였다.** 그런데 그때 내려진 `fail` 은 그대로 남았고, 드레인은 그 판정으로
문항을 ②「고칠 몫」에 넣어 **다시 뽑지 않았다.**

실측 — 후보에서 빠진 163문항 중 **123(75%)이 판정 시점과 해설이 다르다**
(`scripts/textbook/review-staleness.mjs`). 즉 품질이 오르는 동안 후보 풀이 단조롭게 줄었고,
통과율이 **구조적으로 회복될 수 없었다.**

규칙은 하나다 — **지금 판과 같은 판정만 센다.** 다르거나 모르면 pass 도 fail 도 아니고 그 문항은
검수 큐로 돌아간다. 계산의 정본은 `packages/library-pipeline/src/textbook/review-digest.ts` 하나이고,
지금 상태는 `scripts/textbook/review-freshness.mjs` 가 잰다(읽기만 · 재실행 안전).

⚠️ **판정을 지우지 않는다.** 사람(페르소나)이 읽고 내린 기록이라, 무효가 되는 것이 아니라
**다른 판에 대한 기록**이 될 뿐이다. 지우면 「왜 그때 막혔나」를 다시 물을 수 없다.

⚠️ **해설이 판에 들어간다.** 검수자 셋 중 `tutor` 는 「해설이 왜 나머지가 아닌지를 짚나」를
판정 근거로 쓴다 — 해설이 바뀌면 그 사람이 본 것이 바뀐 것이다. 그래서 해설 재생성은 검수를
되돌린다. 비용이지만 **숨은 비용이 아니라 보이는 비용**이라 옳다.

⚠️ jsonb 는 키 순서를 바꿔 저장하므로 **키를 정렬해** 해시한다. 그냥 `JSON.stringify` 로 비교했다가
「내용이 같으면 안 쓴다」가 한 번도 안 지켜져 802행이 불어난 전례가 이 저장소에 있다.

### 왜 jsonb 가 아니라 표인가

이 저장소는 jsonb 에 키를 더해 마이그레이션을 피하는 관행이 있다(`answer_key.explanation_ko`).
검수는 그렇게 두지 않았다 — 두 가지를 DB 가 해 줘야 한다: ① `unique (item_id, persona)` 가
「서로 다른 3인」을 강제한다(jsonb 배열로는 코드만이 막고, 코드는 실수한다) ② `csat_dcp_items`
가 65만 행이고 PostgREST 집계가 꺼져 있어(`PGRST123`) jsonb 스캔 경로는 조판마다 돈다.

### 적용 직후 실측

제약 시험 2종(직접 INSERT): 같은 페르소나 2회 → `unique_violation` 차단 · 정의 밖 페르소나 →
`check_violation` 차단. 첫 드레인 배치(V5 reading 8문항 · 24행): **3문항만 3인 통과**,
5문항이 막혔다 — 지문에 원문 라벨(`Explanation:`)이 인쇄된 것 · 소제목이 본문에 붙은 것 ·
`U.S.` 의 마침표로 문장이 쪼개진 것. **전부 기계 게이트가 통과시킨 문항이다.**

발행 게이트(`packages/library-pipeline/src/textbook/publish-gate.ts`)가 이 표를 차단 조건으로
읽는다 — 표 조회가 실패하면 **0 이 아니라 「못 잼」**이다(0 으로 뭉개면 전 권이 거짓 차단된다).

## 🔴 user_profiles 권한 상승 차단 ([20260814150000](../supabase/migrations/20260814150000_user_profiles_privilege_escalation_guard.sql))

**실측한 결함** (2026-08-14, anon key 만으로 재현). RLS 정책 `"own data"` 가
`FOR ALL / USING (auth.uid() = user_id)` 라서 컬럼 구분이 없었다. 로그인한 일반 사용자가
브라우저에서 한 줄로 스스로 관리자가 됐다:

```js
await supabase.from('user_profiles').update({ role: 'admin' }).eq('user_id', <본인>)
// error NONE → role: 'user' → 'admin'
```

승격 직후 `profiles_admin_read` → `is_admin()` 이 통과해 **전 사용자 프로필이 열렸고**,
`is_admin()`/role 검사에 걸린 **RLS 정책 24개**(`library_books` · `comic_*` ·
`book_curation_jobs` · `library_seed_catalog` 등)의 쓰기 권한과 `/admin/*` 전 화면이 열렸다.
같은 경로로 `status='suspended' → 'active'` 자가 해제도 됐다.

**방어 2겹**

| 층 | 수단 | 성격 |
|---|---|---|
| 1차 | 컬럼 단위 `GRANT` — `REVOKE INSERT,UPDATE,DELETE FROM anon, authenticated` 후 설정 컬럼 17개만 `GRANT UPDATE` | Postgres 엔진이 RLS 앞단에서 차단. 정책이 바뀌어도 뚫리지 않는다 |
| 2차 | `guard_user_profiles_privileged_columns()` BEFORE UPDATE 트리거 | `GRANT` 가 되돌려져도 남는 안전망. `role`·`status`·`user_id` 변경 시 `42501` |

- **트리거는 반드시 SECURITY INVOKER**(기본). `DEFINER` 로 만들면 `current_user` 가 함수
  소유자(postgres)로 바뀌어 판정이 **항상 통과**한다 — 방어가 조용히 무력해진다.
- 통과 조건은 `current_user NOT IN ('anon','authenticated')` — service_role · 마이그레이션 ·
  SECURITY DEFINER RPC 는 그대로 동작한다.
- `DELETE` 는 주지 않는다. 프로필만 지우면 `auth.users` 는 남아 계정이 반쪽이 되고,
  미들웨어의 프로필 조회가 null 이 되어 **정지 판정까지 무력화**된다.

**적용 전 안전성 실측** — 앱/스크립트에 `user_profiles` 직접 INSERT/UPDATE/UPSERT **0건**,
쓰는 함수 6개(`handle_new_user` · `apply_diagnostic_result` · `update_user_v_level` ·
`auto_promote_track_level_for_user` · `analyze_and_apply_track_diagnostic_result` ·
`analyze_and_apply_comprehensive_diagnostic_result`)는 **전부 SECURITY DEFINER + owner=postgres**
라 컬럼 ACL 을 우회한다. 진단·레벨 승급 파이프라인 영향 없음.

**회귀 락** — `apps/web/src/lib/auth/__tests__/privilege-escalation.integration.test.ts`
(실 DB 에 anon key 로 붙어 공격 6종 + 정상 self-service 2종). 이 테스트가 실패하면
"테스트를 고치지" 말고 **권한을 원복**할 것.

---

## 클라이언트 쓰기 표면 스윕 ([20260815020000](../supabase/migrations/20260815020000_close_client_writable_gaps.sql))

위 `user_profiles` 결함이 **한 건짜리 사고가 아닐 수 있다**고 보고 public 스키마 전수를 훑었다.

**스윕 쿼리** (같은 계열 결함을 다시 찾을 때 그대로 재사용할 것):

```sql
-- ① RLS 자체가 꺼진 테이블 (결과 0건이어야 한다)
select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' and not c.relrowsecurity;

-- ② 클라이언트 역할에 쓰기를 허용하면서 조건이 느슨한 정책
select tablename, policyname, cmd, roles::text, qual, with_check
from pg_policies
where schemaname='public'
  and cmd in ('ALL','INSERT','UPDATE','DELETE')
  and (roles::text[] && array['public','anon','authenticated'])
  and (qual = 'true' or qual is null or with_check = 'true');
```

**실측 결과 (2026-08-15)**

| 대상 | 판정 |
|---|---|
| RLS 미적용 테이블 | **0건** — 87 테이블 전부 활성 |
| `shared_dictionary` `FOR ALL qual=true` | ✅ 정상 — `{service_role}` 로 한정. `authenticated` 는 SELECT 정책뿐이라 GRANT 가 열려 있어도 RLS 가 쓰기를 막는다 |
| `sw_players` · `sw_comments` · `st17_timetables` | 🔴 **`FOR ALL TO anon USING(true)`** — 아래 참조 |
| `class_members.cm_self_join` | 🔴 초대코드 우회 — 아래 참조 |

### 🔴 고아 테이블 3종이 전 인터넷에 열려 있었다

`sw_players` · `sw_comments` · `st17_timetables` 는 **이 제품 코드가 전혀 참조하지 않는다**
(생성물 `packages/types/src/database.ts` 외 참조 0건 — 같은 인스턴스를 쓰던 다른 실험의 잔여물).
정책이 `FOR ALL TO anon USING(true) WITH CHECK(true)` 였고, anon key 는 브라우저 번들에 그대로
들어 있으므로 사실상 공개였다. 실측으로 **`sw_players.pass_hash` 를 anon key 만으로 읽어냈다**(해시 16자 확인).

→ 정책 제거 + `REVOKE ALL FROM anon, authenticated`. **테이블은 DROP 하지 않았다** —
데이터 삭제는 소유자 확인이 필요한 별도 결정이다. service_role 접근은 유지.

### 🔴 class_members — 초대코드를 우회한 직접 가입

`cm_self_join` 이 `WITH CHECK (user_id = auth.uid())` 로만 막아, 클래스 존재 여부도 초대코드도
보지 않고 **role 을 직접 적어 넣을 수 있었다**. class_id(UUID)만 알면 남의 클래스에 스스로
들어가고(`classes_member_read` → `is_class_member()` 로 클래스가 열린다) `role='teacher'` 로 기록됐다.

- 다행히 `is_class_teacher()` 는 `classes.teacher_id` 를 보므로 **교사 권한 자체는 넘어가지 않았다**.
- 앱의 유일한 가입 경로는 `join_class_by_code(p_code)`(SECURITY DEFINER → RLS 우회, invite_code
  검증 + `role='student'` 고정)이라 이 정책은 **쓰이지 않는 우회로**였다. 그래서 그냥 제거했다.
- 현재 `classes`·`class_members` 0행 (B2B 기능 미출시) — 잠재 결함이었다.

#### `vocabularies.origin` 에 `'assignment'` 추가 (20260826123000)

`CHECK (origin = ANY (ARRAY['ai','shared_set','imported','manual','library','assignment']))`.

**값마다 삭제 의미가 다르다** — `unenroll_library_book` 은 도서 해지 시 그 학습자의
`origin='shared_set'` 낱말을 지운다. 교사 과제 낱말에 그 값을 쓰면 **무관한 도서를
해지했을 뿐인데 선생님이 보낸 단어가 함께 사라진다.** `'manual'` 은 "학습자가 직접 넣었다"
는 뜻이라 사실과 다르고 `'imported'` 는 파일 가져오기의 자리다. 그래서 자기 값을 준다.

⚠️ **`vocabularies.lemma` 는 `shared_dictionary(word)` 를 참조한다**(`vocabularies_lemma_fkey`,
`ON DELETE SET NULL`). 사전에 없는 표제어를 적으면 **그 한 행 때문에 일괄 upsert 전체가
거부된다.** 과제 담기는 먼저 사전에 물어보고 있는 것만 채운다(없으면 NULL).

**회귀 락** — `apps/web/src/lib/teacher/__tests__/assignment-vocab.test.ts` (8건).

#### `peek_class_by_code(p_code text)` — 초대 링크가 가입 **전에** 학급을 보여준다 (20260826120000)

`RETURNS TABLE(class_name text, member_count integer)` · `STABLE SECURITY DEFINER` ·
`GRANT EXECUTE TO anon, authenticated`.

교사가 공유하는 것이 코드에서 **링크(`/join/[code]`)** 로 바뀌면서 필요해졌다. 그 화면은
익명 방문자에게 열리는데 `classes` 의 RLS 는 비멤버에게 닫혀 있다(`join_class_by_code` 가
SECURITY DEFINER 인 것과 같은 이유).

- **왜 가입 전인가**: 코드가 틀렸을 때 가입을 마친 뒤 알려 주면 그 사람은 계정만 만들고 떠난다.
- **무엇을 감추나**: 교사의 신원(id·이메일·이름)은 돌려주지 않는다. 이름과 인원뿐이다.
- **노출 범위**: 코드를 아는 사람은 이미 `join_class_by_code` 로 그 학급에 들어갈 수 있다.
  이름을 보는 것은 그보다 **좁은** 권한이다. 코드는 32자 알파벳 6자리(약 10.7억)라
  열거해도 얻는 것이 학급 이름 하나다.

**회귀 락** — `apps/web/src/lib/teacher/__tests__/invite-rpc.integration.test.ts` (4건):
익명 실행 권한 · 없는 코드에 0행 · 반환 컬럼이 `class_name`/`member_count` 뿐 ·
비로그인 `join_class_by_code` 가 NULL(공개 GET 만으로 가입되지 않는다).
**GRANT 는 마이그레이션 한 줄이라 다음 함수 교체 때 조용히 빠질 수 있고, 빠지면
유효한 초대까지 전부 "확인할 수 없어요" 로 보인다** — 정상 실패 화면과 구별되지 않는다.

**회귀 락** — `apps/web/src/lib/auth/__tests__/rls-surface.integration.test.ts` (14건).
고아 테이블 anon/authenticated 읽기·쓰기 차단 + `pass_hash` 컬럼 지정 조회 차단 +
직접 가입/역할 자칭 차단 + **정상 초대코드 경로가 살아 있는지**(과잉 차단 방지)까지 단언한다.

---

## ⚠️ 미해결 — SECURITY DEFINER RPC 가 anon 에 열려 있다 (2026-08-15 조사, 수정 보류)

Supabase security advisor + 직접 조사로 확인했다. **이번 패스에서 고치지 않았다** — 아래 "왜
보류했나" 참조. 별도 작업으로 다뤄야 한다.

### 실측

| 항목 | 수 |
|---|---|
| `public` SECURITY DEFINER 함수 | 119 |
| 그중 `anon` 에 EXECUTE 부여 | **98** |
| 그중 `authenticated` 에 EXECUTE 부여 | 111 |
| 함수 본문에 `auth.uid()`·`is_admin()` 류 가드가 **없는** anon 호출 가능 함수 | **58** |

DEFINER 함수는 소유자(postgres) 권한으로 실행되어 **RLS 를 우회**한다. 즉 가드가 없으면
로그인 없이 `/rest/v1/rpc/<이름>` 으로 호출된다. 실증(2026-08-15, anon key 만으로):

```
await anon.rpc('get_lcp_config')   // → 에러 없이 호출됨 (내부 파이프라인 설정 함수)
```

`admin_*` 19종은 전부 본문에 role 가드가 있어 **직접적인 관리자 행위 탈취는 확인되지 않았다**.
위험군은 가드 없는 유지보수·학습 파이프라인 함수다 — `update_user_v_level` ·
`apply_diagnostic_result` · `purge_ghost_vocab` · `decode_entities_in_stored_sentences` ·
`fix_chapter_html_entities` · `republish_article_word_set` 등. 다수가 `p_user_id` 를 인자로 받아
**남의 계정 데이터를 대상으로 호출될 수 있다**.

> **글 단어장 발행 두 함수의 어휘 가드**(2026-09-24 · `20260923232916_article_word_set_require_vocab`):
> `publish_article_word_set` · `republish_article_word_set` 는 그 글의 `library_article_vocabularies` 행이
> 0 이면 `check_violation` 으로 멈춘다(publish 는 기존 세트 확인 뒤 · republish 는 DELETE 앞). 실제 1차 방어선은
> 그 앞의 `content_gate_publishable` — critical 「추출 비어있음(0단어)」 — 이고 이 가드는 이중 장치다.
> 즉 **어휘 행이 없는 글은 발행되지 않는다**(메시지는 「콘텐츠 품질 게이트 FAIL」). 근거·보관 범위 계획:
> [lav-retention-2026-09-24](./reports/lav-retention-2026-09-24.md).
>
> **삭제된 RPC**(2026-09-24 · `20260924070635_drop_dead_dict_mining_rpcs` · 사용자 결정): `select_article_coverage(uuid)` ·
> `select_extraction_residual()` — 호출자 0(코드·함수·`pg_stat_statements`), 읽던 표가 발행·가공 글 몫만 남아 옛 목적을 못 한다.
> 사전 미등재 낱말 채굴은 `scripts/dict/drain-article-lemmas.mjs` 가 본문에서 직접 한다. 원문: `docs/AI_CONTEXT/rollback/drop_dead_dict_mining_rpcs-rollback.sql`.

### 왜 보류했나 (그냥 REVOKE 하면 안 되는 이유)

"앱이 호출하지 않는 함수만 회수" 로 접근했다가 **틀렸다는 것을 확인했다.**
`.rpc('리터럴')` grep 은 **동적 호출을 놓친다**:

```ts
// components/diagnostic/DiagnosticClient.tsx:321
const rpcName = selectedTest.test_type === 'track'
  ? 'analyze_and_apply_track_diagnostic_result' : ...
await supabase.rpc(rpcName, { p_result_id: ... })   // ← 리터럴 grep 에 안 잡힌다
```

같은 패턴이 `api/lcp/process`(`compute_book_*` 4종) · `admin/articles/*`(`admin_*_article`) ·
`scripts/lcp/*` 에도 있다. 리터럴 grep 기준 "미사용" 41종을 회수했다면 **진단 흐름과 LCP
파이프라인이 조용히 깨졌을 것**이다. 후보 21종을 레포 전체(코드·스크립트·문서) 참조로 다시
검사한 결과 **전부 어딘가에서 참조** — 안전하게 죽었다고 말할 수 있는 부분집합이 없다.

### 다음 패스에서 할 일

1. 함수별로 **정당한 호출자**를 확정한다 (브라우저 학습자 / 브라우저 관리자 / API route(service_role) / 내부 SQL·트리거·cron). 동적 호출 지점을 먼저 리터럴로 펴 두면 자동 분석이 가능해진다.
2. 내부 전용 = `REVOKE EXECUTE FROM anon, authenticated` (service_role·소유자는 유지).
3. 학습자 호출용인데 `p_user_id`/`p_result_id` 를 받는 함수는 본문에 **소유권 검사**를 넣는다 (`auth.uid()` 와 대조).
4. ⚠️ **회수하면 안 되는 것**: `is_admin` · `is_admin_or_curator` · `is_class_member` · `is_class_teacher` 는 RLS 정책 본문에서 호출된다. `authenticated` 의 EXECUTE 를 뺏으면 정책 평가가 에러 나 앱 전체가 멈춘다. 트리거 반환 함수는 PostgREST 가 노출하지 않으므로 대상 외.

### 함께 확인된 Auth 설정

- `auth_leaked_password_protection` **비활성** — Supabase Auth 가 HaveIBeenPwned 로 유출 비밀번호를
  차단하는 기능. 대시보드(Authentication → Policies)에서 켜면 되고 코드 변경은 필요 없다.
- 조사 명령: `mcp__supabase__get_advisors({ type: 'security' })` (2026-08-15 기준 ERROR 1 · WARN 458 · INFO 6).
  ERROR 1건은 `word_mislevel_signal` 뷰가 SECURITY DEFINER 로 정의된 것.

## R5 공급 결속 — I2 주석 hash · 납품↔G2 ([20261018120000](../supabase/migrations/20261018120000_workspace_supply_c_annotation_binding.sql) · [20261018120100](../supabase/migrations/20261018120100_r5_delivery_g2_binding.sql) · 2026-10-18 사용자 승인)
- **전제**: DB-1 `20261017200000`(Factory I1 공급 기반). 파일이 스스로 확인하고 없으면 멈춘다.
- **I2**: `content_qualification.annotation_ref` · `annotation_hash` + CHECK `content_qualification_annotation_bound` · 배포 등록부 `supply_current_annotation`(RLS · anon/authenticated/service_role 권한 없음 · 배포 소유자만) · 정의자 함수 `supply_annotation_matches(uuid)` · 공급 시 현재 주석 = 자격 주석 검사. 등록부가 비어 있으면 csat_item 신규 공급은 모두 거절된다.
- **납품↔G2**: 표 `workspace_delivery_attempt`(추가 전용 · 본인 RLS `wda_owner_read` · 학습자 쓰기 권한 없음) · 부분 고유 인덱스 `workspace_delivery_attempt_first_exposure (user_id, exposure_key) where first_exposure` · RPC `workspace_delivery_attempt_record(uuid, bigint, uuid)`(정의자 · search_path 고정 · anon 불가) · 내부 `r5_exposure_key(text, text)`. 기존 `learning_task_attempts` 변경 · 백필 없음.
- 상세 · 검증 SQL · 복구: [R5_DB_APPROVAL_PACKAGE](./csat-learner/v62/R5_DB_APPROVAL_PACKAGE.md) §3–§5.

## 라인아트 장면 스펙 — `book_lineart_specs` ([20261121160000](../supabase/migrations/20261121160000_book_lineart_specs.sql) · 작업 L · 2026-11-21 개발 DB 적용)
- 열: `id` uuid PK · `book_id` → `library_books(id)` on delete cascade · `chapter_idx` int ≥1 · `version` int ≥1 · `status` draft|published|archived · `spec` jsonb(CHECK: object · `version`='1' · `lines` 배열) · `created_at`. UNIQUE `(book_id, chapter_idx, version)` · 부분 고유 인덱스 `book_lineart_specs_one_published`(장마다 발행본 하나).
- RLS: `book_lineart_specs_read_published` — anon · authenticated 는 `status='published'` 행만 SELECT. 쓰기 정책 없음(service_role 만 · 시드는 MCP).
- 2026-11-27: 라인아트 애니메이션은 영구 폐기했고 앱의 조회·스펙 API·검증 패키지를 제거했다. 이 테이블은 기존 스키마 이력으로 남으며 이번 코드 전환에서 DB 데이터·구조는 변경하지 않았다. 현재 정적 삽화는 이 테이블을 읽지 않는다.
- 이전 spec의 `lines[].sentence`는 `library_chapters_master.sentence_offsets` 순번, `content_hash`는 원문 sha256이었다. 과거 시드와 검증 코드는 Git 이력에서만 참조하며 현재 제작 계약으로 사용하지 않는다.
- 되돌리기: `_rollback_20261121160000_book_lineart_specs.sql`(drop table).


## 학습자 구간·읽히는 칸 (2026-12-05 · 지시함 segment-design · 사용자 승인 적용)

| 마이그레이션 | 더한 것 |
|---|---|
| [20261205130000](../supabase/migrations/20261205130000_s2_readable_level.sql) | `library_books`·`library_articles` 의 `readable_from_v`(95% 첫 칸)·`comfortable_from_v`(98%) · 글 `lexical_coverage` · 함수 `readable_from_cov` · `article_coverage_from_words` · `compute_article_coverage(_batch)` · 트리거 `trg_*_readable_from_v` |
| [20261205130001](../supabase/migrations/20261205130001_s6_d1_learner_band_fields.sql) | `user_profiles.audience_band`·`school_grade`·`birth_year`·`purposes` + 일관성 CHECK |
| [20261205130002](../supabase/migrations/20261205130002_s6_d2_v_level_diagnosed.sql) | `user_profiles.v_level_diagnosed_at` · `user_v_level_is_diagnosed(uuid)` · 승급·추출 함수 6개가 V0 진단자를 진단됨으로 읽음(원본 `_s6_fn_backup`) |
| [20261205130003](../supabase/migrations/20261205130003_s6_d3_curriculum_rungs_level_events.sql) | `curriculum_rungs`(V0~V8 초안) · `level_events` |
| [20261205130004](../supabase/migrations/20261205130004_s6_d4_guardian_consents.sql) | `guardian_links` · `user_consents`(철회만 허용) |
| [20261205190000](../supabase/migrations/20261205190000_vocaflow_levels_capability_columns.sql) | `vocaflow_levels.capability_name_ko`·`kr_reality_line`·`kr_advanced_line`·`kr_exam_line`·`kr_public_line`(어드민 전용)·`dict_cumulative_count` |
| [20261205220000](../supabase/migrations/20261205220000_segment_supply_age_band_audit.sql) | 단어장 `set_v_level`(P75)·`set_v_min/max`·`age_band` · 도서·글·만화 `age_band` · 만화 읽히는 칸 컬럼 · `shared_dictionary.kid_safe` · `dictionary_exam_frequency` · `curriculum_supply()` · `audit_logs`+`log_audit()` |

적용됨(검수 세션 `execute_sql` · `schema_migrations` 미등록): 위 `20261205220000` · `20261205210000`(curriculum_rungs.can_do_by_area · readiness 키) · `20261205230000`(단어장 `set_learn_v` 배울 칸 P50·`set_v_hist` 칸별 수 — 학습자·추천·공급 지도는 이것을 쓴다). 승인 대기(파일만): `20261205233000`(funnel_events 이벤트 3종). 칸 정의는 코드 `apps/web/src/lib/library/readable-level.ts` 한 곳. 측정 근거 [V_LEVEL_KR_BASELINES](./V_LEVEL_KR_BASELINES.md).

## Kids 20일 과정 영수증 (2026-12-07 · 개발 DB 승인 적용)

- [SQL 정본](../supabase/migrations/20261207200000_kids_curriculum.sql) · 승인 SHA-256 `02bcfed243c469c56e81b181e9478d9cdb33be5a1ae040e74d1fee03221ed042` · MCP `apply_migration` 적용. `shared_dictionary.kid_safe`의 검토된 V0 31개 미판정 값만 true로 채웠다. 기존 true/false를 보존한다.
- `kids_curriculum_progress`: 자녀·보호자 복합 FK, 0~19 코스 순서, 실제 활동 커서 1~5, 완료 시각. 자녀·한국 날짜의 완료 고유 인덱스로 하루 한 코스만 완료한다. 계산된 낱말 단계·기억 상태는 없다.
- `kids_curriculum_quiz_receipts`: 유닛·개정·시도 번호, 다섯 원응답과 서버 평가 점수, 도움 여부, 제출 시각, 순서대로 검증한 지원 응답과 완료 시각. 첫 시도는 불변이고 재시도는 항상 assisted다. 통과 여부는 점수 4/5에서 계산하며 FSRS·숙달에 쓰지 않는다.
- 두 표 모두 RLS 본인 조회만 허용한다. authenticated/anon 직접 쓰기와 RPC 실행은 불가하다. `kids_curriculum_write`는 service_role 전용이며 정상 쿠키 인증·자녀 소유권·안전 콘텐츠·정답 검증을 통과한 서버 액션만 호출한다. 자녀 행 잠금으로 진행·시도·지원 순서를 직렬화한다.
- 적용 시 기존 `kids_course_progress` 19행을 새 원장에 한 번 보존 복사했다. 원본 19행과 프로필 26행은 적용 전후 동일했다. 날짜 경과는 진행을 증가시키지 않는다. 실패한 퀴즈 뒤에는 지원 응답 다섯 개를 마쳐야 재시도할 수 있다. 실제 청취 여부를 서버에서 입증하는 계약은 아니다.
- `KIDS_CURRICULUM_ENABLED=1`인 환경에서만 새 원장을 쓴다. 기본 OFF는 기존 첫 코스 경로다. ON에서 오류가 나면 준비 상태로 닫고 옛 원장으로 자동 우회하지 않는다. 복구는 기능 비활성화이며 신규·기존 기록을 삭제하지 않는다.

## Kids B5 보상·보호자 원기록 (2026-12-07 · 개발 DB 승인 적용)

- [SQL 정본](../supabase/migrations/20261207210000_kids_rewards_guardian.sql) · 승인 SHA-256 `eec59bff8b253ffb213868c98321532baa1dfe482d1a3a02934517d1c1dcb852` · MCP `apply_migration` 적용. 기존 데이터 수정·삭제 없이 표 6개와 저장 함수만 추가했다. 적용 전후 프로필 32행·과정 진행 24행·기존 진행 19행·퀴즈 0행이 같았다(후속 테스트 기록은 별도).
- `kids_course_starts`: 정본 코스·개정의 실제 시작 시각. 첫 활동을 마치기 전 시간 한도에 도달해도 같은 코스를 이어간다. 코스 완료·진행 커서와 구분한다.
- `kids_guardian_settings`: 보호자가 고른 15·30·45분(기본 30분), 구매한 방 물건의 배치 선택. `kids_room_purchases`: 고정 물건 ID·실제 구매 가격·구매 시각. 자녀 잠금 안에서 잔액을 확인해 중복 구매·초과 지출을 막는다.
- `kids_book_reads`: 실제 책 식별자·읽기 UUID·코스/개정·순서대로 확인한 페이지·완독 시각. 여러 코스가 같은 책을 써도 한국 날짜·책별 보상은 한 번이다. 노출 기록이며 숙달 근거가 아니다.
- `kids_usage_sessions`·`kids_usage_receipts`: 세션 UUID·연속 순번·클라이언트 전경 상태·서버 수신 시각·서버가 제한한 구간. 한 구간 최대 30초, 45초 넘는 간격은 미산입, 동시 탭의 겹침은 자녀 잠금 안에서 제외한다. 집중·실제 학습 시간의 증명이 아닌 이용 시간 추정치다.
- 별 잔액·기억 상태·숙달·일별 합계는 저장하지 않는다. 코스 완료 3개, 유닛 첫 통과 5개, 책별 하루 완독 1개에서 실제 구매를 빼서 계산한다. 오늘·지난주 월~일 리포트도 원기록에서 계산하며 독립 첫 정답과 노출을 구분한다.
- 표 6개 모두 RLS 소유자 SELECT만 허용한다. `kids_rewards_write`는 service_role 전용이며 자녀 행 잠금으로 직렬화한다. 서버 액션은 정상 쿠키 인증·자녀 소유권·정본/영수증을 확인한다. `/api/kids/usage` POST는 같은 Origin·닫힌 JSON·4KB 제한과 동일 인증을 사용한다.
- `KIDS_REWARDS_ENABLED=1`에서만 활성화하며 기본 OFF다. 복구는 이 플래그를 끄고 모든 기록을 보존한다. 진행 중인 코스·책은 한도 후 마칠 수 있고 새로운 코스·책 진입은 서버에서 한도를 확인한다.

## everyEn Play 발행 꾸러미·확장 원기록 (2026-12-08 · 개발 DB 승인 적용)

- 승인 SQL: `20261208090000_play_expansion.sql` SHA-256 `b9bc46e2bfd952d13e8dd42131c7ec25749799ec541f9d30daf67f3aad0f926d`, `20261208100000_play_word_reviews.sql` SHA-256 `d77bda7a8330f03db86d0ab60e3c67da9aed88a165695bb9b6d164c43cc5ba9c`, `20261208110000_play_island_one_seed.sql` SHA-256 `551b12f50f61a341c61134cac0499fdab3c7c1fc416e2405f085f5642ed60030`를 MCP `apply_migration`으로 적용했다. 실제 개발 원장 version은 각각 `20261208003405`·`20261208003419`·`20261208003433`이다.
- `play_content_bundles`: 섬·V-Level·콘텐츠 위치·유닛·코스·퀴즈의 개정별 JSON과 내용 해시·AI 검수 원기록. 발행 뒤 변경·삭제는 트리거로 거절한다. 원본 정답을 포함하므로 RLS를 켜고 anon/authenticated의 표 조회를 회수한다. 쿠키 인증을 거친 서버만 읽어 공개 문항에서 정답을 제거한다. `play_bundle_releases`는 현재 `default` 발행 주소다.
- `play_factory_drafts`: 명세·조립 결과·해시·검수·미리보기·상태·CAS 개정. `play_factory_save/review/preview/publish`는 service_role만 실행하며 내부에서 활성 admin/curator를 재검사한다. 웹 공정은 제작자와 판정자를 분리하고 `/admin/curriculum/age-band`·`/admin/quality`의 현재 명세 판정과 연결한 플랫폼 원천 ID의 최신 관문을 확인한다. 자체 미디어는 외부 원천 연결 없이 조립할 수 있다.
- 기존 `kids_curriculum_progress`에 `activity_count` 5~7을 추가했다. 고정 20코스 제약을 발행 주소 기반 계약으로 넓혔다. `play_curriculum_write`·`play_rewards_write`·`play_resolve_course`가 시작한 개정·실제 활동 수·하루 한 코스·책 페이지를 검증한다. 쉰 날짜만으로 진행을 증가시키지 않는다. 이전 함수·기록은 보존한다.
- `play_activity_receipts`는 활동별 첫 원응답·도움 여부의 중복 방지 원장이다. `play_assessment_receipts`는 배치/승급의 다섯 원응답과 서버 판정·시도 식별자를 보존한다. `play_book_favorites`·`play_praise`·`play_level_assignments`는 즐겨찾기·그림 칭찬·콘텐츠 시작 위치 조정의 원기록이다. `play_expansion_write`는 service_role 전용이며 소유권·공개된 정본·중복 시도를 검증한다. 소유자 RLS 외 직접 쓰기는 없다.
- 최초 발행은 `sound-island-launch/1`, 30유닛·150코스·30퀴즈, 내용 SHA-256 `40c47676c49b5e4c4b9543b0c489f22e92ca469176fea529d9f4695c3fcbaaae`다. V0 낱말 41개의 NULL 판정만 채워 기존 적합 33개와 합계 74개가 됐다. 첫 네 유닛·20코스의 주소·본문은 같다.
- `play-expansion-20261208` 전후 체크포인트를 적용 직전·직후 기록했다. 프로필 84행·기존 코스 진행 19행·과정 진행 68행·퀴즈 0행의 기존 열 내용 지문이 같았다. 새 `activity_count`는 기존 행에 모두 5다. 이후 합성 수용 계정 기록은 별도로 추가·보존한다. 신규 표 8개 모두 RLS를 켰고 익명 노출은 없으며, 의도적으로 정책 없는 서버 전용 정답 표는 `no_policy` 진단 수에 포함된다.
- 활성화는 `PLAY_BUNDLES_ENABLED=1`이며 기본 OFF다. 켠 환경의 DB 실패를 코드 카탈로그로 우회하지 않는다. 관리자 조립은 학습자 전환 플래그와 무관하게 실제 활성 꾸러미를 이어 붙인다. 복구는 새 진입 비활성화·검증한 코드/개정 복귀이며 발행과 학습 기록을 삭제하지 않는다. 낱말 단계·기억 상태·숙달 합계·별 잔액은 저장하지 않는다.

## everyEn Play 워크시트 원자 발행 (2026-12-08 · 개발 DB 승인 적용)

- `20261208190000_play_worksheet_publication.sql` SHA-256 `e25a39568afa259d924bcb7e1690608ba8533fc596afa05c1808ef0368046101`을 정확한 대화 승인 후 MCP `apply_migration`으로 적용했다. 실제 원장 version `20261208090037`, name `play_worksheet_publication`이다.
- `set_play_worksheet_publication(jsonb,text,integer,integer,text,text,text,timestamptz,jsonb)`은 SECURITY INVOKER·고정 search_path·service_role 전용이다. 기존 표 권한은 확대하지 않는다. 서버 액션의 관리자·현재 파일/원천 검사를 거친 뒤 POST 본문으로 전체 colophon을 보내며, 고정 `everyen-play:0` 행 잠금과 JSONB/브랜드/자동 검사 비교로 동시 변경을 거절한다. 승인 시 빈 실패 배열과 양의 전체 통과를 요구하고 철회 사유는 10자 이상이다. 승인 기록과 상태/colophon.publish 변경은 같은 트랜잭션이므로 실패 시 둘 다 남지 않는다. 기존 history·다른 메타·학습 기록은 보존한다.
- 실제 개발 발행 후 워크시트 30개는 published, 기본 번들은 `sound-island-launch:3`이다. HTTP414로 남았던 과거 승인 1건과 원자 성공 승인 1건을 보존했다. 정상 보호자 30개 원본 해시/보안 헤더와 익명·비소유 차단을 검증했다. 필요한 복구는 기존 UI 철회 후 승인된 `worksheet-publication-disable.sql`로 새 함수 실행을 비활성화하며 자료·기록·함수는 삭제하지 않는다. 이번에는 복구를 실행하지 않았다.

## everyEn Play 보호자 학습 계획 (2026-12-08 · 개발 DB 승인 적용)

- 승인 SQL `20261208160000_play_learning_schedule.sql`, SHA-256 `d7b6950d8b00c9e87b6f70889b0e65efee9d12713a6ab7375bc90dbc4d2b33b7`을 MCP `apply_migration`으로 한 번 적용했다. 실제 원장 version `20261208014953`, name `play_learning_schedule`이다. SQL 머리말의 PROPOSED는 승인 전 원문이며 승인 바이트를 보존한다.
- `kids_guardian_settings`에 `learning_days integer[]`(ISO 월~일 1~7, 중복 없는 1~7개, 기본 전 요일), `learning_start_minute smallint`, `learning_end_minute smallint`를 추가했다. 시간은 한국 시간의 같은 날 분 단위이며 둘 다 NULL 또는 0~1439 범위에서 시작<마침이다. 선호 계획일 뿐 코스 제한·밀린 학습·알림을 만들지 않는다.
- `play_learning_days_valid(integer[])`는 불변 검증 함수다. `play_learning_schedule_write(uuid,uuid,integer[],integer,integer)`는 고정 search_path·service_role 전용 실행, 자녀 행 잠금·소유권 확인 후 요일을 정렬해 upsert한다. 기존 daily_limit/equipped는 보존하며 같은 요청의 재실행은 같은 설정을 만든다.
- 기존 소유자 SELECT RLS를 유지했다. 익명·authenticated의 새 함수 EXECUTE와 authenticated 직접 UPDATE는 불가하며 service_role의 기존 표 권한은 확대되지 않았다. 서버 액션은 Origin·정상 로그인·자녀 소유권과 저장 후 실제 소유자/값을 다시 확인한다. 없는 migration은 빈 설정으로 위장하지 않는다.
- 적용 직전/직후 `play-learning-schedule-20261208` 체크포인트를 남겼다. 기존 설정 41행의 이전 열 지문 `60207cfb04df008335d1fac333fc14a6`, 자녀 107행 지문 `78a5a2a0e58efe0a3006b8da61672029`가 동일했다. 과정 진행·퀴즈·시작·구매·책·사용 세션·사용 영수증 7표의 건수와 내용 지문도 동일했다. 기존 설정 41행 모두 전 요일/미지정 시간 기본값이다.
- 복구는 계획 편집 비활성화와 코드 복귀로 한정하고 설정·학습 기록을 삭제하지 않는다. 운영 반영·외부 공개는 하지 않았다.
- 적용 후 정상 보호자 UI 수용은 Chrome·iPad WebKit 양방향에서 저장·새 탭/리로드 지속·원래 값 복구를 통과했다. 기존 설정 41행의 일정/갱신 시각 외 열 지문은 모두 같고 새 합성 설정 3행은 기본값으로 보존했다. 정상 사용 시간 영수증은 별도로 남는다.

### Play 따라 읽기 표시 보강 (2026-12-09)

- [SQL 정본](../supabase/migrations/20261209150000_play_read_along_lines.sql) · 승인 SHA-256 `ad271c61d4bd3934e7af1ab5fc2d3a3fcaa48043caf66b89a4b1db362039baca` · MCP `apply_migration` 적용.
- `play_read_along_lines`: `audio`(공개 WAV 경로 PK) · `audio_sha256` · `line`(jsonb `{text, cues[]}`) · `method`(`installed_voice_respeak_byte_identical`만) · `updated_at`. RLS on, 정책 없음, anon/authenticated 권한 회수 — service role(정렬 적재 스크립트·서버 로더)만 읽고 쓴다. 공개 파일 해시가 같을 때만 책 쪽에 붙는 표시 보강이며 학습 증거·채점에 쓰지 않는다. 되돌리기: `DROP TABLE public.play_read_along_lines;`

### Play 다시 만나기 보기 수 (2026-12-09)

- [SQL 정본](../supabase/migrations/20261209170000_play_review_choice_count.sql) · SHA-256 `d965e4836cc474da26517ffdf6a8763943d141dac917e13be4ca575e3874b119` · MCP `apply_migration` 적용.
- `play_review_receipts.choice_count smallint NULL CHECK 2~4`: 그 회차 보기 수. 서버 액션이 FSRS 기억 상태로 계산해 기록(클라이언트 값 아님). 기존 행 NULL 유지. 되돌리기: `ALTER TABLE public.play_review_receipts DROP COLUMN choice_count;`

### Play 영상 원천 큐레이션 (2026-12-12 · 개발 DB 적용)

- [SQL 정본](../supabase/migrations/20261212150000_play_video_sources.sql) · SHA-256 `ec27344c09255efc0ff45898100b74deb8e3e4362b51170bb78d647dcb458d52` · 설계 [PLAY_VIDEO_SOURCES](./vocaflow-2.0/PLAY_VIDEO_SOURCES.md).
- `play_video_sources`: 외부 공개 라이선스 원천 7종(voa·storyweaver·bookdash·nasa·smithsonian·blender·pexels)의 항목별 큐레이션 후보. `source_id`·`external_id`(`UNIQUE`) · `title`·`series` · `url`·`license_evidence_url`(https) · `media_kind`(video·book·image·audio) · `use_mode`(as_is·overlay·remake·footage) · `duration_sec` · `license`·`attribution` · `rights_checks jsonb` · `age_band`·`kid_fit`(unjudged·fit·unfit)·`v_level`(0~11)·`words text[]`(≤20) · `status`(candidate·rights_ok·approved·held·rejected) · `rights_sha256`·`approved_sha256` · `created_by`·`reviewed_by`(auth.users) · `decision_reason`·`note`. 규칙 정본은 `lib/play-video-sources/registry.ts`·`model.ts` 이고 표는 판정 결과와 근거만 담는다. 영상 파일·원문은 저장하지 않는다(주소만).
- 승인 결속 CHECK `play_video_sources_approval`: `approved` 이면 `reviewed_by <> created_by` · `approved_sha256 = rights_sha256` · `age_band='kids'` · `kid_fit='fit'` · `v_level` 있음 · 낱말 1개 이상. 권리 지문이 바뀌는 수정은 서버가 후보로 되돌린다.
- RLS on: 활성 admin·curator 만 SELECT, 쓰기는 service_role(`/api/admin/play/video-sources`)만. 학습자 접근 없음. 행 삭제 경로 없음(보류·제외·재개로 상태만 바꾼다). Play 유닛은 `open_video` 원천 종류로 후보 uuid 를 연결하고 플랫폼 원천 관문이 승인 현재성·kids·V0·fit 을 다시 읽는다.
- [SQL 정본](../supabase/migrations/20261213090000_play_open_video_lessons.sql) · SHA-256 `85fc8d06466bcaa10ffbd14f8dd46aebad6abeb458830dfa0d382da9bbb6a20e`(2026-12-13 적용).
- `play_open_video_lessons`: 승인 후보 위의 열린 영상 수업 개정. `slug`(`ov-…`)·`revision`(`UNIQUE`) · `candidate_id`(→ `play_video_sources`, RESTRICT)·`candidate_rights_sha256` · `title_ko` · `media jsonb`(video 버킷 `play-open/<slug>/<sha>.mp4|jpg` 경로·SHA-256·크기·길이·해상도·공식 원본 주소/SHA) · `cues jsonb`(3~16) · `credits` · `lesson_sha256` · `status`(in_review·approved·rejected·published·withdrawn) · `created_by`·`reviewed_by`·`reviewed_at`·`review_note`·`review_evidence jsonb`(ai_review·human_review)·`reviewed_lesson_sha256` · `published_by/at` · `withdrawn_by/at`·`withdraw_reason`.
- CHECK: 검수 이후 상태는 검수자 ≠ 제작자·검수 지문 = 수업 지문, 발행·철회 기록 필수. 부분 유일 색인 — slug 마다 `published` 하나. RLS: 활성 admin·curator SELECT, 쓰기 service_role. 학습자는 서버 로더(`/api/kids/open-videos`)로만 받는다. 규칙 정본 `lib/play-video-sources/lesson.ts`·`lesson-server.ts`.
- 함수 `play_open_video_lesson_publish(p_id, p_actor, p_expected_updated_at, p_auto_reason)` → 행 — 같은 slug 제공 개정 자동 철회 + 이 개정 제공을 한 트랜잭션으로(slug advisory 잠금 · `updated_at` 낙관적 잠금 40001 · 검수 통과·지문 22023 · 없음 P0002). EXECUTE 는 service_role 만. [SQL](../supabase/migrations/20261213120000_play_open_video_lesson_publish.sql) · SHA-256 `40851b500039080637ec786966f9a3224c05c2c7d8a679930df72af9eebc2d32`(2026-12-13 적용) · 복구 `_rollback_20261213120000_…`(함수만 DROP).
