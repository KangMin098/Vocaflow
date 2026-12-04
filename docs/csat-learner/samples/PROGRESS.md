# 유형별 샘플 묶음 — 진행 기록

> 지시: [CSAT_LEARNER_SAMPLE_TASK.md](../CSAT_LEARNER_SAMPLE_TASK.md) · 규격: [SPEC_V2.md](../../csat-lecture/SPEC_V2.md)
> 공간: `D:\workspace\Vocaflow-csat-bundle-samples` · 브랜치 `feat/csat-bundle-samples` · 기능 스위치 `CSAT_BUNDLE_SAMPLES=1`

## 결정 필요

1. **작업 공간의 환경 파일** — 새 공간 `apps/web/.env.local`이 없고, 에이전트의 환경 파일 복사는 권한 규칙이 막는다(우회하지 않았다). 실제 DB · 로그인이 필요한 검증(실서버 Playwright · 테스트 계정 완주)은 사용자가 이 공간에 환경 파일을 두거나, main 통합 뒤 main-serving에서 돌려야 한다. 그 전까지 완주 검증은 API를 모의한 자동화로 한다.
2. **분석 이벤트 허용 목록(DB)** — 새 이벤트 `csat_bundle_step`은 코드에 추가했지만 DB `funnel_events_event_check` 허용 목록에 넣는 마이그레이션은 DB 구조 변경이라 승인 대상이다. 승인 전에는 이 이벤트가 DB에 쌓이지 않는다(화면 동작에는 영향 없음). SQL은 요청하면 전문 · SHA와 함께 제시한다.

## 0. PDF 재배치 작동 확인 (2026-12-04)

- 작동한다. 문항 화면 `AnalysisTheater`가 `ItemPaper`를 붙이고, 학습자가 평가원 시험지 PDF를 놓으면 브라우저 안에서 읽어 기기(IndexedDB `vocaflow-csat`/`papers`)에 둔다. 서버로 원문이 가지 않는다.
- 다만 PDF가 있어야만 선다(개발 서버의 로컬 시험지 경로 외에는 학습자가 직접 내려받아 놓아야 한다). 그래서 묶음의 **주 경로는 문장 막대**이고, 재배치는 붙어 있으면 쓰는 보조다.
- 차선책(역할 이름표)은 **공개 뒤에만** 붙인다. 판단 전에 「용건」 이름표를 보이면 그 자체가 정답 근거를 알려 준다.

## 묶음 1 — 글의 목적 (`purpose-01`)

- 문항: 2026#18 · M2609#18(학습) → M2706#18(전이). 기준은 두 번째 문항 뒤 대조 장에서만 공개.
- 만든 것: 묶음 JSON · 화면 `/csat/bundle/purpose-01`(기능 스위치) · 잠긴 API 셋(reveal · lecture · task — 스위치 꺼짐 404 · 비로그인 401 · 공개 전 403) · v2 조각(`purpose-01.lecture.json`) · 조각 검사기 `scripts/csat-lecture/bundle-check.mts`.
- 강의 독립 심사: 3회차 통과 — 사실 오류 0 · 2026#18 73/80 · M2609#18 72/80 · 전이 누설 없음(`scripts/csat-lecture/bundle-grade*.purpose-01.json`). 1·2회차 탈락 사유(동사 오독 · 주체 오독 · 여는 말 누설 · 대조 조각의 전이 모양 서술)는 묶음 JSON과 조각 양쪽에서 고쳤다.
- **자기 점검(막히는 자리)**: 문장 막대만으로는 시험지 원문과 번호를 맞춰 세야 해서 판단 단계에서 멈춘다 → 판단 · 대조 짚기 · 같이 가는 길 멈춤에 원문 시험지 패널(`ItemPaper`, 선택 → 문장 매핑)을 붙였다. PDF가 없으면 문장 막대가 그대로 주 경로다.

| 수용 기준 | 상태 |
|---|---|
| 1 키보드 완주 | 컴포넌트 수준 키보드 완주 자동화 통과. 실서버 Playwright(`tests/e2e/csat-bundle.spec.ts`)는 환경 파일 부재로 미실행 — 결정 필요 1 |
| 2 세 갈래 길 | 통과(경로 규칙 단위 · 화면 테스트) |
| 3 제출 전 비공개 | 통과(공개 전 API 403 · 화면 페이로드에 정답 · 근거 · 함정 · 조각 없음) |
| 4 기준 형식 | 통과(`criterionIssues` — 조건 · 깨지는 경우 · 돌아갈 원리 존재, 문항 사실 0) |
| 5 조각 검사 · 독립 심사 | 통과 |
| 6 숙달 산입 | 기존 첫 독립 시도 규칙 재사용(전이는 phase transfer · src). 학습 · 같이 가는 길 멈춤은 숙달 미산입 |
| 7 화면 사진 | 미실행 — 실서버 필요(결정 필요 1) |
| 8 기존 문항 화면 · 테스트 | 통과. 단 기존부터 실패하던 2건(`theater-delivery-guard` 경계 정지 1건 · `route-guards` library/books 미리보기)은 이 작업과 무관 |
