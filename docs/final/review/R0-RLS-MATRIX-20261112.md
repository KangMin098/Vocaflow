# R0 RLS 역할 매트릭스 (2026-11-12)

> 닫는 대상: VG-L3-D2-02-AC1(역할 매트릭스 및 점검 기록) · R0-SECURITY(security/RLS 부분). 갭 문서 [R0-CRITERIA-GAP-20261112](./R0-CRITERIA-GAP-20261112.md) #5.
> 근거: dev DB `jajenrevcbmrpaliomxv` **읽기 전용 SQL**(pg_class · pg_policies · information_schema.role_table_grants · pg_proc) 2026-11-12 실측. DB 쓰기 0.

## 1. 전수 요약 (public 스키마 일반/분할 표 270개)

| 항목 | 값 | 판정 |
|---|---|---|
| RLS 꺼진 표 | **0** | PASS |
| anon 에 INSERT/UPDATE/DELETE grant 가 있는 표 | 137 | 정보 — Supabase 기본 grant. RLS 가 켜져 있어 정책이 없으면 거부 |
| anon 역할 대상 쓰기 정책(INSERT/UPDATE/DELETE/ALL) | **0** | PASS |
| `public` 역할 쓰기 정책 중 조건이 `true` | **0** | PASS |
| 쓰기 정책 중 uid·관리자·역할 조건이 없는 것 | 9 — 전부 `USING false / WITH CHECK false`(reading_production_* · reading_promotion_*) | PASS(전면 거부) |
| RLS 켜짐 + 정책 0(= 클라이언트 전면 거부, RPC/서비스만) | 81 | PASS(의도된 서버 전용) |
| SECURITY DEFINER 함수 | 404 · search_path 미고정 **0** | PASS |
| anon 실행 가능 SECURITY DEFINER | 23 — 카탈로그/조회(stable) 20 + `game_leaderboard`·`game_rank_summary`(조회) + `record_funnel_event`(의도된 익명 이벤트 수신, events.ts + DB CHECK allowlist) | PASS(설계상 공개) |

## 2. R0 학습자 경로 표

grant 약어: D=DELETE I=INSERT R=REFERENCES S=SELECT T=TRIGGER U=UPDATE. anon/authenticated 모두 `DIRSTU`(기본 grant) — 실제 경계는 RLS 정책이다.

| 경로 | 표 | RLS | 정책 요약 | 판정 |
|---|---|---|---|---|
| 읽기 | library_books · library_articles | on | SELECT public: `status='published' AND copyright_safe_in_kr` · ALL: `is_admin_or_curator()` | PASS |
| 읽기 | reading_sessions · reading_fluency_log | on | ALL: 본인 uid | PASS |
| 읽기 | texts · user_textbook_selections | on | ALL: 본인 uid | PASS |
| 어휘 | vocabularies · word_familiarity · user_word_set_subscriptions · vocab_collections | on | ALL: 본인 uid | PASS |
| 어휘 | shared_word_sets · shared_words | on | SELECT: 발행+권리 조건 · ALL: admin/curator(user_profiles 역할) | PASS |
| 어휘 | shared_dictionary | on | SELECT authenticated(true) — 쓰기 정책 없음 | PASS |
| 연습 | library_chapter_quiz | on | ALL: `is_admin_or_curator()` 만(학습자는 RPC 경유) | PASS |
| 연습 | article_practice_receipt | on | 정책 0(RPC 전용) | PASS |
| 연습/기록 | scores · daily_activity · learning_records · user_stats | on | ALL: 본인 uid | PASS |
| 기출 | csat_items | on | SELECT authenticated · 원문 열은 `csat_items_public` 열 ACL | PASS |
| 기출 | csat_item_attempts · csat_session_attempts · csat_learner_state · csat_review_queue | on | ALL: 본인 uid | PASS |
| 기출 | csat_trap_attempts | on | INSERT/SELECT: 본인 uid | PASS |
| 기출 진단 | csat_dx_session · csat_dx_response · csat_dx_snapshot · csat_dx_profile_hist · csat_dx_habit_feedback | on | SELECT: 본인 uid(쓰기는 RPC) | PASS |
| 기출 진단 | csat_dx_answer_key · csat_dx_pool · csat_dx_settings 등 | on | 정책 0(정답 키 비노출) | PASS |
| 지도/계획 | csat_map_goal · csat_map_goal_version · csat_map_goal_final_assessment · csat_map_task_done | on | SELECT: 본인 uid(쓰기는 RPC) | PASS |
| 지도/계획 | study_plan_items | on | SELECT/INSERT/UPDATE/DELETE: 본인 uid | PASS |
| 지도/계획 | learner_workspace · learner_workspace_plan · learning_decisions · learning_exposures · learning_sessions · learning_task_attempts | on | SELECT: 본인 uid | PASS |
| 받아쓰기/에코 | dictation_sessions · dictation_attempts · echo_match_sessions · echo_match_attempts | on | ALL: 본인 uid | PASS |
| 학급 | classes · class_assignments | on | ALL · SELECT — 모두 uid 조건 | PASS |
| 학급 | class_members | on | SELECT 2 · DELETE — 모두 uid 조건 | PASS |
| 학급 | class_assignment_progress | on | ALL/SELECT: uid | PASS |
| 프로필 | user_profiles | on | ALL: 본인 uid(역할 상승은 별도 회귀 `privilege-escalation`) | PASS |
| 분석 | funnel_events | on | SELECT 본인 uid · 쓰기는 `record_funnel_event` 만 | PASS |

**위험 표: 0.** RLS off 0 · anon 쓰기 정책 0 · 무조건(true) 쓰기 0.

## 3. 재사용한 기존 증거

- **J09-1 LIVE_VERIFIED 16/16**(2026-11-10, main `4179e619e`) — 담당 밖 조회·타 계정 거부: [J09-rls-ui-acceptance-20261110 §5](./J09-rls-ui-acceptance-20261110.md).
- `apps/web/src/lib/auth/__tests__/rls-surface.integration.test.ts` · `privilege-escalation.integration.test.ts` · `protected-routes.test.ts` · `rpc-call-sites.test.ts` — RLS 표면·역할 상승·보호 경로·RPC 호출 위치 회귀.

## 4. 코드 수정 · 제안 DB SQL

- 코드 수정 필요 없음(RLS 결함 0).
- **제안 SQL(적용하지 않음 · 선택적 심층 방어)** — anon 기본 쓰기 grant 회수. RLS 로 이미 거부되므로 보안 결함은 아니며, 회수 시 `record_funnel_event`(SECURITY DEFINER)는 영향 없다. 적용 전 anon 직접 쓰기를 쓰는 경로가 없는지 확인이 필요하다.

```sql
-- 제안만: public 의 RLS 표에서 anon 의 쓰기 grant 회수(복구: GRANT INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public TO anon;)
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLES FROM anon;
```

## 5. 판정

RLS 범위: **PASS(코드+dev 범위)**. 접근성 부분은 [R0-A11Y-20261112](./R0-A11Y-20261112.md). 배포 환경 재확인은 R0-DEPLOY 와 함께(LIVE_UNVERIFIED).
