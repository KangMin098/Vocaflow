<!-- .vfc-runs/execution-control/reading-goal-live-qa/preparation/approval-request.template.md -->
# 읽기 목표 실제 QA 승인 요청(양식 — 아직 요청하지 않음)

이 양식은 **실행 가능한 검증 해시가 생긴 뒤에만** 채운다. 원본 고정: main c9c5f154 blob(provisional=false). 패킷은 실제 승인 전까지 runnable=false. 실행에는 운영자가 띄운 루프백 서버 영수증(R3 형식)도 필요하다.

선행: T-0381 · T-0382 수락 → source-pin.json 최종 고정(provisional=false, unresolved_bindings 0) → 실제 드라이버 작성 · 합성 재검증 → Root 준비 수락.

| 항목 | 값 |
|---|---|
| 계약 | R0-READING-GOAL-LIVE-QA-PREP-20261102 v1 |
| 실행 커밋 SHA | `<final>` |
| scope sha256 | `<sha256 scope.proposed.json>` |
| source-pin sha256 | `<sha256 source-pin.json>` |
| runner/flow/guards sha256 | `<...>` |
| 계정 | 기존 합성 QA A · B, 각 1회 새 비밀번호 로그인, 별도 컨텍스트 |
| 쓰기 예산 | A reading_goal_revision 새 행 최대 3 · B 0 · 다른 앱 쓰기 0 · 수정/삭제 0 · 정리 없음 |
| Auth 부수효과 | 로그인 2회(세션 · refresh token · last_sign_in_at · 감사 로그) · 실행 창 안 미들웨어/브라우저 갱신 가능 — 0 으로 가정하지 않음 |
| 분석 | 각 컨텍스트 첫 탐색 전 /api/analytics/event · posthog 차단, 차단 수 기록 |
| 정지 | 기존 A C-RD1 목표 · 원본/범위 불일치 · 결과 불명 · 중복 전송 → 다시 보내기 없음 |
| 재사용 금지 | 옛 토큰 · E438 · R2 · SQL 11ac5171 승인(DDL 전용, QA 행 불허) |

승인 문구(사용자): 「위 실행 SHA · 해시로 읽기 목표 실제 QA 1회 실행을 승인함」 — 다른 해시 · 재실행에는 적용되지 않는다.
