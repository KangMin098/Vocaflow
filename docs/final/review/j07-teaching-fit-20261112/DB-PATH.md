# J07 교수 2문항 축 D — AI 검수 결과와 DB 경로(2026-11-12 · 읽기 전용 확인 · DB 쓰기 없음)

기록 라벨: ai_review(codex GPT-6 + 별도 claude -p 세션 claude-opus-5-5). 사람 검수 아님. 팩 b16b1451… · set v4.2.

| 문항 | 역할 | codex | claude | 판정 |
|---|---|---|---|---|
| r5-cm-teach-1 | model_explanation | fail(P1 D6: teach[1] Yet 문장을 「예고」로만 설명) | pass(P2 2) | 불일치 → D pass 근거 없음 |
| r5-cm-guided-1 | guided_practice | pass | pass(P2 2) | 두 모델 pass |

## AI 경로 authored_ai_qualify — 두 문항 모두 불가
- `content_ai_decision_ok` 필요 — 두 ref 의 content_ai_decision 0행(J07 은 사람 결정 경로).
- model_explanation 은 `D pass outside guided practice` 예외로 금지.
- guided-1 도 같은 판본의 대체되지 않은 자격(f134bdfc, D unknown)이 있으면 그 id 를 그대로 반환하고 p_supersedes 가 없어 대체 불가.

## 사람 경로 content_qualification_record(c-bundle) — guided-1 만 가능(코드 보정 선행)
- DB 제약: method 1~200자 자유 · evidence_ids 자유 → `teaching_fit:ai_review:…` 참조는 스키마상 허용.
- 차단: j07-c-bundle.ts 가 p_method 를 'human_review' 로 고정 — AI D 근거를 그대로 넣으면 사람 검수로 위장된다. 보정(예: teachingFit 이 ai_review: 접두면 method `human_decisions+ai_teaching_fit_review(codex+claude)`) 후 실행.
- 행: qualify 1(supersedes f134bdfc-d94b-4ea7-b741-7d4aed375686) · release public 1 — 각 사용자 승인 뒤.
- teach-1: 두 모델 불일치 + AI 경로 금지 → 미발행 유지(사람 결정 또는 문구 보정 판본 재검수 필요).
