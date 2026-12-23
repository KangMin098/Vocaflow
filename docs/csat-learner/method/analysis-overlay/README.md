# 분석 overlay — 문항 분석 칸을 고쳐 덮는 자리

> M5 틀(INBOX 2026-12-06 15:45 §4). 원본 분석(DB `csat_item_analyses`)은 고치지 않고, 고친 칸만 여기 줄로 둔다.
> 화면은 overlay 를 먼저 읽고 없으면 원본을 쓴다 — 로더 `apps/web/src/lib/csat/method/overlay.ts :: withOverlay`.
> 2026-12-23 확인: 학습자 해설 로더(`apps/web/src/lib/csat/learner.ts`)가 이 overlay 를 먼저 읽는다 — 화면의 오답 도장 이름은 DB 가 아니라 여기 값이다. 오답 이름을 고칠 때는 DB 가 아니라 여기 줄을 더하고 `node scripts/csat/method/m5/build-ledger.mjs` 를 돌린다. 강의가 부르는 이름과 어긋나면 `lecture-stamp-say.test.ts` 가 막는다.

## 형식

파일 하나 = `{ "version": "...", "entries": [ ... ] }`. 꼴은 `schema.json`.

| 칸 | 뜻 | 예 |
|---|---|---|
| `item_id` | 문항 id (`<회차>#<번호>`) | `2021#31` |
| `field` | 고친 분석 칸 이름(원본 칸 이름 그대로) | `answer_locus` |
| `value` | 고친 값 — 칸 전체를 바꾼다(부분 병합 없음) | `{ "sentences": [3, 5] }` |
| `basis` | 근거 한 문장 — 왜 고쳤는가(진단 표 · 판정 id) | `M4B ⓐ: 근거가 3·5 두 문장 관계` |

## 규칙

- `basis` 가 빈 줄은 로더가 버린다. 근거 없는 고침은 없다.
- 같은 문항 · 같은 칸이 여러 줄이면 **뒤 줄이 이긴다**. 되돌리려면 줄을 지운다.
- 값은 칸 전체를 바꾼다 — jsonb 칸의 일부만 고칠 때도 고친 뒤 전체 값을 적는다.
- 보류 회차 자료(2차 holdout)는 그 측정 전까지 이 파일에 싣지 않는다.
