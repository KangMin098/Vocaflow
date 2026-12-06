# M5 묶음 강의 (#3) — 진행 기록

2026-12-06 · INBOX 18:15 ⓑ #3 · 18:35 지시로 대조 조각 고쳐 쓰기는 `method/M5_LECTURE_GUIDE.md`(#2 시범에서 굳힘) 이 나온 뒤에 한다.

## 1. 기계 확인 (끝)

- 대상: `apps/web/src/lib/csat/bundles/*.lecture.json` 49개 묶음(26유형). 지시문의 「25」는 실제 수와 다르다 — 49개 전부를 확인했다.
- 기준: 원장 `apps/web/src/lib/csat/method/ledger/criteria.json` `types.<유형>.takeaway.line`.
- 결과: 49/49 묶음에서 후렴(`refrain`) · 대조 조각의 마지막 문장 · 두 문항 transform 맺음이 모두 원장 한 줄과 글자 그대로 같다(b7a9efa43 반영 확인).
- 묶음 테스트 `vitest run src/lib/csat/bundles`: 8개 파일 · 210개 테스트 통과.
- `scripts/csat/learner-integrity-check.mjs`: 확정 결함(K1·K4·H1) 0 · K2P 후보 8. 문항 단위 검사이고 묶음 파일과 무관하다.

| 묶음 | 유형 | 후렴 | 대조 맺음 | 문항 맺음 | M5 변환(걸음 이름 · 대조 「같은 걸음」) | 심사(표본) |
|---|---|---|---|---|---|---|
| blank-01 | R-BLANK | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| blank-02 | R-BLANK | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| blank-03 | R-BLANK | 일치 | 일치 | 일치 | 끝 · 검사 0 | 통과 |
| blank-04 | R-BLANK | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| blank-05 | R-BLANK | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| blank-06 | R-BLANK | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| blank-07 | R-BLANK | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| blank-08 | R-BLANK | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| blank2-01 | R-BLANK2 | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| chart-01 | R-CHART | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| claim-01 | R-CLAIM | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| claim-02 | R-CLAIM | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| fact-01 | R-FACT | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| gist-01 | R-GIST | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| gist-02 | R-GIST | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| grammar-01 | R-GRAMMAR | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| grammar-02 | R-GRAMMAR | 일치 | 일치 | 일치 | 끝 · 검사 0 | 통과 |
| grammar-03 | R-GRAMMAR | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| imply-01 | R-IMPLY | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| imply-02 | R-IMPLY | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| insert-01 | R-INSERT | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| insert-02 | R-INSERT | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| insert-03 | R-INSERT | 일치 | 일치 | 일치 | 끝 · 검사 0 | 통과 |
| insert-04 | R-INSERT | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| irrelevant-01 | R-IRRELEVANT | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| irrelevant-02 | R-IRRELEVANT | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| mood-01 | R-MOOD | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| notice-01 | R-NOTICE | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| order-01 | R-ORDER | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| order-02 | R-ORDER | 일치 | 일치 | 일치 | 끝 · 검사 0 | 통과 |
| order-03 | R-ORDER | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| order-04 | R-ORDER | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| purpose-01 | R-PURPOSE | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| purpose-02 | R-PURPOSE | 일치 | 일치 | 일치 | 끝 · 검사 0 | 통과 |
| refer-01 | R-REFER | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| summary-01 | R-SUMMARY | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| summary-02 | R-SUMMARY | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| title-01 | R-TITLE | 일치 | 일치 | 일치 | 끝 · 검사 0 | 통과 |
| title-02 | R-TITLE | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| topic-01 | R-TOPIC | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| topic-02 | R-TOPIC | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| vocab-01 | R-VOCAB | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| vocab-02 | R-VOCAB | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| xblank-01 | X-BLANK | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| xfact-01 | X-FACT | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| xorder-01 | X-ORDER | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| xrefer-01 | X-REFER | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| xtitle-01 | X-TITLE | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |
| xvocab-01 | X-VOCAB | 일치 | 일치 | 일치 | 끝 · 검사 0 | — |

## 2. M5 변환 (끝 · 2026-12-06 · 지침 `M5_LECTURE_GUIDE.md`)

- 49/49 묶음: transform 에 그 문항 걸음 이름(`say`)을 원장 갈래 순서로 · 대조 조각에 「두 글 다 ○○로 풀렸어요」(say 이름) · 통념 숫자는 묶음 첫 문항 여는 말에서 어림으로 한 번 · 금지 낱말 0 · 맺음 = 원장 한 줄(조건 밖 문항은 그 조건 갈래 줄).
- 묶음 검사(`bundle-check.mts`, M5 규칙 포함): **49/49 문제 0건**.
- 독립 심사(표본 6 · 고침 → 재심 2회): 전달 평균 **17.67**/20 · 전이 **4.0**/5 · 걸음 순서 6/6 · 화면 낱말 6/6 · 누설 0 · 사실 오류 0 · 탈락 사유 0.

| 묶음 | 전달 | 전이 |
|---|---|---|
| blank-03 | 18 | 4 |
| order-02 | 18 | 4 |
| insert-03 | 18 | 4 |
| grammar-02 | 17 | 4 |
| title-01 | 17 | 4 |
| purpose-02 | 18 | 4 |

## 3. 조건 갈래별 맺음 (권고 반영)

- 원장 기준 `criteria-v2.2.json` 의 조건(`conditions` · `absorbed_conditions`)에 `but_line` 을 두고, `build-ledger.mjs` 가 `takeaway.branches[{when, but}]` 로 넘긴다. 문항 맺음은 fit `condition`(= when)이 맞는 갈래 줄(`core + ' ' + but_line`), 없으면 기본 조건 줄(`core + ' ' + but`). 코드: `takeaway.ts` `endingLineFor` · `endingLines`.
- 갈래 줄을 둔 조건: 어법 「동사 수」 · 「짝 구문」, 사실 일치 「때 · 차례」, 장문 지칭 「바로 앞 문장 인물」, 빈칸 「빈칸 바로 뒤 문장이 받아 이음」. 맺음을 바꾼 문항: grammar-02 2026#29 · 2025#29, grammar-03 M2206#29, fact-01 2026#26, xrefer-01 M2706#44, blank-03 M2609#34.
- title-01 M2609#24(fit 「안 통함」)는 비유 갈래로 풀었으므로 조건 줄로 맺는다. 검사기는 「안 통함」 문항의 갈래를 강제하지 않는다.

## 4. fit 에 없는 문항

`scripts/csat/method/m5/fit/2026.json` 에 다음 9문항이 없다 — 「통함」 기본(맺음 = 한 줄)으로 두었다: 2026#18 · 2026#20 · 2026#22 · 2026#23 · 2026#24 · 2026#32 · 2026#34 · 2026#35 · 2026#40. 걸음 갈래는 내용으로 골랐다(2026#34 방향부터 → 같은 뜻, 2026#32 뒤가 받는 말 → 같은 뜻).
