# R0 이벤트 정합 검사(읽기 전용) — 2026-11-12

대상: vocaflow-dev(`jajenrevcbmrpaliomxv`) · Supabase MCP `execute_sql` 조회만(쓰기 0) · 기준: VG-L2-D1 · VG-L3-D1-01 · VG-L3-D1-02 (R0-CRITERIA-GAP-20261112 §4-3).

## 결과

| 키 | 값 | 판정 |
|---|---|---|
| learning_task_attempts 전체 | 131 | — |
| 멱등 키 `(user_id, client_mutation_id)` 중복 | **0** | PASS (부분 UNIQUE `learning_task_attempts_mutation_uniq`) |
| client_mutation_id 없음 | 0 | PASS — 전 행이 안정 ID 보유 |
| session_id 없음 · 세션 고아 | 0 · 0 | PASS |
| 시도↔세션 user 불일치 | 0 | PASS |
| 시도 user 고아(auth.users 없음) | 0 | PASS |
| application_id 고아 | 0 | PASS |
| synthetic NULL · 세션과 synthetic 불일치 | 0 · 0 | PASS |
| learning_sessions 전체 | 543 | — |
| `(user_id, client_session_id)` 중복 | **0** | PASS (UNIQUE 제약) |
| 세션 user 고아 | 0 | PASS |
| article_practice_receipt 전체 · attempt_id 중복 · user 고아 | 11 · **0** · 0 | PASS (PK attempt_id) |
| dictation_attempts · echo_match_attempts · csat_item_attempts user 고아 | 0 · 0 · 0 | PASS |
| funnel_events 전체 · 익명(user NULL) · user 고아 | 54,858 · 26,173 · 0 | 연결 PASS |
| funnel_events 완전 동일 행(user·event·surface·meta·occurred_at) | **28 그룹 · 여분 28행** | **FINDING** |
| funnel_events 이벤트 ID(meta.event_id) | 0 | 멱등 키 없음 |

### FINDING — funnel_events 중복 28행
화면 진입 이벤트만 해당: `csat_workspace_opened` 17(익명 14 · 로그인 3) · `csat_map_viewed` 6 · `catalog_viewed` 2 · `csat_dx_viewed` 2 · `screen_viewed` 1 (2026-09-06 ~ 10-26, 같은 타임스탬프).
funnel_events 에는 멱등 키가 없어 클라이언트 재전송·이중 마운트가 중복으로 남는다. 학습 성과 원장(시도·세션·영수증)은 중복 0 이고, 퍼널 수치 영향은 54,858 중 28(0.05%).
조치 후보(DB 변경 · 승인 필요, 이번 범위 아님): `meta.event_id` 또는 `client_event_id` 컬럼 + 부분 UNIQUE. 그 전까지 퍼널 집계는 이 중복을 포함한다.

### cohort 분리(D1-02)
`/admin/knowledge/product`(목록)과 `/admin/knowledge/product/[id]`(시도 요약)에 T-0084 `account-cohort`(`cohortOf` · `verifiedOnly`) 적용 — 「실사용 cohort」 수는 검증된 외부 계정의 비합성 시도만, cohort 를 못 정하면 「계산 불가」(0 아님). 테스트: `apps/web/src/lib/admin/__tests__/application-attempts.test.ts`.

## SQL(그대로 실행)

```sql
select 'lta_total' k, count(*)::text v from learning_task_attempts
union all select 'lta_dup_client_mutation_id', count(*)::text from (select user_id, client_mutation_id from learning_task_attempts where client_mutation_id is not null group by 1,2 having count(*)>1) d
union all select 'lta_null_client_mutation_id', count(*)::text from learning_task_attempts where client_mutation_id is null
union all select 'lta_null_session_id', count(*)::text from learning_task_attempts where session_id is null
union all select 'lta_orphan_session', count(*)::text from learning_task_attempts a where session_id is not null and not exists (select 1 from learning_sessions s where s.id=a.session_id)
union all select 'lta_session_user_mismatch', count(*)::text from learning_task_attempts a join learning_sessions s on s.id=a.session_id where s.user_id<>a.user_id
union all select 'lta_orphan_user', count(*)::text from learning_task_attempts a where not exists (select 1 from auth.users u where u.id=a.user_id)
union all select 'lta_orphan_application', count(*)::text from learning_task_attempts a where application_id is not null and not exists (select 1 from knowledge_applications k where k.id=a.application_id)
union all select 'lta_synthetic_null', count(*)::text from learning_task_attempts where synthetic is null
union all select 'lta_synthetic_mismatch_session', count(*)::text from learning_task_attempts a join learning_sessions s on s.id=a.session_id where s.synthetic is distinct from a.synthetic
union all select 'ls_total', count(*)::text from learning_sessions
union all select 'ls_dup_client_session_id', count(*)::text from (select user_id, client_session_id from learning_sessions where client_session_id is not null group by 1,2 having count(*)>1) d
union all select 'ls_orphan_user', count(*)::text from learning_sessions s where not exists (select 1 from auth.users u where u.id=s.user_id)
union all select 'apr_total', count(*)::text from article_practice_receipt
union all select 'apr_dup_attempt_id', count(*)::text from (select attempt_id from article_practice_receipt group by 1 having count(*)>1) d
union all select 'apr_orphan_user', count(*)::text from article_practice_receipt r where not exists (select 1 from auth.users u where u.id=r.user_id)
union all select 'fe_total', count(*)::text from funnel_events
union all select 'fe_null_user', count(*)::text from funnel_events where user_id is null
union all select 'fe_orphan_user', count(*)::text from funnel_events f where user_id is not null and not exists (select 1 from auth.users u where u.id=f.user_id)
union all select 'fe_exact_dup_groups', count(*)::text from (select user_id,event,surface,meta,occurred_at from funnel_events group by 1,2,3,4,5 having count(*)>1) d
union all select 'fe_exact_dup_extra_rows', coalesce(sum(c-1),0)::text from (select count(*) c from funnel_events group by user_id,event,surface,meta,occurred_at having count(*)>1) d
union all select 'fe_with_meta_event_id', count(*)::text from funnel_events where meta ? 'event_id'
union all select 'dict_orphan_user', count(*)::text from dictation_attempts x where not exists (select 1 from auth.users u where u.id=x.user_id)
union all select 'echo_orphan_user', count(*)::text from echo_match_attempts x where not exists (select 1 from auth.users u where u.id=x.user_id)
union all select 'csat_item_orphan_user', count(*)::text from csat_item_attempts x where not exists (select 1 from auth.users u where u.id=x.user_id);

-- 중복 내역 + 멱등 제약 확인
select 'dup' t, event, surface, (user_id is null)::text anon, count(*)::text n, min(occurred_at)::text first, max(occurred_at)::text last
  from (select user_id,event,surface,occurred_at from funnel_events group by user_id,event,surface,meta,occurred_at having count(*)>1) d group by 2,3,4
union all select 'uniq', conrelid::regclass::text, pg_get_constraintdef(oid), null,null,null,null from pg_constraint
  where contype='u' and conrelid in ('learning_task_attempts'::regclass,'learning_sessions'::regclass,'article_practice_receipt'::regclass,'funnel_events'::regclass)
union all select 'uidx', tablename, indexdef, null,null,null,null from pg_indexes
  where tablename in ('learning_task_attempts','learning_sessions','article_practice_receipt','funnel_events') and indexdef ilike '%unique%';
```

## 기준 판정 메모
- VG-L3-D1-01: 학습 원장(시도 · 세션 · 영수증)은 안정 ID + UNIQUE 제약 + 중복 0 · 고아 0 → 증거 충족. funnel_events 는 안정 ID 없음(FINDING) — 퍼널 이벤트까지 포함하면 PARTIAL 유지.
- VG-L3-D1-02: 남은 경로(knowledge product 시도 요약) cohort 적용 + 테스트로 코드 조항 충족. 실사용 학습자 0(검증 목록 미설정)이므로 표시값은 0 또는 「계산 불가」.
- VG-L2-D1: 계보 ID · 이벤트 · DB 정합 로그 = 이 문서.
