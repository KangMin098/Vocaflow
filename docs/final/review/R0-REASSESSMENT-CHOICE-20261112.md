# R0 ⑧ reassessment — 화면 선택 제안 (2026-11-12)

정본: `VG-L3-A3-02` 「기준선 대비 재평가」 AC1 — *평가 조건과 불확실성을 함께 저장하고 과장 없이 표시* · 증거 `기준선/후속 결과/조건` · `r0_scope.required_journey` 의 `reassessment`.
현재 러너 `apps/web/tests/e2e-live/r0-core-journey.live.spec.ts` ⑧ 은 `REASSESSMENT_SURFACE_UNBOUND` SKIP(PASS 아님).

## 후보 대조

| 후보 | 기준선 ↔ 후속 | 조건·불확실성 저장 | 새 계정 도달 | 판정 |
|---|---|---|---|---|
| **`/diagnostic` VRL 진단 + `/diagnostic/history`** | `user_level_snapshots.previous_v_level` · `v_level_delta` · `previous_snapshot_id` | `user_diagnostic_results.test_id`(조건) · `confidence`(불확실성) · `snapshot_meta`/`taken_reason` | 로그인만 있으면 됨(`app/(main)/diagnostic`) | **선택** |
| `/fit` 읽기 체험(①에서 기준선 1문항) | 로그인 뒤 재응시·비교 화면 없음 | 비교 없음 | — | 불일치 |
| `/csat/diagnosis` 학평·모평 기록 보드 | 시험 기록 입력 기반 | — | 실제 시험 답안 입력 필요 | 여정 밖 |
| CSAT 학습 지도 「다시 보기」 → 문항 확인 과제 재평가(E11) | 복습 예약 시각 경과 필요 | — | 같은 세션 불가 | 지연 조건 |
| `v62 reassess-plan` | 공급(문항 제작) 계획 · 학습자 화면 아님 | — | — | 불일치 |

## 선택: `/diagnostic` (기준선) → 연습 → `/diagnostic` (재평가) → `/diagnostic/history` (대조)

한계(정직 표기): 측정 구성개념은 **어휘 V-Level** 이다. ③~⑦ 의 글 연습(DCP)과 같은 구성개념의 재평가는 아니다. 정본 AC1 의 「기준선/후속/조건/불확실성」 저장·표시 요건은 충족하나, 「연습한 능력의 재평가」 로 해석하면 부분 충족이다. 이 경우 최소 제품 추가는 아래 §대안.

### 쓰기(계정당 · 진단 2회)
- `user_diagnostic_results` 2행(응답 · 추정 레벨 · `confidence`)
- `user_level_snapshots` 2행(두 번째 행에 `previous_v_level` · `v_level_delta` · `previous_snapshot_id`) — RPC `analyze_and_apply_diagnostic_result` 계열
- `user_profiles` 갱신(current_v_level) · 관심 선택 시 추천 관련 쓰기 가능 → 승인 패키지의 허용 쓰기 목록에 위 표를 추가해야 한다(현재 guard 는 예상 밖 쓰기를 차단).
- 정리 SQL(`r0core-account-cleanup-*.sql`)에도 두 표를 추가해야 한다.

### 러너 계획
1. 새 단계 `2b baseline` (② 직후 · ③ 전): `/diagnostic` → 시험 선택 → 문항 응답 → `diag-review` → `diag-review-submit` → 결과 화면. 문항 선택은 역할 선택자(radiogroup) 사용. 시작·결과 testid(`diag-test-start` · `diag-result`)가 없으므로 제품에 testid 2개 추가가 필요하다(L1).
2. ⑧ `reassessment` (⑦ 뒤): 같은 시험으로 한 번 더 제출. 하다 만 진단 복구(`diag-resume-blocked`/`diag-restart`)가 보이면 실패로 기록.
3. 대조: `/diagnostic/history` → `history-read-status` 확인, 타임라인에 2개 항목과 delta(또는 0 표시) 존재 확인. DB 증거는 before/after SELECT 로 `user_level_snapshots` 2행 · 두 번째 행 `previous_snapshot_id` = 첫 행 id.
4. `R0_CORE_RESUME_FROM` 는 2b 를 3 미만 단계로 취급(재사용 계정이면 기준선 스냅숏 존재를 SELECT 로 확인 후 SKIP 'PRIOR_RUN').

## 대안(연습 구성개념과 일치시키려면 · 최소 제품 추가)
① 의 `fit_trial_records`(연결된 기준선 1문항)와 ⑦ 미노출 글 DCP 결과(`csat_item_attempts`)를 읽기 전용으로 나란히 보여 주는 「기준선 대비」 카드를 `/practice` 에 추가 — 새 표 없음, 조건(문항 수·노출 여부·시각)과 불확실성(n 이 작아 판정 보류 문구)을 함께 표시. 쓰기 0 이라 승인 패키지 변경도 없다. 단 기준선 n=1 이라 정량 비교가 아닌 조건 표시만 가능하다.
