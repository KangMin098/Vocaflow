# R0 차단 기준 · 게이트 갭 측정 (2026-11-12 · 읽기 전용)

정본: `D:/workspace/Vocaflow-AI-Control/goals/GOAL_ACCEPTANCE_CRITERIA.json`(봉인 · 수정 안 함) — `blocking_for_R0=true` 20개 + release_gates 7개.
판정 규칙: 정본 policy(skip≠pass · unknown≠pass · 합성 학습자≠실제). 코드 존재는 증거가 아니다. 합성/개발 계정 실행은 기술 기준에만 인정하고 PILOT·RESEARCH에는 인정하지 않는다.
분류: **MET**(모든 수용 조항에 증거) · **PARTIAL**(빠진 조항 명시) · **NOT_MET** · **EXTERNAL**(배포·실사용자·법률 — 코드+dev DB로 달성 불가).

주 근거: [FINAL-JOURNEY-STATUS-20261112](./FINAL-JOURNEY-STATUS-20261112.md) · [ACCEPTANCE-APPROVAL-BUNDLE-20261110](./ACCEPTANCE-APPROVAL-BUNDLE-20261110.md) · [FINAL_LEDGER](../FINAL_LEDGER.md) §7·§31·§32·표 C/G · [anon-account CONTRACT](../../r0/anon-account/CONTRACT.md) · `.vfc-runs/` 실행 폴더(아래 표).

## 1. 기준 20개

| ID | 수용 조항(요약) | 분류 | 증거 | 빠진 조항 → 최소 마감 작업 |
|---|---|---|---|---|
| VG-L2-A1 | 목표 설정 + 불확실성 반영 계획 생성 · 목표-계획-진단 기록 | PARTIAL | B04-J05 live 6/6(`.vfc-runs/b04-j05-20261111*`): 목표→계획 확정→재조회 | 불확실성 반영 없음(LEDGER 표 C: 「정량 불확실성 표시 NOT_IMPLEMENTED」). → 진단 근거 부족 시 「불확실」 상태를 계획에 기록·표시(정성 표지면 충분) + 단위 테스트 + B04 러너에 단언 1개 추가 후 dev 재실행 |
| VG-L2-A2 | 영역별 실제 과제·복습 사용 가능 · 응답/피드백/복습 이벤트 | **MET** | J02(B01·B02 서버 채점→피드백) · J03(Flashcard 10·FSRS·재진입) · J04 제출·영수증 · J06 받아쓰기/EchoMatch 저장 — dev 합성 계정 live(`.vfc-runs/b01-j0{2,3,4,6}-*`, `b02-rpc-browser-20261111*`) | — (B05 실기기 듣기 확인은 별도 외부) |
| VG-L2-A3 | 미노출 과제로 비교 가능한 재평가 · 신규 과제 ID·조건·결과 | PARTIAL | 격리 PGlite cycle 44/44 · 격리 CI fixture 「독립 2 · 전이 1」 PASS(LEDGER §7) — 합성 fixture | dev 실DB 실행 없음 · DATA_MISSING(LEDGER 표 G). → 적격 1팩(J07 발행 6문항)으로 학습→새 지문 재평가 1회 dev live 실행, 과제 ID·조건·결과 행 재조회 |
| VG-L2-B2 | 완료·다음 할 일·이력 일관 표시 · 기록 조회/딥링크 | PARTIAL | 모듈별 완료·재진입 live(J02/J03/J04/J05) | 모듈 간 「다음 할 일」·이력 화면(대시보드) 일관성 통합 E2E 증거 없음. → 같은 합성 계정의 J02~J05 결과가 /dashboard 이력·다음 행동에 나타나는지 live 러너 1개 |
| VG-L2-C1 | 배포 자료 계보·공개 판정 존재 | PARTIAL | J01(2022#20) · J07(평가 6 + guided-1, 자격 행) · J08(P&P) 권리 결정 문서 · 번역서 18 분류 | R0 게시 대상 전체가 아니라 표본만. 번역서 충돌 13권은 판정 미확정 상태로 공개 유지. → R0 공개 대상 목록 고정 + 목록 전 항목 권리/출처/검수 레코드 조회 감사 1회 |
| VG-L2-D1 | 이벤트 정확 연결 + 개발/실사용 데이터 분리 | PARTIAL | T-0084 cohort 분리 단위 12~13(LEDGER §31) | 이벤트 중복·스키마 정합 DB 로그 없음 · B05 1차 실행에서 무승인 funnel 이벤트 발생(사실 기록). knowledge 시도 요약은 synthetic만 제외(§31 남은 경로). → 핵심 이벤트 중복/연결 dev SQL 정합 검사 1회 + 남은 경로 cohort 적용 |
| VG-L2-D2 | 필수 E2E·배포·보안 실제 통과 · 배포 ID | EXTERNAL | 로컬 live 러너만 | 실제 배포(E02 EXTERNAL_PENDING). → 배포 승인 → 배포 후 smoke/E2E skip=0 실행 ID |
| VG-L3-A1-01 | 목표 선택 후 첫 과제 추천 + 원인 불확실 표시 | PARTIAL | B04-J05 목표→계획 live | 「원인 불확실」 표시 없음(위 A1과 동일 원인). → A1과 같은 작업으로 함께 마감 |
| VG-L3-A1-02 | 의심·제외 기록으로 확정 진단 안 만듦 · 분류·감사 기록 | PARTIAL | 합성 도메인 시도를 지도 근거에서 제외(LEDGER §7 진단) · trialEvidenceState unknown/synthetic 비근거화(§32) | 의심·제외 기록 → 확정 진단 금지의 품질 가드 테스트 증거가 한 곳에 결속돼 있지 않음. → 의심/제외 입력 반례 단위 테스트(진단 확정 0) 추가·통과 기록 |
| VG-L3-A2-01 | 어휘·문장·읽기·듣기 측정 계약 별도 정의 + R0 읽기 과제 통과 | PARTIAL | R0 읽기 과제 live(J02·B02 서버 채점→피드백) | 4 타입 측정 계약을 별도로 정의한 정본 문서/계약 테스트 미확인. → 타입별 측정 계약(입력·채점·숙달 산입) 한 문서 + 계약 테스트 |
| VG-L3-A2-02 | 강의·게임 없이 R0 과제 완결 + 재생과 연습 성과 분리 | PARTIAL | J02 읽기·퀴즈 완결(강의·게임 없음) live | 재생/학습 분리 이벤트 증거 없음. → 강의 재생 이벤트가 숙달/연습 지표에 산입되지 않음을 단위+dev 이벤트 조회로 확인 |
| VG-L3-A3-01 | 기존 학습과 다른 콘텐츠/문항 ID의 전이 과제 수행 · 종단 | PARTIAL | 격리 fixture 전이 1 PASS · G2 결속 RPC(지문 묶음 공유 금지) | 종단 dev live 없음 · 실제 Postgres 동시성 VALIDATION_MISSING. → A3와 같은 dev live 1회(전이 문항 ID ≠ 학습 문항 ID 재조회) |
| VG-L3-A3-02 | 평가 조건·불확실성 저장 · 과장 없이 표시 | PARTIAL | T-0085 표시 구분(current/stale/synthetic/unknown) 단위·RSC | 기준선/후속 결과·조건 저장의 dev 실데이터 검증 없음. → A3 live 실행 행에 조건·불확실성 컬럼 값 재조회 단언 |
| VG-L3-B2-02 | 오늘 할 일·완료·다음 행동·실패 복귀 명확 | PARTIAL | 지도 next-action 격리 Chromium 4/4(§416, 인증 Next+DB NOT_VERIFIED) · J05 live | 인증 화면 실패 복귀 live 없음. → B2와 같은 dashboard 러너에 실패 복귀 단계 포함 |
| VG-L3-C1-01 | R0 게시 자료의 원천·변형·적합성·버전 조회 가능 | PARTIAL | J07 자격·발행 행(qualification 9, 발행 13) · J01 Gold/분석 v5 | 표본 외 R0 게시물 조회 감사 없음. → C1과 같은 감사 |
| VG-L3-C1-02 | 미확인·부적격 자료 공개 불가 · 음성/양성 게이트 테스트 | PARTIAL | J08 위험 9권 비공개 · 교수 2문항 근거 없어 미발행 | 게이트 음성/양성 자동 테스트 결과 미결속 · 미확정 13권 공개 유지는 「미확인 공개 불가」와 긴장. → 게시 게이트 음성/양성 테스트 실행 기록 + 13권 판정(공개/비공개) 사용자 결정 |
| VG-L3-D1-01 | 핵심 여정 이벤트 안정 ID · 중복 생성 없음 | PARTIAL | B01 J03 「중복 적용 방지」 live · UNIQUE 제약(J02 vocabularies) | 전 여정 이벤트 ID 안정성/중복 0 DB 검증 없음. → D1과 같은 SQL 정합 검사 |
| VG-L3-D1-02 | QA·합성 데이터를 사용자 지표·효과 평가에서 제외 | PARTIAL | T-0084 account-cohort(관리자 KPI·retention·퍼널·영상) · T-0085 효과 표시 | /admin/knowledge/product 시도 요약 cohort 미적용(§31 남은 경로) · gen-db-stats 대조 테스트 없음. → 그 경로에 cohort 적용 + 테스트 |
| VG-L3-D2-01 | 핵심 E2E skip=0 · 실제 배포 후 smoke pass · 실행 ID | EXTERNAL | 로컬 live 러너(게이트 없으면 skip) · CI 39134594337 에서 e2e-shared-dev SKIPPED(§7) | 배포 없음. → 배포 승인 후 skip=0 E2E + 배포 smoke |
| VG-L3-D2-02 | 접근권한·데이터 처리·접근성 중대 결함 없음 · 역할 매트릭스 | PARTIAL | J09 RLS 16/16 · 교사 UI 8/8(`.vfc-runs/j09-rls-20261110`, `j09-2-ui-20261110`) | 전 역할 매트릭스·접근성 점검 기록 없음. → 역할×테이블 RLS 매트릭스 문서화 + R0 경로 axe 점검 1회 |

## 2. 출시 게이트

| 게이트 | 분류 | 증거 | 빠진 것 → 최소 마감 |
|---|---|---|---|
| R0-CORE-JOURNEY | EXTERNAL(+기술 PARTIAL) | 구간별 live(J02~J05·J08) · 종단 후보 `.vfc-runs/r0-full-journey-candidate-20261104/scope.proposed.json` = **PROPOSED, 결과 없음** | 종단 단일 run(익명→가입→읽기→연습→피드백→복습→미노출 전이→재평가→이력) 미실행 + 배포 없음. → dev에서 종단 1회(승인 필요) 후 배포 smoke |
| R0-CONTENT | PARTIAL | J01/J07/J08 권리·계보 | R0 공개 대상 전량 계보·권리 감사(위 C1) |
| R0-SECURITY | PARTIAL | J09 RLS 16/16 · anon trial-link 권한 검사(R5) | 전 역할 RLS/a11y 보고서(위 D2-02) |
| R0-DEPLOY | EXTERNAL | 없음(E02 EXTERNAL_PENDING) | 배포 승인·배포·skip 수 명시 CI·production smoke |
| R0-ANON-ACCOUNT | PARTIAL | `.vfc-runs/r0-trial-link-remaining-25c9862-20261105-r4/acceptance.r5-profile.json` = PASS_TECHNICAL_ACCEPTANCE_**REPRESENTATIVE_TRIAL_LINK_ONLY**(격리 프로세스 플래그, main 3000 활성화 NOT_PERFORMED) · 익명 렌더 쿠키 0(PASS_ANONYMOUS_RENDER) · r4 1차 FAIL(TIMEOUT) 보존 | main 기능 활성 상태의 연결·동의·데이터 이관 무결성 · 세션 고정 방지 검사 미증명. → 트리얼 링크 main 활성 + 동의/세션 고정 테스트 + dev live 1회 |
| PILOT-USABILITY | EXTERNAL | 실제 참가자 0(DB 통계 검증 외부 학습자 0) | 실사용자 동의·프로토콜 |
| RESEARCH-LEARNING | EXTERNAL | 없음 | 사전등록 설계·기준선/후속/지연/전이 데이터 |

## 3. 집계

| 분류 | 기준 20 | 게이트 5(PILOT·RESEARCH 제외) | 합 |
|---|---|---|---|
| MET | 1 | 0 | **1** |
| PARTIAL | 17 | 3 | 20 |
| NOT_MET | 0 | 0 | 0 |
| EXTERNAL | 2 | 2 | 4 |

**달성률 = MET / (20 + 5) = 1 / 25 = 4%.** (PILOT·RESEARCH 2개는 EXTERNAL로 분모 밖.)
해석: PARTIAL 대부분은 구간 live 증거가 있고 빠진 조항이 좁다 — 코드가 없어서가 아니라 종단·전량·특정 조항 증거가 없어서다.

## 4. 우선순위 갭(작은 작업 순으로 여러 기준을 닫는 것부터)

1. **dev 종단 live 1회(승인 필요)** — 익명→가입 연결→읽기→연습→피드백→복습→미노출 전이→재평가→이력. 닫는 대상: A3 · A3-01 · A3-02 · B2 · B2-02 · CORE-JOURNEY(기술 부분). 후보 패킷 `r0-full-journey-candidate-20261104` 재결속.
2. **불확실성 표지 구현** — 목표 계획·진단에 「원인 불확실」 상태 기록·표시 + 테스트 + B04 단언. 닫는 대상: A1 · A1-01.
3. **이벤트 정합 SQL 검사(읽기 전용) + cohort 남은 경로** — 중복 0·연결 ID·synthetic 제외. 닫는 대상: D1 · D1-01 · D1-02.
4. **R0 공개 대상 목록 고정 + 계보/권리 전량 감사 + 게시 게이트 음성/양성 테스트 + 번역서 13권 사용자 결정**. 닫는 대상: C1 · C1-01 · C1-02 · R0-CONTENT.
5. **역할 매트릭스 + axe 점검** — 닫는 대상: D2-02 · R0-SECURITY.
6. **측정 계약 문서·테스트(4 타입) + 재생/연습 분리 테스트** — 닫는 대상: A2-01 · A2-02.
7. **가드 반례 테스트(의심·제외 → 확정 진단 0)** — A1-02.
8. **트리얼 링크 main 활성 + 동의·세션 고정 테스트** — R0-ANON-ACCOUNT.
9. **배포(외부 승인)** — D2 · D2-01 · R0-DEPLOY · CORE-JOURNEY 최종.
10. PILOT · RESEARCH — 실제 참가자 확보(외부).

1~8을 끝내면 코드+dev 범위의 상한은 MET 21/25(84%) — 나머지 4개(D2 · D2-01 · R0-DEPLOY · R0-CORE-JOURNEY)는 배포가 필요하다.

## Cycle 2 재측정 (2026-11-12)

같은 25개 · 같은 판정 규칙(모든 조항 증거 = MET · 런타임/dev 데이터를 요구하는 조항에 단위 증거만 = PARTIAL · skip≠pass). 새 근거(main `0a636e77e`까지): [R0-EVENT-INTEGRITY](./R0-EVENT-INTEGRITY-20261112.md)(학습 원장 중복·고아 0 · funnel_events 동일 행 28 · 멱등 키 없음) · `lib/learning/measurement-contract.ts`+테스트(`79e6ec08a`) · `/admin/knowledge/product` cohort(`application-attempts.test.ts`) · `plan.ts causeOf`+`cause-uncertainty.test.ts` · `suspect-exclusion-guard.test.ts`(`fefebf9ee`, B04 live 단언 **미실행**) · [R0-RLS-MATRIX](./R0-RLS-MATRIX-20261112.md)(RLS off 0 · 위험 정책 0) · [R0-A11Y](./R0-A11Y-20261112.md)(axe 위반 0 · 수정 2 · `/text` 리더 SKIP).

| ID | Cycle 1 | Cycle 2 | 근거 · 남은 조항 |
|---|---|---|---|
| VG-L2-A1 | PARTIAL | PARTIAL | 불확실성 표지 구현·단위 PASS · B04 dev live 단언 미실행 |
| VG-L2-A2 | MET | **MET** | 변동 없음 |
| VG-L2-A3 | PARTIAL | PARTIAL | dev 미노출 재평가 live 없음 |
| VG-L2-B2 | PARTIAL | PARTIAL | dashboard 이력·다음 할 일 live 없음 |
| VG-L2-C1 | PARTIAL | PARTIAL | R0 공개 대상 전량 감사 없음 |
| VG-L2-D1 | PARTIAL | PARTIAL | 학습 원장 정합 PASS · funnel_events 중복 28행 · 멱등 키 없음(스키마 변경 필요) |
| VG-L2-D2 | EXTERNAL | EXTERNAL | 배포 없음 |
| VG-L3-A1-01 | PARTIAL | PARTIAL | A1과 같음(화면 표지 구현 · live 미실행) |
| VG-L3-A1-02 | PARTIAL | **MET** | 의심·제외 기록/비독립 시도만 → 엔진·As-Is 확정 진단 0 반례 테스트 · causeOf 분류 기록 |
| VG-L3-A2-01 | PARTIAL | **MET** | 4 타입 측정 계약(입력·채점·숙달 산입) 코드 정본+계약 테스트 · R0 읽기 과제 live(J02·B02) |
| VG-L3-A2-02 | PARTIAL | **MET** | 강의·게임 없이 J02 완결 live · 재생/노출 비산입을 실제 집계 코드(rating-mapper·dictation targets·activity-meaning)로 단언 |
| VG-L3-A3-01 | PARTIAL | PARTIAL | 전이 dev live 없음 |
| VG-L3-A3-02 | PARTIAL | PARTIAL | 조건·불확실성 저장 dev 행 검증 없음 |
| VG-L3-B2-02 | PARTIAL | PARTIAL | 인증 실패 복귀 live 없음 |
| VG-L3-C1-01 | PARTIAL | PARTIAL | 표본 외 조회 감사 없음 |
| VG-L3-C1-02 | PARTIAL | PARTIAL | 게이트 음성/양성 테스트 결속 없음 · 번역서 13권 미결 |
| VG-L3-D1-01 | PARTIAL | PARTIAL | 원장 안정 ID·중복 0 PASS · funnel_events 이벤트 ID 없음·중복 28 |
| VG-L3-D1-02 | PARTIAL | **MET** | T-0084 cohort + knowledge 목록·상세 cohort(verifiedOnly, 불가 시 「계산 불가」) 테스트 · gen-db-stats는 검증 외부 학습자만 실사용으로 셈 |
| VG-L3-D2-01 | EXTERNAL | EXTERNAL | 배포 없음 |
| VG-L3-D2-02 | PARTIAL | PARTIAL | RLS 매트릭스 PASS · axe 9/9 위반 0 · `/text` 리더 SKIP · 상호작용 뒤 상태 미측정 |
| R0-CORE-JOURNEY | EXTERNAL | EXTERNAL | 종단 run 없음 · 배포 없음 |
| R0-CONTENT | PARTIAL | PARTIAL | C1과 같음 |
| R0-SECURITY | PARTIAL | PARTIAL | D2-02와 같음(`/text` SKIP) |
| R0-DEPLOY | EXTERNAL | EXTERNAL | 배포 없음 |
| R0-ANON-ACCOUNT | PARTIAL | PARTIAL | main 활성·동의·세션 고정 미증명 |

### 집계

| 분류 | 기준 20 | 게이트 5 | 합 |
|---|---|---|---|
| MET | 5 | 0 | **5** |
| PARTIAL | 13 | 3 | 16 |
| NOT_MET | 0 | 0 | 0 |
| EXTERNAL | 2 | 2 | 4 |

**달성률 = 5 / 25 = 20%** · Cycle 1 대비 **+4(1/25 4% → 5/25 20%, +16%p)** — 새 MET: A1-02 · A2-01 · A2-02 · D1-02.

### 남은 갭

**(a) 코드만**
- `/text` 리더 axe 점검 경로(학습자 로그인 후 진입) 추가 · 상호작용 뒤 상태 1~2개 → D2-02 · R0-SECURITY(재실행은 읽기 전용).
- 게시 게이트 음성/양성 자동 테스트 작성·실행 기록 → C1-02(일부).
- R0 공개 대상 목록 고정 + 계보/권리 조회 감사 스크립트(읽기 전용 SQL) → C1 · C1-01 · R0-CONTENT(번역서 결정 제외).
- 트리얼 링크 동의·세션 고정 단위 테스트 → R0-ANON-ACCOUNT(일부).

**(b) dev DB 쓰기 승인(합성 계정 live run)**
- B04-J05 러너 재실행 1회(`assertCauseMarkers` 포함, 목표·계획 행 쓰기) → A1 · A1-01.
- dev 종단 1회(`r0-full-journey-candidate-20261104` 재결속: 익명→가입 연결→읽기→연습→피드백→복습→미노출 전이→재평가→/dashboard 이력·실패 복귀) — 합성 계정 1명의 세션·시도·영수증·재평가 행 → A3 · A3-01 · A3-02 · B2 · B2-02 · CORE-JOURNEY(기술).
- 트리얼 링크 main 3000 활성 + dev live 1회(익명 시도 → 가입 연결 이관 행) → R0-ANON-ACCOUNT.

**(c) 스키마/DB 변경 승인**
- `funnel_events` 멱등 키(`client_event_id` 컬럼 또는 `meta.event_id` + 부분 UNIQUE) + `record_funnel_event` 수용 · 기존 동일 행 28 처리(삭제 시 별도 명시 승인) → D1 · D1-01.

**(d) 외부(배포·실사용자·법률)**
- 배포 승인·배포·skip=0 E2E·production smoke → D2 · D2-01 · R0-DEPLOY · CORE-JOURNEY 최종 · A11Y/RLS 배포 재실행.
- PILOT-USABILITY · RESEARCH-LEARNING(분모 밖) — 실제 참가자·사전등록.

**(e) 사용자 결정**
- 번역서 권리 충돌 13권 공개/비공개 판정 → C1-02 · R0-CONTENT.
- R0 공개 대상 범위(목록) 확정 → C1 · C1-01.
- (c)의 funnel_events 중복 28행 정리 여부(삭제 vs 집계 제외).

코드+dev 승인 범위 상한은 Cycle 1과 같은 21/25(84%) — 배포 4개(D2 · D2-01 · R0-DEPLOY · CORE-JOURNEY)는 외부.

## Cycle 3 실행 기록 (2026-11-12 · 사용자 「권장안대로 전부 승인」)

- 결정 기록(권장안): 번역서 판정 충돌·판단 불가 13권 공개 유지(위험 신호 없음 · 권리 확정 아님) · R0 공개 범위 = 현 게시본 · funnel_events 중복 28행은 삭제하지 않고 집계에서만 제외.
- B04-J05 재실행 **6/6 PASS**(원인 불확실 단언 포함 · `.vfc-runs/b04-j05-20261112-044346`). 시도 4회 중 1·2회는 dev 서버 모듈 손상 · 네트워크 끊김, 3회는 러너 셀렉터(중첩 li) 결함 → 수정.
- SQL 전후: learner_workspace_plan +1(승인) · goal/version/task_done 0 · **funnel A +63 · B +6 — 4회 누적이 실행당 상한 30 을 넘음**(실행마다는 상한 안 · guardWrites 는 실행 단위). 사후 승인 아님, 사실 기록.
- dev 서버는 실행 뒤 종료(사용자 지침).

### Cycle 3 — R0 종단 실행 결과 (2026-11-12 · dev · 검증 계정)

| 단계 | 결과 | 증거 |
|---|---|---|
| 1 익명 체험 · 2 가입·안전한 상태 이관 | PASS | `.vfc-runs/r0-core-journey-run-20261112T053054`(새 계정 #2) |
| 3 읽기 · 4 연습 · 5 피드백 · 6 복습(지난 응답 → 영수증 재조회) | PASS | `-20261112T053808`(재사용 로그인, 가입 0) |
| 7 미노출 전이(두 번째 글 열기 → 연습) · 9 이력 | PASS | `-20261112T054704`(7부터 재개) |
| 8 재평가 | **SKIP**(새 계정용 재평가 화면 미정 — PASS 아님) | — |

- 결과: 9단계 중 8 PASS · 1 SKIP → R0-CORE-JOURNEY 기술 부분 **PARTIAL**(재평가 화면 결정 필요).
- 쓰기(SQL): 검증 계정 2(#1 은 비밀번호 미보관으로 재사용 불가 · 사용자 승인) · article_practice_receipt 6 · csat_item_attempts 6(상한 4 → +2 승인) · fit_trial_claims 2. 정리 삭제 SQL 은 별도 승인.
- 발견·수정: 기사 연습 0편 회귀(11-11 태그 일괄 갱신이 적격 신선도 무효화) → 4편 재판정 적용 · 러너 결함 5건(가입 필수 입력 · 복습 경로 · 로그인 하이드레이션 · 읽기 선행 · 서버 액션 상한).

## Cycle 3 재측정 (2026-11-12)

같은 25개 · 같은 판정 규칙(모든 조항 증거 = MET · SKIP≠PASS · 합성/dev 는 기술 기준에만). 새 근거: B04-J05 6/6 원인 표지 단언(`.vfc-runs/b04-j05-20261112-044346`) · R0 종단 8/9 PASS + 8 재평가 SKIP(`r0-core-journey-run-20261112T053054/053808/054704`, ⑦ 은 두 번째 글 id ≠ ③ 글 id 를 단언) · funnel_events `client_event_id` 멱등 키 적용(20261112120000 · 중복 뷰가 28행을 접음 · 요약은 중복 제거 뷰 사용) · 적격 입력 지문 신선도 적용([article-eligibility-refresh](./article-eligibility-refresh-20261112.md)) · 기사 연습 0편 회귀 수정 · 게시 게이트 음성/양성 테스트 16 · [R0-CONTENT-AUDIT](./R0-CONTENT-AUDIT-20261112.md)(단어 세트 10,857 · 도서 271 계보 필드 누락) · [R0-RLS-MATRIX](./R0-RLS-MATRIX-20261112.md) · 번역서 권리 결정(13권 공개 유지 · 권리 확정 아님) · [R0-A11Y](./R0-A11Y-20261112.md) Cycle 3.

| ID | Cycle 2 | Cycle 3 | 근거 · 남은 조항 |
|---|---|---|---|
| VG-L2-A1 | PARTIAL | **MET** | 불확실성 표지 단위 + B04 dev live 6/6(원인 표지 단언) |
| VG-L2-A2 | MET | **MET** | 변동 없음 |
| VG-L2-A3 | PARTIAL | PARTIAL | 종단 ⑧ 재평가 SKIP(새 계정용 재평가 화면 미정) |
| VG-L2-B2 | PARTIAL | PARTIAL | ⑨ 이력은 `/practice` 「지난 응답/기록」 텍스트만 · 모듈 간 다음 할 일 일관성·/dashboard 단언 없음 |
| VG-L2-C1 | PARTIAL | PARTIAL | 전량 감사 실행됨 — 단어 세트 10,857 · 도서 271 계보 필드 누락(감사가 갭을 확인) |
| VG-L2-D1 | PARTIAL | **MET** | 원장 정합 + funnel 멱등 키 적용 · 기존 28행은 중복 제거 뷰로 집계 제외(사용자 결정) |
| VG-L2-D2 | EXTERNAL | EXTERNAL | 배포 없음 |
| VG-L3-A1-01 | PARTIAL | **MET** | A1 과 같음(목표 → 첫 과제 + 원인 불확실 live 단언) |
| VG-L3-A1-02 | MET | **MET** | 변동 없음 |
| VG-L3-A2-01 | MET | **MET** | 변동 없음 |
| VG-L3-A2-02 | MET | **MET** | 변동 없음 |
| VG-L3-A3-01 | PARTIAL | **MET** | 종단 ⑦ 미노출 전이 live — 전이 글 id ≠ 학습 글 id 단언 · 연습 영수증 재조회 |
| VG-L3-A3-02 | PARTIAL | PARTIAL | 평가 조건·불확실성 저장 dev 행 재조회 없음(재평가 SKIP) |
| VG-L3-B2-02 | PARTIAL | PARTIAL | 인증 실패 복귀 live 없음 |
| VG-L3-C1-01 | PARTIAL | PARTIAL | C1 과 같음(계보 필드 누락) |
| VG-L3-C1-02 | PARTIAL | PARTIAL | 게이트 음성/양성 16 PASS · 번역서 13권은 「권리 확정 아님」 상태로 공개 유지 — 「미확인 공개 불가」와 문자상 충돌 |
| VG-L3-D1-01 | PARTIAL | **MET** | 원장 안정 ID + funnel `client_event_id` · 중복 제거 뷰 |
| VG-L3-D1-02 | MET | **MET** | 변동 없음 |
| VG-L3-D2-01 | EXTERNAL | EXTERNAL | 배포 없음 |
| VG-L3-D2-02 | PARTIAL | PARTIAL | RLS 매트릭스 PASS · `/text` 재측정 통과 보고가 있으나 R0-A11Y Cycle 3 표는 「재측정 대기」, 실행 폴더 미기록 → 기록 결속 시 MET |
| R0-CORE-JOURNEY | EXTERNAL | EXTERNAL(기술 PARTIAL) | 8/9 PASS · ⑧ SKIP · 배포 없음 |
| R0-CONTENT | PARTIAL | PARTIAL | C1 · C1-02 와 같음 |
| R0-SECURITY | PARTIAL | PARTIAL | D2-02 와 같음 |
| R0-DEPLOY | EXTERNAL | EXTERNAL | 배포 없음 |
| R0-ANON-ACCOUNT | PARTIAL | PARTIAL | 종단 ② 에서 플래그 활성 fit 체험 → 가입 연결 live(fit_trial_claims 2) · 동의·세션 고정 방지 검사 증거 없음 |

### 집계

| 분류 | 기준 20 | 게이트 5 | 합 |
|---|---|---|---|
| MET | 10 | 0 | **10** |
| PARTIAL | 8 | 3 | 11 |
| NOT_MET | 0 | 0 | 0 |
| EXTERNAL | 2 | 2 | 4 |

**달성률 = 10 / 25 = 40%** · Cycle 2 대비 **+5(5/25 20% → 10/25 40%, +20%p)** — 새 MET: A1 · A1-01 · A3-01 · D1 · D1-01.

### 남은 갭

**(a) 코드만**
- R0-A11Y Cycle 3 재측정 결과(`/text` 포함 serious/critical 0)를 문서 표·실행 폴더에 결속 → D2-02 · R0-SECURITY.
- 트리얼 링크 동의·세션 고정 방지 테스트 → R0-ANON-ACCOUNT.
- 종단 ⑨ 에 /dashboard 다음 할 일·이력 일관성 단언 + 인증 실패 복귀 단계 추가 → B2 · B2-02.
- 새 계정용 재평가 화면/경로 구현(결정 후) + ⑧ 단언(조건·불확실성 행) → A3 · A3-02 · CORE-JOURNEY 기술.

**(b) dev DB 쓰기 승인**
- 위 러너 보강 후 종단 ⑧·⑨ 재실행(합성 계정 시도·재평가 행) → A3 · A3-02 · B2 · B2-02.
- 계보 백필(단어 세트 `source_run_id`/`source_attributions` · 도서 `source_fetched_at`) → C1 · C1-01 · R0-CONTENT.
- 종단 검증 계정·영수증 정리 삭제(별도 명시 승인).

**(c) 스키마 승인**
- 도서 본문 해시(개정 근거) 컬럼 — 계보 정의를 유지할 경우 → C1-01.

**(d) 외부**
- 배포·skip=0 E2E·production smoke → D2 · D2-01 · R0-DEPLOY · CORE-JOURNEY 최종. PILOT · RESEARCH(분모 밖).
- 번역서 13권 권리 확정(권리자 확인) → C1-02 완전 충족.

**(e) 사용자 결정**
- 새 계정용 재평가 화면 정의 → A3 · A3-02.
- 단어 세트 계보 정의(세트 단위 백필 vs 단어 단위 audit chain 인정) → C1 · C1-01.
- 13권 「확정 전 공개 유지」를 C1-02 충족으로 볼지(현재 판정: 아님).

코드+dev 승인 범위 상한은 21/25(84%) 그대로 — 배포 4개는 외부.

### Cycle 4 — R0 종단 ⑧·⑨ 결과 (2026-11-12 · 같은 검증 계정 재사용)

| 단계 | 결과 | 증거 |
|---|---|---|
| 2b 기준선 어휘 진단 | 저장됨(결과·스냅숏 각 1) — 러너가 결과 화면 직행 흐름을 못 따라가 그 실행은 FAIL 기록 | `-20261112T063126` |
| 8 재평가(같은 진단 재응시 → /diagnostic/history: 항목 ≥2 · 최신이 기준선 참조 · delta 0 표시) | **PASS** | 후속 저장 `-063249` · 화면 대조 `-063444` |
| 9 이력(대시보드 최근 → 연습 기사 링크 · 쿠키 만료 → /login?next=/dashboard → 재로그인 복귀) | **PASS** | `-063444` |
| 접근성 재측정(evidence.json) | **1 passed** | `.vfc-runs/r0-a11y-learner-routes-20261112T063715` |

- 종단 9단계 전부 PASS 증거 확보(분할 실행: ①② `053054` · ③~⑥ `053808` · ⑦⑨ `054704` · ⑧⑨ `063444`). 같은 계정 #2, 가입은 1회.
- 쓰기(SQL): user_diagnostic_results 2 · user_level_snapshots 2(두 번째가 첫째를 previous 로 참조) — 승인 상한 2 안. 재평가가 재는 능력은 어휘(부분 충족 한계는 R0-REASSESSMENT-CHOICE 에 기록).
- 러너 결함 수정: 진단 결과 직행 흐름 · 존재하지 않는 ev.fact 호출 · 재개 실행의 연습 기사 id 전달 · 후속 진단 재응시 방지.

### Cycle 4 — 데이터 적용 (2026-11-12 · 사용자 승인)

- 계보 백필: 도서 세트 10,523 · 지문 세트 279 · themed 6 의 `source_attributions` · 도서 271권 `curation_metadata.lineage.revision_hash`(장 해시 결합) — 예상과 일치, 표식 `lineage_backfill=20261112`(롤백 대상). 도출 불가는 그대로: 세트 `source_run_id` · 블루프린트 세트 49 · 도서 `source_fetched_at`.
- 적격 재판정 1,394행(정본 도구 · 14배치 changed=verified · 건너뜀 0 · before 백업) — 계획상 usable 1,293 · blocked 101(전이 26).
- 검증 계정 2개 정리 삭제(사용자 승인 「⑧ 뒤 삭제」 · SQL 7d8794e8… · 표별 행 수 검증 통과 · 잔여 0). 트라이얼 기록 2행은 연결만 해제.
- C1-02 보강: 저작 문항 최종 공급 게이트 PGlite 11건(인계 세션 hermes-ai-organization-d4 · Codex 독립 검토 PASS). 알림: 대체된 ref 제외는 TS 재고 계층에만 있고 SQL 공급 함수를 직접 부르면 승인된 대체 ref 도 공급될 수 있음 — 현재 v4.2 teach-1 은 미승인이라 노출 없음(후속 이중 방어 후보).

## Cycle 4 재측정 (2026-11-12)

같은 25개 · 같은 판정 규칙(모든 조항 증거 = MET · SKIP≠PASS · 합성/dev 는 기술 기준에만). **분할 실행 판단**: 같은 계정 #2(가입 1회)로 ①~⑨ 각 단계가 각각 PASS 증거를 가지므로(`053054` · `053808` · `054704` · `063249`/`063444`) 종단 기술 증거로 인정한다. 단 한 번의 연속 실행은 아니며, 배포 환경 실행을 대체하지 않는다.

| ID | Cycle 3 | Cycle 4 | 근거 · 남은 조항 |
|---|---|---|---|
| VG-L2-A1 | MET | **MET** | 변동 없음 |
| VG-L2-A2 | MET | **MET** | 변동 없음 |
| VG-L2-A3 | PARTIAL | PARTIAL | ⑧ 재평가 PASS(기준선 연결·delta 표시)이나 구성개념이 어휘 — 연습한 글 독해 능력의 재평가가 아님([R0-REASSESSMENT-CHOICE](./R0-REASSESSMENT-CHOICE-20261112.md) 부분 충족 한계) |
| VG-L2-B2 | PARTIAL | **MET** | ⑨ /dashboard 최근 → 연습 기사 링크 · /diagnostic/history 기준선 연결 live |
| VG-L2-C1 | PARTIAL | PARTIAL | 백필 적용(세트 10,523/279/6 · 도서 271 revision_hash) · `source_run_id` · 블루프린트 세트 49 · 도서 `source_fetched_at` 도출 불가 |
| VG-L2-D1 | MET | **MET** | 변동 없음 |
| VG-L2-D2 | EXTERNAL | EXTERNAL | 배포 없음 |
| VG-L3-A1-01 | MET | **MET** | 변동 없음 |
| VG-L3-A1-02 | MET | **MET** | 변동 없음 |
| VG-L3-A2-01 | MET | **MET** | 변동 없음 |
| VG-L3-A2-02 | MET | **MET** | 변동 없음 |
| VG-L3-A3-01 | MET | **MET** | 변동 없음 |
| VG-L3-A3-02 | PARTIAL | **MET** | 기준선/후속/조건/불확실성 저장·표시 — user_diagnostic_results 2 · snapshot previous 참조 · history 화면 대조(`063444`) |
| VG-L3-B2-02 | PARTIAL | **MET** | 쿠키 만료 → /login?next=/dashboard → 재로그인 복귀 live PASS |
| VG-L3-C1-01 | PARTIAL | PARTIAL | C1 과 같음 |
| VG-L3-C1-02 | PARTIAL | PARTIAL | 게이트 16 + 저작 공급 게이트 PGlite 11 PASS · 13권 예외는 C1-02 충족으로 세지 않음(기록대로) · SQL 공급 함수 직접 호출 시 대체 ref 이중 방어 부재(현재 노출 없음) |
| VG-L3-D1-01 | MET | **MET** | 변동 없음 |
| VG-L3-D1-02 | MET | **MET** | 변동 없음 |
| VG-L3-D2-01 | EXTERNAL | EXTERNAL | 배포 없음 |
| VG-L3-D2-02 | PARTIAL | **MET** | RLS 매트릭스 + a11y 재측정 evidence 폴더 `.vfc-runs/r0-a11y-learner-routes-20261112T063715`(serious/critical 0) · 공개 도서 낱말 패널 SKIP 은 통과로 세지 않으나 해당 경로는 토큰 부재로 상태 자체가 없음 |
| R0-CORE-JOURNEY | EXTERNAL(기술 PARTIAL) | EXTERNAL(기술 MET) | 9/9 PASS(분할) · 배포 없음 |
| R0-CONTENT | PARTIAL | PARTIAL | C1 · C1-01 · C1-02 와 같음 |
| R0-SECURITY | PARTIAL | **MET** | D2-02 와 같음 |
| R0-DEPLOY | EXTERNAL | EXTERNAL | 배포 없음 |
| R0-ANON-ACCOUNT | PARTIAL | **MET** | 필수 증거 ①②③ 모두 테스트 존재 — [R0-ANON-ACCOUNT-EVIDENCE](./R0-ANON-ACCOUNT-EVIDENCE-20261112.md) 178 PASS + live ② · 세션 고정·타 계정 공격 live 재현은 없음(LIVE_UNVERIFIED, 정본 요구는 test/check) |

### 집계

| 분류 | 기준 20 | 게이트 5 | 합 |
|---|---|---|---|
| MET | 14 | 2 | **16** |
| PARTIAL | 4 | 1 | 5 |
| NOT_MET | 0 | 0 | 0 |
| EXTERNAL | 2 | 2 | 4 |

**달성률 = 16 / 25 = 64%** · Cycle 3 대비 **+6(10/25 40% → 16/25 64%, +24%p)** — 새 MET: B2 · A3-02 · B2-02 · D2-02 · R0-SECURITY · R0-ANON-ACCOUNT.

### 남은 갭

**(a) 코드만**
- 「기준선 대비」 글 연습 재평가 카드(읽기 전용 · 새 표 없음 — REASSESSMENT-CHOICE §대안) + 종단 단언 → A3(사용자 결정 후).
- 저작 문항 SQL 공급 함수에 대체 ref 제외 이중 방어 → C1-02 보강(현재 노출 없음).

**(b) dev DB 쓰기 승인**
- (a) 카드 추가 후 종단 재실행 시 합성 계정·시도 행 → A3.
- 도출 가능한 범위의 계보 재수집(도서 `source_fetched_at` 재조회 등, 정의 확정 시) → C1 · C1-01.

**(c) 스키마 승인**
- 세트 `source_run_id` 를 남길 수집 실행 표/컬럼(계보 정의를 유지할 경우) → C1 · C1-01 · R0-CONTENT.

**(d) 외부**
- 배포·skip=0 E2E·production smoke → D2 · D2-01 · R0-DEPLOY · R0-CORE-JOURNEY. PILOT · RESEARCH(분모 밖).
- 번역서 13권 권리 확정 → C1-02.

**(e) 사용자 결정**
- 어휘 재평가를 A3 충족으로 인정할지, 글 연습 재평가 카드를 추가할지.
- 도출 불가 계보(`source_run_id` · 블루프린트 49 · `source_fetched_at`)를 「도출 불가 표식」으로 인정할지 → C1 · C1-01 · R0-CONTENT.

코드+dev 승인 범위 상한은 21/25(84%) 그대로 — 배포 4개는 외부(C1-02 는 권리 확정 없이 13권 비공개 결정 시에만 코드 범위).

### Cycle 5 — 글 연습 재평가 카드 실환경(2026-11-12 · 새 검증 계정 #3 · 사용자 일괄 승인)

- 새 계정 1회 가입으로 종단 재실행: ①② · 2b 기준선 PASS(`-070632`) → ③~⑥ PASS(`-070805`, 재사용) → ⑦ · ⑧ 재평가 · **8b 글 연습 기준선 대비 카드** · ⑨ PASS(`-071019`).
- 카드 표시: 기준선(첫 글 267ef969…) 1/2 vs 처음 보는 글(9c168596…) 0/2 · 불확실성 「근거 부족」(문항 <5) — 수치 단정 없음.
- 러너 보정: 목표 열기 단추 하이드레이션 대기 · 전체 실행 서버 액션 상한 실측 반영(14, 행은 표 상한·SQL 로 지킴).
- 쓰기(SQL): 영수증 4 · 시도 4 · 진단 2 · 스냅숏 2 — 상한 안. 실행 후 계정 #3 정리 삭제(표별 행 수 검증 통과 · 잔여 0).

### Cycle 5 — DB 적용 (2026-11-12 · 사용자 승인)

- 대체 문항 이중 방어 마이그레이션 20261112140000(SHA 81ff22db…): `authored_item_supersession`(teach-1 → teach-1-v43) + `workspace_delivery_record` 바깥 래퍼가 대체 ref 공급 거부(적용 전 운영 바깥 래퍼 = dcp_admission 확인). PGlite 12/12.
- 계보 「도출 불가」 표식(SQL 09833542…): 세트 source_run_id 11,311 · 블루프린트 source_attributions 49(추적 0 · 생성 정보 traced_generation 보존) · 도서 source_fetched_at 363 — 예상과 일치, 값 지어냄 0, 표식 행만 롤백 가능.
- 전방 기록 강제 마이그레이션 20261112150000(SHA 4b4e7723…): 공개 전환 시 계보 없으면 차단(세트 run_ref/source_run_id · 도서 source_fetched_at) + 두 발행 RPC 가 run_ref·source_attributions 기록. 생산자 스크립트·컴포저 갱신. PGlite·단위 18/18(main).

## Cycle 5 재측정 (2026-11-12)

같은 25개 · 같은 판정 규칙(모든 조항 증거 = MET · SKIP≠PASS · 합성/dev 는 기술 기준에만 · 「도출 불가 표식」 행은 정본 문구가 문서화된 공백을 명시적으로 허용할 때만 MET).

### 정본 문구 판독(봉인 `GOAL_ACCEPTANCE_CRITERIA.json` 원문 인용)

- VG-L2-A3-AC1 「미노출 과제와 비교 가능한 재평가를 실행한다」 · 증거 「신규 과제 ID·평가 조건·결과」 → 8b 카드가 처음 보는 글 ID(9c168596…)·기준선 글(267ef969…)·조건(문항 수 · 불확실성 「근거 부족」)·결과(1/2 vs 0/2)를 저장·표시. 조항 전부 충족.
- VG-L2-C1-AC1 「배포 자료의 계보와 공개 판정이 존재한다」 · 증거 「권한·출처·변환·검수 기록」 → 기록이 **존재**해야 한다. 표식은 「값이 없음」의 기록이지 출처·권한 기록이 아니다.
- VG-L3-C1-01-AC1 「R0 게시 대상 자료의 원천·변형·적합성·버전을 조회 가능하다」 → 세트 10,857 의 원천(run)·도서 271 의 수집 시각은 조회 불가 사유만 조회된다.
- VG-L3-C1-02-AC1 「미확인 또는 부적격 자료는 공개할 수 없다」 · 증거 「권한 상태 및 게시 로그」 → 예외(사용자 결정)를 허용하는 문구 없음.
- R0-CONTENT 「학습자에게 제공하는 샘플 자료의 권한, 출처, QA 확인」 · 증거 「content lineage」·「rights assessment」.
- **판단**: 어느 문구도 「문서화된 공백」·「도출 불가」·「사용자 결정 예외」를 허용하지 않는다(정본 전체에 그런 허용 문구 없음). 따라서 `complete_documented_gap` 은 MET 로 세지 않고, 13권 예외도 C1-02 충족이 아니다.

### §6-2 감사 재실행(read-only, Supabase MCP · 2026-11-12)

| 클래스 | 노출 | complete | complete_documented_gap | missing | 표식 축 |
|---|---:|---:|---:|---:|---|
| 1 도서 | 303 | 32 | 271 | 0 | 수집 시각 271 |
| 2 단어 세트 | 10,857 | 0 | 10,857 | 0 | 출처 10,857 · 권리 49 |
| 3 저작 문항 | 8 | 8 | 0 | 0 | — |
| 4 기출 문항 | 224,608 | 224,561 | 0 | 47 | — (`content_hash` 누락 지문에 매달린 문항) |
| 5 연습 지문 | 10,774 | 10,771 | 0 | 3 | — (`content_hash` 누락 3) |

기대값(도서 32/271/0 · 세트 0/10,857/0 · 지문 missing 3)과 일치. 지문 노출 수는 §6-3 예측 9,645 → 10,774(적격 판정 증가) — missing 은 같은 3.

### 판정

| ID | Cycle 4 | Cycle 5 | 근거 · 남은 조항 |
|---|---|---|---|
| VG-L2-A1 · A2 · B2 · D1 | MET | **MET** | 변동 없음 |
| VG-L2-A3 | PARTIAL | **MET** | 8b 글 연습 기준선 대비 미노출 글 재평가 live PASS(`.vfc-runs/r0-core-journey-run-20261112T071019`) + 어휘 재평가 ⑧ |
| VG-L2-C1 | PARTIAL | PARTIAL | 출처 기록 없음 10,857 세트(표식) · 권리 기록 없음 49 · 지문 개정 3 |
| VG-L2-D2 | EXTERNAL | EXTERNAL | 배포 없음 |
| VG-L3-A1-01 · A1-02 · A2-01 · A2-02 · A3-01 · A3-02 · B2-02 · D1-01 · D1-02 · D2-02 | MET | **MET** | 변동 없음 |
| VG-L3-C1-01 | PARTIAL | PARTIAL | 원천·버전 조회 불가 행 = 표식 11,128(세트 10,857 · 도서 271) + missing 50(지문 3 · 문항 47) |
| VG-L3-C1-02 | PARTIAL | PARTIAL | 대체 ref 이중 방어 · 전방 기록 강제 · 게이트 테스트로 **신규** 공개 차단은 갖춤. 기존 공개 중 권리 미확인 49 세트 · 번역서 13권 예외가 남음 |
| VG-L3-D2-01 | EXTERNAL | EXTERNAL | 배포 없음 |
| R0-CORE-JOURNEY | EXTERNAL(기술 MET) | EXTERNAL(기술 MET) | 계정 #3 재실행 포함 · 배포 없음 |
| R0-CONTENT | PARTIAL | PARTIAL | C1 · C1-01 · C1-02 와 같음 |
| R0-SECURITY · R0-ANON-ACCOUNT | MET | **MET** | 변동 없음 |
| R0-DEPLOY | EXTERNAL | EXTERNAL | 배포 없음 |

### 집계

| 분류 | 기준 20 | 게이트 5 | 합 |
|---|---|---|---|
| MET | 15 | 2 | **17** |
| PARTIAL | 3 | 1 | 4 |
| NOT_MET | 0 | 0 | 0 |
| EXTERNAL | 2 | 2 | 4 |

**달성률 = 17 / 25 = 68%** · Cycle 4 대비 **+1(16/25 64% → 17/25 68%, +4%p)** — 새 MET: VG-L2-A3.

### 남은 갭

**(a) 코드만**
- 없음(남은 PARTIAL 4개는 모두 데이터·권리·정본 판독 문제).

**(b) dev DB 쓰기 승인**
- 지문 3건 `content_hash` 채움(→ 기출 문항 47 해소) → C1 · C1-01 · R0-CONTENT.
- 권리 기록이 없는 블루프린트 세트 49 비공개 전환(또는 권리 기록 확보) → C1 · C1-02.
- 수집 시각 재수집이 가능한 도서 271 재조회 → C1-01.

**(c) 스키마 승인**
- 없음(전방 기록 강제 적용 완료). 기존 세트 10,857 의 원천은 스키마로 복구 불가 — 재생성/재발행만 가능.

**(d) 외부**
- 배포·skip=0 E2E·production smoke → D2 · D2-01 · R0-DEPLOY · R0-CORE-JOURNEY. PILOT · RESEARCH(분모 밖).
- 번역서 13권 권리 확정 → C1-02.

**(e) 사용자 결정**
- 정본(봉인)이 「도출 불가 표식」·「사용자 결정 예외」를 허용하지 않으므로, ① 정본 개정 경로로 문서화된 공백 허용을 넣을지, ② 표식 세트 10,857 을 계보 있는 재발행으로 교체할지(또는 R0 노출에서 제외), ③ 13권을 비공개할지.

코드+dev 승인 상한: 지문 3·세트 49·13권 비공개까지 해도 세트 10,857 출처 공백 때문에 C1 · C1-01 · R0-CONTENT 는 (e) 결정 없이 닫히지 않는다 → 상한 18/25(C1-02 만 추가, 72%).

### Cycle 6 — C1-02 적용 (2026-11-12 · 사용자 승인 「둘 다 비공개」)

- 번역서 13권(권리 미확정 예외) published→ready + 파생 도서 단어장 1,001 비공개 · 권리 기록 없는 블루프린트 단어장 49 비공개 — 한 트랜잭션 행 수 검증 통과(1,050 · 13). 삭제 0. 학습자 개인 사본(texts)은 유지.
- 표식: `curation_query.c102_unpublished` / `curation_metadata.c102_unpublished` = '20261112:…'. 되돌리기:
  `UPDATE shared_word_sets SET is_published=true, curation_query=curation_query-'c102_unpublished' WHERE curation_query ? 'c102_unpublished';`
  `UPDATE library_books SET status='published', curation_metadata=curation_metadata-'c102_unpublished' WHERE curation_metadata ? 'c102_unpublished';`(published 전환 시 단어장 게시 트리거·전방 계보 검사 작동)
- 참고: 「Twenty Years After」(J02 실환경 증거 책)도 이번 비공개 대상 — J02 증거는 보존, 새 학습자는 이 책을 받을 수 없음.

### Cycle 6 — 계보 재결속 · 검토 수정 적용 (2026-11-12 · 사용자 승인)

- 계보 재결속(SQL 5f5a138d…): 현재 단어 목록이 생산자 함수의 오늘 선택과 정확히 같은 세트만 run_ref 결속 — 도서 5,515 / 불일치 4,007 · 지문 106 / 173. 무결성 검사 0/0. 공개 지문 3편 content_hash 채움(sha256). 단어 내용 변경 0. 불일치 세트는 표식 유지(재생산 시 학습자 단어 변경 → 별도 결정).
- Codex 검토 F1~F8 수정 마이그레이션 20261112160000(SHA 8a55fcfa…): anon/authenticated TRUNCATE 회수(잔여 0), funnel_events·적격 캐시 직접 쓰기 회수(읽기·RPC 유지 확인), 계보 예외를 기존 표식 행으로 한정·표식 동결, 빈 단어장 차단, dedup 뷰·함수 경로·임시 테이블 한정. PGlite 10 + 기존 17 통과.

## Cycle 6 재측정 (2026-11-12)

같은 25개 · Cycle 5 와 같은 판정 규칙(`complete_documented_gap` 은 MET 아님 — 정본에 「문서화된 공백」·「도출 불가」·「사용자 결정 예외」 허용 문구 없음). 근거: C1-02 비공개 적용 · 계보 재결속 · 검토 수정 마이그레이션 `20261112160000` · v4.2 AI 검수 영수증(`docs/implementation/learning-outcomes-20261021/evidence/2a-ai-review/authored-v42-ai-review.json`) · `R0-DEPLOY-READINESS-20261112.md`(배포 안 됨).

정본 판독(Cycle 5 인용 유지): VG-L3-C1-02-AC1 「미확인 또는 부적격 자료는 공개할 수 없다」 · VG-L3-C1-01-AC1 「R0 게시 대상 자료의 원천·변형·적합성·버전을 조회 가능하다」 · VG-L2-C1-AC1 「배포 자료의 계보와 공개 판정이 존재한다」.

### §6-2 감사 재실행(read-only, Supabase MCP · 2026-11-12)

| 클래스 | 노출 | complete | complete_documented_gap | missing | 표식 축 | Cycle 5 대비 |
|---|---:|---:|---:|---:|---|---|
| 1 도서 | 290 | 29 | 261 | 0 | 수집 시각 261 | 303→290(13권 비공개) |
| 2 단어 세트 | 9,807 | 5,621 | 4,186 | 0 | 출처(run_ref 없음) 4,186 · 권리 0 | 10,857→9,807(1,050 비공개) · complete 0→5,621 |
| 3 저작 문항 | 8 | 8 | 0 | 0 | — | 같음 |
| 4 기출 문항 | 224,561 | 224,561 | 0 | 0 | — | missing 47→0 |
| 5 연습 지문 | 10,774 | 10,774 | 0 | 0 | — | missing 3→0(content_hash 채움) |

### 판정

| ID | Cycle 5 | Cycle 6 | 근거 · 남은 조항 |
|---|---|---|---|
| VG-L2-A1 · A2 · A3 · B2 · D1 | MET | **MET** | 변동 없음 |
| VG-L2-C1 | PARTIAL | PARTIAL | 공개 세트 4,186 출처 기록 없음(표식) · 도서 261 수집 시각 없음(표식) |
| VG-L2-D2 | EXTERNAL | EXTERNAL | 배포 없음 |
| VG-L3-A1-01 · A1-02 · A2-01 · A2-02 · A3-01 · A3-02 · B2-02 · D1-01 · D1-02 · D2-02 | MET | **MET** | 변동 없음 |
| VG-L3-C1-01 | PARTIAL | PARTIAL | 원천·버전 조회 불가 = 표식 4,447(세트 4,186 · 도서 261) · missing 0 |
| VG-L3-C1-02 | PARTIAL | **MET** | 공개 중 권리 미확인 0(세트 권리 공백 49→0 · 번역서 13권 비공개) + 신규 공개 차단(대체 ref 이중 방어 · 전방 기록 강제 · 계보 예외를 기존 표식 행으로 한정·동결 `20261112160000`). 권리 상태·게시 로그 = `c102_unpublished` 표식 |
| VG-L3-D2-01 | EXTERNAL | EXTERNAL | 배포 없음 |
| R0-CORE-JOURNEY | EXTERNAL(기술 MET) | EXTERNAL(기술 MET) | 배포 없음(준비 문서만) |
| R0-CONTENT | PARTIAL | PARTIAL | 권리·QA 는 충족, 출처(lineage) 공백 4,447 |
| R0-SECURITY · R0-ANON-ACCOUNT | MET | **MET** | TRUNCATE 회수·직접 쓰기 회수로 보강 |
| R0-DEPLOY | EXTERNAL | EXTERNAL | `R0-DEPLOY-READINESS-20261112.md` 작성, 미배포 |

### 집계

| 분류 | 기준 20 | 게이트 5 | 합 |
|---|---|---|---|
| MET | 16 | 2 | **18** |
| PARTIAL | 2 | 1 | 3 |
| NOT_MET | 0 | 0 | 0 |
| EXTERNAL | 2 | 2 | 4 |

**달성률 = 18 / 25 = 72%** · Cycle 5 대비 **+1(17/25 68% → 18/25 72%, +4%p)** — 새 MET: VG-L3-C1-02.

### 남은 갭

**(a) 코드만** — 없음.

**(b) dev DB 쓰기 승인**
- 도서 261권 `source_fetched_at` 재수집(가능한 원천만) → C1 · C1-01 · R0-CONTENT.

**(c) 스키마 승인** — 없음.

**(d) 외부**
- 배포·skip=0 E2E·production smoke → D2 · D2-01 · R0-DEPLOY · R0-CORE-JOURNEY(4개). PILOT · RESEARCH 분모 밖.

**(e) 사용자 결정**
- 공개 단어 세트 **4,186** 에 run_ref 없음(도서 불일치 4,007 · 지문 불일치 67 · 기타 112): ① 재생산(학습자 단어 변경) ② R0 노출 제외(비공개) ③ 정본 개정 경로로 문서화된 공백 허용 — 중 택1. 도서 261 수집 시각도 재수집 불가분은 같은 선택.
- 상한: (b)+(e) 해소 시 C1 · C1-01 · R0-CONTENT → 21/25(84%), 나머지 4개는 배포(외부).

### Cycle 7 — 단어장 재생산 · 도서 재수집 기록 적용 (2026-11-12 · 사용자 승인)

- 도서 재수집 대조(SQL 869b8f80… 동일 논리, 값 1회 목록): match_all 211권 source_fetched_at 기록 · 표식 제거, 백업 `_book_refetch_20261112_backup` 211. partial 43 · mismatch 7 은 표식 유지(재가공 결정 필요).
- 단어장 재생산(SQL ff4e808c… 배치 블록): 새 버전 4,119(도서 4,000 · 지문 119, 전부 run_ref·출처) / 옛 판 비공개 4,119(superseded 표식, 삭제 0) · 구독 이전 88 · 충돌 0 · 옛 판 잔류 구독 0 · 지문 재생산 불가 54 비공개(구독 1 유지) · 도서 빈 선택 7 은 공개 유지(skip). 무결성 위반 0 · 챕터/지문당 공개 중복 0.
- 실행 메모: MCP 배치가 「실패」로 보고돼도 DB 에 늦게 커밋된 경우가 있었다 — 매번 상태 재조회 후 진행(배치는 멱등).
- 남음: 테마 6(컴포저 재생산 — 서비스 키 env 필요) · 빈 선택 도서 세트 7.

## Cycle 7 재측정 (2026-11-12)

같은 25개 · Cycle 5/6 과 같은 판정 규칙(`complete_documented_gap` 은 MET 아님). 정본 인용 유지: VG-L2-C1-AC1 「배포 자료의 계보와 공개 판정이 존재한다」 · VG-L3-C1-01-AC1 「R0 게시 대상 자료의 원천·변형·적합성·버전을 조회 가능하다」 · VG-L3-C1-02-AC1 「미확인 또는 부적격 자료는 공개할 수 없다」 — 「문서화된 공백」 허용 문구 없음.

### §6-2 감사 재실행(read-only, Supabase MCP · 지문 적격 = fingerprint 기준)

| 클래스 | 노출 | complete | complete_documented_gap | missing | 표식 축 | Cycle 6 대비 |
|---|---:|---:|---:|---:|---|---|
| 1 도서 | 290 | 240 | 50 | 0 | 수집 시각 50 | complete 29→240 (재수집 기록 211) |
| 2 단어 세트 | 9,753 | 9,740 | 13 | 0 | 출처(run_ref 없음) 13 · 권리 0 | 9,807→9,753(+4,119 새판 −4,119 옛판 −54 비공개) · gap 4,186→13 |
| 3 저작 문항 | 8 | 8 | 0 | 0 | — | 같음 |
| 4 기출 문항 | 224,608 | 224,608 | 0 | 0 | — | 224,561→224,608(fingerprint 적격 수정으로 복귀) |
| 5 연습 지문 | 10,774 | 10,774 | 0 | 0 | — | 같음 |

### 판정

| ID | Cycle 6 | Cycle 7 | 근거 · 남은 조항 |
|---|---|---|---|
| VG-L2-A1 · A2 · A3 · B2 · D1 | MET | **MET** | 변동 없음 |
| VG-L2-C1 | PARTIAL | PARTIAL | 공개 세트 13 출처 기록 없음 · 도서 50 수집 시각 없음 |
| VG-L2-D2 | EXTERNAL | EXTERNAL | 배포 없음 |
| VG-L3-A1-01 · A1-02 · A2-01 · A2-02 · A3-01 · A3-02 · B2-02 · D1-01 · D1-02 · D2-02 | MET | **MET** | 변동 없음 |
| VG-L3-C1-01 | PARTIAL | PARTIAL | 원천·버전 조회 불가 = 표식 63(세트 13 · 도서 50) · missing 0 |
| VG-L3-C1-02 | MET | **MET** | 권리 공백 0 유지 · 옛판은 superseded 비공개(삭제 0) |
| VG-L3-D2-01 | EXTERNAL | EXTERNAL | 배포 없음 |
| R0-CORE-JOURNEY | EXTERNAL(기술 MET) | EXTERNAL(기술 MET) | 배포 없음 |
| R0-CONTENT | PARTIAL | PARTIAL | lineage 공백 63 |
| R0-SECURITY · R0-ANON-ACCOUNT | MET | **MET** | 변동 없음 |
| R0-DEPLOY | EXTERNAL | EXTERNAL | 미배포 |

### 집계

| 분류 | 기준 20 | 게이트 5 | 합 |
|---|---|---|---|
| MET | 16 | 2 | **18** |
| PARTIAL | 2 | 1 | 3 |
| NOT_MET | 0 | 0 | 0 |
| EXTERNAL | 2 | 2 | 4 |

**달성률 = 18 / 25 = 72%** · Cycle 6 대비 **±0(18/25 유지)**. 분류 변동 없음, 단 lineage 공백 4,447 → 63(−98.6%).

### 남은 갭(정확한 수)

- 공개 단어 세트 run_ref 없음 **13** = 도서 빈 선택 세트 **7**(Le Morte d'Arthur Ch.87/185/390/398 · Les Misérables Ch.99/306 · Poetry Ch.70) + 테마 세트 **6**(Pride and Prejudice ×4 · Pinocchio · Fables — 컴포저 재생산, 서비스 키 env 필요). 지문·기타 0.
- 공개 도서 source_fetched_at 없음 **50** = 재수집 partial 43 · mismatch 7(재가공 결정 필요).
- 해소 경로: 7 세트 비공개 또는 재선택 · 테마 6 재생산 · 도서 50 재가공/비공개(또는 정본 개정) → C1 · C1-01 · R0-CONTENT 3개 → 21/25(84%). 나머지 4개는 배포(외부).

### Cycle 8 — 남은 계보 공백 비공개 (2026-11-12 · 사용자 승인 「진행(구독 유지·열람 불가 수용)」)

- 재수집 불일치 도서 50권 published→ready · 그 단어장 2,322 비공개 · run_ref 없는 단어장 13(빈 선택 도서 7 · 테마 6) 비공개 — 한 트랜잭션 행 수 검증. 삭제 0.
- 영향(적용 전 실측): 구독 122건은 행 유지·열람 불가, 학습자 개인 사본 texts 122 유지.
- 결과: 공개 세트 중 run_ref 없음 0 · 공개 도서 중 source_fetched_at 없음 0.
- 표식 `c8_unpublished`. 되돌리기: `UPDATE shared_word_sets SET is_published=true, curation_query=curation_query-'c8_unpublished' WHERE curation_query ? 'c8_unpublished';` / `UPDATE library_books SET status='published', curation_metadata=curation_metadata-'c8_unpublished' WHERE curation_metadata ? 'c8_unpublished';`(재공개 시 전방 계보 트리거: 2026-11-12 표식 행만 예외 허용).

## Cycle 8 재측정 (2026-11-12)

같은 25개 · 같은 판정 규칙. 정본 인용: VG-L2-C1-AC1 「배포 자료의 계보와 공개 판정이 존재한다」 · VG-L3-C1-01-AC1 「R0 게시 대상 자료의 원천·변형·적합성·버전을 조회 가능하다」 · VG-L3-C1-02-AC1 「미확인 또는 부적격 자료는 공개할 수 없다」.

### §6-2 감사 재실행(read-only, Supabase MCP)

| 클래스 | 노출 | complete | complete_documented_gap | missing | Cycle 7 대비 |
|---|---:|---:|---:|---:|---|
| 1 도서 | 240 | 240 | 0 | 0 | 290→240 (c8 비공개 50) · gap 50→0 |
| 2 단어 세트 | 7,418 | 7,418 | 0 | 0 | 9,753→7,418 (c8 비공개 2,335) · gap 13→0 |
| 3 저작 문항 | 8 | 8 | 0 | 0 | 같음 |
| 4 기출 문항 | 224,608 | 224,608 | 0 | 0 | 같음 |
| 5 연습 지문 | 10,774 | 10,774 | 0 | 0 | 같음 |

권리·적합성: 공개 도서 중 `copyright_safe_in_kr` 아님 0 · 공개 세트 중 `source_attributions` 없음 0 · c8 표식 세트 중 여전히 공개 0.

### 여정 안전(read-only 수)

공개 도서 240(/library 기본 서가 비어 있지 않음) · 공개 단어 세트 7,418 · 기출 항목 `csat_dcp_items` 834,313(c8 무관) · 공개 지문 250 · 장 퀴즈 2,453. c8 표식 도서 50 · 세트 2,335(삭제 0, 구독 122건 행 유지·열람 불가 = Cycle 8 승인 범위). J01~J09 필수 경로를 빈 목록으로 만드는 비공개는 없다.

### 판정

| ID | Cycle 7 | Cycle 8 | 근거 |
|---|---|---|---|
| VG-L2-C1 | PARTIAL | **MET** | 노출 전 클래스 complete, documented_gap 0 · missing 0 |
| VG-L3-C1-01 | PARTIAL | **MET** | 원천·변형·적합성·버전 조회 불가 0 |
| R0-CONTENT | PARTIAL | **MET** | lineage 공백 63→0 |
| VG-L3-C1-02 | MET | MET | 권리 공백 0 · 미확인 자료 공개 0 |
| 나머지 MET 17 | MET | MET | 변동 없음 |
| VG-L2-D2 · VG-L3-D2-01 · R0-CORE-JOURNEY · R0-DEPLOY | EXTERNAL | EXTERNAL | 배포 없음 |

### 집계

| 분류 | 기준 20 | 게이트 5 | 합 |
|---|---|---|---|
| MET | 18 | 3 | **21** |
| PARTIAL | 0 | 0 | 0 |
| NOT_MET | 0 | 0 | 0 |
| EXTERNAL | 2 | 2 | 4 |

**달성률 = 21 / 25 = 84%** · Cycle 7(18/25) 대비 **+3**.

### 남은 갭

- 외부 배포 4개만: VG-L2-D2 · VG-L3-D2-01 · R0-CORE-JOURNEY(기술 MET) · R0-DEPLOY. 코드·데이터 쪽 PARTIAL/NOT_MET 0.
- 참고(갭 아님): c8 비공개 도서 50 · 세트 2,335 는 재수집·재가공 후 재공개 대상(되돌리기 SQL 은 Cycle 8 실행 기록).
