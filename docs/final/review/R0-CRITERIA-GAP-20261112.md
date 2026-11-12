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
