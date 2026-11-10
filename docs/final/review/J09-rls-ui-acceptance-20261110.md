# J09 수용 준비 패킷 — 학급 과제 RLS 통합 시험 · 교사 UI 검증 (2026-11-10)

> **상태: 승인 요청 준비.** 실제 DB 변경 시험(RUN_MUTATING_DB_TESTS=1)과 UI 쓰기는 사용자가 승인하기 전에는 실행하지 않는다.
> T-0051 REVIEW/run5 · DL-0300 HOLD(관리자 추적 UI)는 이 J09 V0 수용과 **분리**한다 — 여기서는 교사·학습자 조회 정확성과 계정 경계만 다룬다.

## 1. P3 RLS 통합 시험 — 코드 확인

| 항목 | 값 |
|---|---|
| 파일 | `apps/web/src/lib/teacher/__tests__/assignment-rls.integration.test.ts` |
| 파일 SHA-256 | `6cdf599ebf3f096eb982c8d6ca569cdceff07916a8c6554725bece0306cff2e8` (main `2ce0b0cc3` · 마지막 변경 `c92845022` 2026-11-09 · LF) |
| 실행 조건 | `NEXT_PUBLIC_SUPABASE_URL` · `NEXT_PUBLIC_SUPABASE_ANON_KEY` · `SUPABASE_SERVICE_ROLE_KEY` · `VFC_STORY_DEV_PRODUCER_USER_ID` · `PLAYWRIGHT_RUNTIME_PASSWORD` 모두 있고 `RUN_MUTATING_DB_TESTS=1` 이며 CI 가 아닐 때만. 하나라도 없으면 16건 전부 skip(클라이언트 생성·로그인·쓰기 0) |
| 실행 명령(승인 뒤) | `cd apps/web && RUN_MUTATING_DB_TESTS=1 pnpm exec vitest run src/lib/teacher/__tests__/assignment-rls.integration.test.ts` (env 는 AI-Control `.env.lcp-story-dev-e2e.local` + `apps/web/.env.local` + QA 비밀번호를 `dotenv_config_path` 로 주입 · 값은 출력하지 않음) |

### 계정 분리

| 역할 | 계정 | 확인(2026-11-10 읽기 전용) |
|---|---|---|
| 학급 주인(owner) | `VFC_STORY_DEV_PRODUCER_USER_ID` — 합성 개발 계정(dev-mode `development_account_configurations` · expected_role curator) | AI-Control `.env.lcp-story-dev-e2e.local` 에 설정됨(값 미열람) |
| 외부인(outsider) | ① `runtime-test-0705@vocaflow.dev` + `PLAYWRIGHT_RUNTIME_PASSWORD`, 없으면 ② qa-withenv 의 QA 학습자 H(`19b59255…`, user·active, 소유 학급 0·소속 0, 주인과 다른 id) | ① 계정은 존재·확인·차단 없음·2026-10-31 로그인 기록이 있으나 **비밀번호가 현재 어느 env 로딩 경로에도 없어** 빈 값으로 400 `invalid_credentials`(2026-11-10 진단). ② 는 qa-withenv 경유 로그인 1회 성공 확인 |
| anon | 로그인 없는 anon 클라이언트 | — |
| 생성자 | service_role(시험 행 생성·정리 전용 · 판정에는 쓰지 않음) | `apps/web/.env.local` 에 키 존재 |

시험은 `ownerId === outsiderId` 면 beforeAll 에서 중단한다(같은 계정으로 「남의 것」을 만들 수 없으므로).

### service_role 로 만드는 행과 정리 순서

| 순서 | 테이블 | 행 | 식별자 |
|---|---|---|---|
| 생성 1 | `classes` | 1 (teacher_id = owner) | `name = _rls_probe_<runid>` · `invite_code = RLS<10hex>` (실행별 고유 · UNIQUE 충돌 없음) |
| 생성 2 | `class_assignments` | 1 (class_id · created_by = owner · words 1) | title `_rls_probe_<runid>_assignment` |
| 생성 3 | `class_members` | 1 (owner 자신) | class_id |
| 생성 4 | `class_assignment_progress` | 1 (owner) | assignment_id |
| 시험 중 | `class_assignments` | 「정상 낱말 목록은 통과한다」 가 service_role 로 1행 추가(형태 제약 확인) | 같은 class_id |
| 정리(afterAll) | 이번 실행의 `invite_code` 또는 `name` 으로 학급을 다시 찾아 **progress → assignments → members → classes** 순으로 삭제. beforeAll 이 중간에 실패해도 같은 경로로 정리 |

현재 DB 에 지난 실행 잔여 `_rls_probe%` 학급은 0건(읽기 전용 확인). RLS 정책 수: classes 2 · class_members 3 · class_assignments 2 · class_assignment_progress 2.

### 시험 16건 — 기대 결과

| # | 그룹 | 시험 | 기대 |
|---|---|---|---|
| 1 | 과제 읽기 | anon 은 과제를 하나도 못 읽는다 | 0행 |
| 2 | 과제 읽기 | 소속되지 않은 로그인 사용자도 id 를 알아도 못 읽는다 | 0행 |
| 3 | 담당 밖 조회(J09/B04) | 남의 학급 행을 id 로도 못 읽는다 | 0행 |
| 4 | 담당 밖 조회 | 남의 학급 구성원 목록을 못 읽는다 | 0행 |
| 5 | 담당 밖 조회 | 남의 과제 진도를 못 읽는다 | 0행 |
| 6 | 담당 밖 조회 | anon 은 구성원·진도를 못 읽는다 | 0행·0행 |
| 7 | 담당 밖 조회 | 남의 학급 구성원을 강제로 빼낼 수 없다 | delete 뒤에도 service_role 조회 1행 유지 |
| 8 | 과제 쓰기 | 외부인이 남의 학급에 과제를 만들 수 없다 | insert error(RLS) |
| 9 | 과제 쓰기 | created_by 를 남의 id 로 적어도 막힌다 | insert error |
| 10 | 과제 쓰기 | 남의 과제를 수정·삭제할 수 없다 | 제목 불변 · 행 유지 |
| 11 | 진도 | 소속되지 않은 과제에 진도를 못 쓴다 | error |
| 12 | 진도 | 남의 이름으로 진도를 못 쓴다 | error |
| 13 | 진도 | anon 은 진도를 읽지도 쓰지도 못한다 | 0행 · error |
| 14 | 형태 제약 | 문장을 표면형으로 넣을 수 없다 | CHECK 위반 |
| 15 | 형태 제약 | 뜻 자리에 문단을 넣을 수 없다 | CHECK 위반 |
| 16 | 형태 제약 | 정상 낱말 목록은 통과한다 | insert ok |

허용 쪽(「담당 학습자 조회 정확성」)은 이 파일이 아니라 아래 UI 검증이 맡는다. 어느 시험이든 실패하면 **시험을 고치지 않고 권한을 원복**한다(파일 머리 규칙).

## 2. 교사 UI 검증 — 계정과 쓰기 범위

교사 화면 `/teacher` 는 역할 게이트가 없고 **클래스 소유(`teacher_id = auth.uid()`)** 로 판정한다. 따라서 별도 teacher 역할 계정은 필요 없다.

| 역할 | 계정 | 하는 일 | 발생하는 쓰기 |
|---|---|---|---|
| 교사 | `VFC_STORY_DEV_PRODUCER`(학급 주인) | 학급 개설 → 초대코드 → 과제 전송 → 보낸 과제·진도 조회 | `classes` insert 1 · `class_assignments` insert 1~2 |
| 학습자 A | `VFC_STORY_DEV_LEARNER_A` | 초대코드로 가입 → 받은 과제 → 단어 담기 → 진도 | `join_class_by_code` RPC(class_members 1) · `vocabularies` upsert(과제 단어 수) · `class_assignment_progress` upsert 1 |
| 학습자 B | `VFC_STORY_DEV_LEARNER_B` | 가입하지 않은 채 같은 과제·학급 조회 시도(거부 확인) · 가입 뒤 자기 진도만 보임 | 가입 시 class_members 1 |

확인할 것(각각 화면 증거 1장 · 같은 커밋 SHA 기록):
1. 교사의 「보낸 과제」에 학습자 A 의 진도만 보이고, 담당 밖 학습자(B 가입 전)는 보이지 않는다.
2. 학습자 B 가 가입 전에는 과제·학급이 보이지 않고(404/빈 상태가 아니라 「없음」이 아닌 접근 거부 처리), 가입 뒤에는 자기 진도만 보인다.
3. 교사 계정으로 다른 교사(없으면 service_role 로 만든 별도 학급)의 학급·과제가 보이지 않는다.

정리: 검증 뒤 시험 학급을 **progress → assignments → members → classes** 순으로 삭제(service_role · 이름 접두 `_j09_ui_<runid>`). 학습자가 담은 `vocabularies` 행은 학습자 계정 데이터이므로 삭제 범위에 넣을지 **별도 명시 승인**(기본은 남김).

## 3. 요청하는 승인(대상별)

1. **RLS 시험 1회 실행** — service_role 로 위 4종 행 생성·삭제(실행별 고유 식별자 · 정리 순서 고정). 영향: 개발 DB `classes`/`class_assignments`/`class_members`/`class_assignment_progress` 시험 행만. 복구: afterAll 정리, 남으면 `_rls_probe_<runid>` 로 찾아 같은 순서로 삭제.
2. **교사 UI 검증 실행** — 합성 개발 계정 3개 로그인 · 위 표의 쓰기 범위. 복구: 시험 학급 삭제(위 순서) · vocabularies 는 기본 보존.
3. (분리) T-0051 UI 10항목 재개 여부 — DL-0300 HOLD 원인은 검증 계정 role=user 가 관리자 가드(admin·curator)에서 막힌 것. reviewer 계정(expected_role admin) 사용 허용 또는 HOLD 유지. **J09 V0 에는 불필요.**

## 4. 실행 승인 자료(2026-11-10 읽기 전용 실측 · 승인 전 미실행)

### 4-1. 명령과 대상

| 항목 | 값 |
|---|---|
| 실행 명령(확정) | `cd D:/workspace/Vocaflow-main-serving/apps/web && RUN_MUTATING_DB_TESTS=1 VFC_STORY_DEV_PRODUCER_USER_ID=<AI-Control .env.lcp-story-dev-e2e.local 값> node D:/workspace/Vocaflow-AI-Control/bin/qa-withenv.mjs -- pnpm exec vitest run src/lib/teacher/__tests__/assignment-rls.integration.test.ts` — vitest 가 `apps/web/.env.local`(URL·anon·service_role)을 스스로 주입하고, `qa-withenv.mjs` 가 QA 학습자 H 자격(H_EMAIL·H_PASSWORD)을 프로세스에만 싣는다. CI 변수 없음 · 값 출력 없음 |
| 테스트 파일 SHA-256 | `171527cc6a50ef262de94077c400b38bdf140cd846a995d0a65d151c5da0b354` (main `7e346b93d` · LF · 외부인 자격 폴백 반영) — 이전 `6cdf599e…f2e8` 는 폐기 |
| 대상 Supabase | dev 프로젝트 `jajenrevcbmrpaliomxv` (`https://jajenrevcbmrpaliomxv.supabase.co`) — MCP `get_project_url` 로 확인 |
| 코드 HEAD | main `3ca0b6289` |

### 4-2. 계정 역할·식별 관계(비밀값 제외 · `auth.users`/`user_profiles` 실측)

| 역할 | 식별(앞 8자) | auth 존재 | role · status | 보유 학급 · 소속 |
|---|---|---|---|---|
| 학급 주인(owner) = `VFC_STORY_DEV_PRODUCER_USER_ID` | `cc8cf2ed` | 예 | curator · active | 0 · 0 |
| 외부인(outsider) ① = `runtime-test-0705@vocaflow.dev` (비밀번호 env 부재 → 현재 미사용) | `c02f0968` | 예 | user · active | 0 · 0 |
| 외부인(outsider) ② = QA 학습자 H (qa-withenv `H_EMAIL`/`H_PASSWORD` · **현재 실행 경로**) | `19b59255` | 예 | user · active | 0 · 0 |
| anon | — | — | 로그인 없음 | — |
| 생성·정리 = service_role 키 | — | — | RLS 우회(판정에 미사용) | — |
| (UI 검증용) learner A / B | `4820844c` / `8ab0fef0` | 예 / 예 | user · active | 0 · 0 |
| (분리 · 미사용) reviewer | `11ea81f5` | 예 | admin · active | 0 · 0 |

owner ≠ outsider(다른 uuid) 확인. 시험은 두 id 가 같으면 beforeAll 에서 중단한다.

### 4-2b. QA 학습자 H 의 외부인 적격(2026-11-10 읽기 전용 실측 · main `6b81f9b5a`)

| 조건 | 실측 | 판정 |
|---|---|---|
| 학급 주인과 다른 사용자 | `19b59255…` ≠ producer `cc8cf2ed…` | 충족 |
| 학급 구성원이 아닌 외부인 | `class_members` 0 · `classes`(teacher_id) 0 · `class_assignments`(created_by) 0 · `class_assignment_progress` 0 | 충족 |
| 일반 user 권한 | `user_profiles.role = user` · `status = active` · `is_admin_or_curator()` 정의(role ∈ admin,curator) 기준 false | 충족 |
| RLS 우회 권한 없음 | `aud = authenticated` · `app_metadata` 에 role 없음 · provider email. RLS 우회는 service_role 키에서만 가능하며 시험은 그 키를 행 생성·정리에만 쓰고 판정에는 anon/H 세션만 쓴다 | 충족 |
| P3 의 실제 외부인 인증 컨텍스트 | 테스트가 anon 키 클라이언트로 `signInWithPassword(H)` → authenticated JWT 로 16건 판정(7e346b93d) | 충족 |

결론: **기존 `runtime-test-0705` 비밀번호 재설정 없이 H 경로로 실행한다.** 명령은 §4-1, 파일 SHA `171527cc…0354`(HEAD `6b81f9b5a` 에서 동일 재확인).

## 5. J09-1 실행 결과(2026-11-10 · 사용자 승인 뒤 정확히 1회 · main `4179e619e`)

| 항목 | 결과 |
|---|---|
| 승인 | 이 세션에서 사용자가 J09-1(dev DB · 16건 1회 · 4개 표 최대 5행 · 그 실행 행만 정리) 명시 승인 |
| 실행 | §4-1 명령 그대로 1회(qa-withenv · H 외부인 · 합성 producer 주인), exit 0 |
| PASS · FAIL · SKIP | **16 · 0 · 0** |
| 소유자 허용 / 외부인·anon 거부 | 읽기 2 · 담당 밖 조회 5 · 과제 쓰기 3 · 진도 3 · 형태 제약 3 모두 기대대로(허용·거부 판정은 anon/H 세션만) |
| 생성 → 삭제 | service_role 생성 최대 5행(classes 1 · class_assignments 2 · class_members 1 · progress 1) → afterAll 정리 |
| 실행 전/후 행 수 | 1·0·0·0 → 1·0·0·0 (기준선 복귀) |
| 잔여 | `_rls_probe%`/`RLS%` 학급 0 · 과제 0 · 주인/H 소속 0 |
| 기록 | `.vfc-runs/j09-rls-20261110/{before.json, vitest.log, after.json}` |
| 판정 | **J09-1 수용(LIVE_VERIFIED, 이 범위만)** — B04 의 「담당 밖 조회·타 계정 거부」 증거. 교사 UI 조회 정확성(J09-2)은 별도 승인 뒤 |

### 4-3. 생성·변경·삭제되는 테이블과 최대 행 수

| 테이블 | 현재 행(기준선) | 시험 중 최대 추가 | 변경 시도(outsider · RLS 로 거부돼야 함) | 종료 후 |
|---|---|---|---|---|
| `classes` | 1 | +1 (`_rls_probe_<runid>` · `RLS<10hex>`) | 없음 | 기준선 1 |
| `class_assignments` | 0 | +2 (주인 과제 1 · 형태 제약 통과 확인 1) | insert 2회 · update 1회 · delete 1회 모두 거부 | 0 |
| `class_members` | 0 | +1 (주인 자신) | delete 1회 거부 | 0 |
| `class_assignment_progress` | 0 | +1 (주인) | insert 2회 거부 | 0 |

RLS 정책 9개 존재 확인: classes_teacher_all·classes_member_read · cm_self_read·cm_teacher_read·cm_delete · ca_teacher_all·ca_member_read · cap_own_all·cap_teacher_read. 다른 표(`vocabularies`·`scores` 등)는 읽지도 쓰지도 않는다.

### 4-4. 실패 시 복구와 잔여 데이터 검증

- 정리(afterAll)는 이번 실행의 `invite_code`/`name` 으로 학급을 다시 찾아 **progress → assignments → members → classes** 순으로 service_role 삭제한다. beforeAll 중간 실패도 같은 경로.
- 잔여 검증(실행 뒤 읽기 전용): `select count(*) from classes where name like '\_rls\_probe%' or invite_code like 'RLS%'` = 0, 네 표 행 수가 4-3 기준선과 같은지 확인.
- 정리 실패 시 수동 복구(승인 범위 안 · 같은 식별자만): 위 순서로 `delete … where class_id in (select id from classes where name = '_rls_probe_<runid>')`.
- 시험이 FAIL 이면 **시험을 고치지 않고** 권한(정책) 원복을 검토한다. 어떤 경우에도 기준선 1개 학급(기존)은 건드리지 않는다.

### 4-5. 예상 PASS · FAIL · SKIP 기준

| 결과 | 기준 |
|---|---|
| PASS | 16/16 통과 · 잔여 0 · 기준선 행 수 복귀. 「담당 밖 거부」 증거로 B04 의 J09 구간 충족 |
| FAIL | 어느 한 건이라도 실패 = 정책 결함 또는 환경 차이. 결과 원문을 보고하고 코드/시험 수정 전 정책 대조 |
| SKIP | 16/16 skipped = 실행 조건 미충족(env 누락 또는 RUN_MUTATING_DB_TESTS 미설정). 통과로 세지 않는다 |
| 부분 skip | 발생하지 않는다(describe.skipIf 로 전체 단위 skip) |
