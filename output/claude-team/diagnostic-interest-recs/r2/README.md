# T-0437 R2 — Root P2(STALE_RESULT_GENERATION) 증거

- 수정: `DiagnosticClient.tsx` 관심 분야 다시 읽기를 보낸 때의 결과 세대(`resultSeq`)에 묶고, 결과 화면을 떠나면 `interestReq` 를 올려 진행 중 요청을 무효화.
- 반례 1(result1 요청 대기 → 다른 진단 → result2 완료 → 옛 응답): `red-401a779f6-vitest` 에서 FAIL(1 failed · 5 passed · 1 skipped) → `green-vitest` 6 passed · 1 skipped.
- 반례 2(결과를 떠난 사이 옛 요청 거부 → 다음 결과): 401a779f6 에서도 통과(phase 검사가 이미 막음) — 회귀 방지용.
- 기본 · 종합 결과 화면에는 같은 마운트에서 시작 화면으로 돌아가는 단추가 없어, 「다른 진단 고르기」 는 컴포넌트 자신의 phase 상태를 'start' 로 보내 재현했다(마운트 · ref 유지).
- tsc 0 · eslint 0(변경 2파일) · `vitest related`(변경 2파일) 21 passed · 1 skipped.
- **건너뜀(SKIP)**: PC 1280/1440 캡처 시험 — DIAG_SHOTS 없음(NOT_RUN, 이번 수정은 화면 모양을 바꾸지 않음 · 앞선 캡처 유지).
- **기존 무관 FAIL**: `src/lib/auth/__tests__/rpc-call-sites.test.ts` 1 failed · 13 passed — `lib/learner/reading-goal-repository.server.ts:114` · `lib/textfit/trial-link-store.ts:213` 의 변수 rpc 호출. 이번 변경과 무관(파일 미변경), 숨기지 않고 `rpc-call-sites-preexisting.*` 에 남김.
- 실제 Auth · DB E2E: NOT_RUN.
