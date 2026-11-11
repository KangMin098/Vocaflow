# J07 R5 1팩 — 독립 AI 전문 검수 기록 (2026-11-11)

> **AI 검수(ai_review)다 — 사람 검수(human-reviewed)가 아니다.** 사람 Gold·권리 결정은 `../J07-r5-human-review-sheet-20261110.md` 에 비어 있는 채로 남아 있다.

| 판본 | 파일 SHA-256 | Codex(gpt-6.1-sol) | Claude(Fable 5.1 서브에이전트) | 반영 |
|---|---|---|---|---|
| v3 | `682dfbd9…` | pass 1 · fix 7 | pass 2 · fix 6 | v4 에서 합의 결함 24건 |
| v4 | `f48d3158…` | pass 5 · fix 3 | pass 7 · fix 1 | v4.1 에서 4문항 |
| v4.1 | `8b4b50d0…` | pass 7 · fix 1(teach-1) | pass 8 | v4.2 에서 teach-1 |
| **v4.2** | `b16b1451…` | **teach-1 pass**(나머지 v4.1 pass 유지) | **teach-1 pass**(나머지 v4.1 pass 유지) | — |

- 두 검수자는 서로의 결과를 보지 않은 채 같은 지시서·원자료만 읽었다(입력 격리 폴더). 각 결과는 `validate*.mjs`(문장 수 직접 셈 · 원문 30자 복사 금지 · 같은 이유 반복 금지 · 오답 집합 대조) 통과.
- 정답·주장 문장은 v3→v4.2 동안 바뀌지 않았다. 바뀐 것은 사실 서술(실험 재질·비율 단정·실제 사례 단정 → 가상 사례), 언어, 오답 설계·분류, 채점 유보(supportDisputed) 2건.
- 지시서 v3 판의 supportDisputed 정의(「이견」)는 틀렸고 v4 에서 제품 정의(채점 유보 경계 문장)로 정정됐다. 그 정의로 B 항목을 다시 판정한 결과가 `codex-review-B2.json`.
- `codex-review-v41.json` 의 한국어 문자열은 Codex 가 파일을 ANSI 로 저장해 `?` 로 깨졌다(판정 값·영어 인용은 온전). v4.2 확인은 UTF-8 로 다시 받았다.
- 권리: 두 검수자 모두 8문항 originalityRisk low — 소재는 흔하지만 특정 기출·출판물과 같은 문장은 찾지 못했다. **AI 판단이며 사람 권리 판정을 대신하지 않는다.**
- 관리자 AI-검수 영수증(`docs/implementation/.../2a-ai-review/authored-final-ai-review.json`)은 v3 바이트 결속이다. v4.2 로 등록하려면 같은 규약으로 새 영수증이 필요하다(사람 결정 뒤 C 묶음에서).
