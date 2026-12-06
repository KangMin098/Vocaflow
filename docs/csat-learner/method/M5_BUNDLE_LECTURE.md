# M5 묶음 강의 (#3) — 진행 기록

2026-12-06 · INBOX 18:15 ⓑ #3 · 18:35 지시로 대조 조각 고쳐 쓰기는 `method/M5_LECTURE_GUIDE.md`(#2 시범에서 굳힘) 이 나온 뒤에 한다.

## 1. 기계 확인 (끝)

- 대상: `apps/web/src/lib/csat/bundles/*.lecture.json` 49개 묶음(26유형). 지시문의 「25」는 실제 수와 다르다 — 49개 전부를 확인했다.
- 기준: 원장 `apps/web/src/lib/csat/method/ledger/criteria.json` `types.<유형>.takeaway.line`.
- 결과: 49/49 묶음에서 후렴(`refrain`) · 대조 조각의 마지막 문장 · 두 문항 transform 맺음이 모두 원장 한 줄과 글자 그대로 같다(b7a9efa43 반영 확인).
- 묶음 테스트 `vitest run src/lib/csat/bundles`: 8개 파일 · 210개 테스트 통과.
- `scripts/csat/learner-integrity-check.mjs`: 확정 결함(K1·K4·H1) 0 · K2P 후보 8. 문항 단위 검사이고 묶음 파일과 무관하다.

| 묶음 | 유형 | 후렴 | 대조 맺음 | 문항 맺음 | 대조 조각 「같은 걸음」 고쳐 쓰기 | 심사 |
|---|---|---|---|---|---|---|
| blank-01 | R-BLANK | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| blank-02 | R-BLANK | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| blank-03 | R-BLANK | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| blank-04 | R-BLANK | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| blank-05 | R-BLANK | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| blank-06 | R-BLANK | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| blank-07 | R-BLANK | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| blank-08 | R-BLANK | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| blank2-01 | R-BLANK2 | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| chart-01 | R-CHART | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| claim-01 | R-CLAIM | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| claim-02 | R-CLAIM | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| fact-01 | R-FACT | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| gist-01 | R-GIST | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| gist-02 | R-GIST | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| grammar-01 | R-GRAMMAR | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| grammar-02 | R-GRAMMAR | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| grammar-03 | R-GRAMMAR | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| imply-01 | R-IMPLY | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| imply-02 | R-IMPLY | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| insert-01 | R-INSERT | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| insert-02 | R-INSERT | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| insert-03 | R-INSERT | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| insert-04 | R-INSERT | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| irrelevant-01 | R-IRRELEVANT | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| irrelevant-02 | R-IRRELEVANT | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| mood-01 | R-MOOD | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| notice-01 | R-NOTICE | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| order-01 | R-ORDER | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| order-02 | R-ORDER | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| order-03 | R-ORDER | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| order-04 | R-ORDER | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| purpose-01 | R-PURPOSE | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| purpose-02 | R-PURPOSE | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| refer-01 | R-REFER | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| summary-01 | R-SUMMARY | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| summary-02 | R-SUMMARY | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| title-01 | R-TITLE | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| title-02 | R-TITLE | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| topic-01 | R-TOPIC | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| topic-02 | R-TOPIC | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| vocab-01 | R-VOCAB | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| vocab-02 | R-VOCAB | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| xblank-01 | X-BLANK | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| xfact-01 | X-FACT | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| xorder-01 | X-ORDER | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| xrefer-01 | X-REFER | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| xtitle-01 | X-TITLE | 일치 | 일치 | 일치 | 보류(지침 대기) | — |
| xvocab-01 | X-VOCAB | 일치 | 일치 | 일치 | 보류(지침 대기) | — |

## 2. 보류 — 지침이 나온 뒤에 할 일

1. 대조 조각: 두 문항이 원장의 **같은 `method` 걸음**으로 풀린다는 것을 걸음 이름으로 말한다(화면의 걸음 낱말과 같게).
2. 규칙: 영어 인용 6낱말 이하 · 8낱말 이상 겹침 0 · 정답 누설 0 · 실제 강사 이름 0 · 조건 없는 요령 0.
3. 3개 조로 나눠 쓰고, 독립 심사 1개 조가 SPEC_V2 루브릭에 「화면 걸음과 같은 낱말」 항목을 더해 매긴다. 통과선은 묶음 검사 0 · 심사 16.0 이상.
