# 제안 — premeet.names 규칙 보완 (22차-3 · 2026-12-25)

상태: **수락·코드 적용(2026-12-25) · DB 적용은 계획 sha 승인 대기** — 코드 `apps/web/src/lib/play-factory/name-words.ts`(judgeNameList · judgeNames) · 계획 `reviews/r23/names/premeet-names-plan-r23.json`. 시험 스크립트 `names-rule.mjs` · 결과 `names-rule-test.json`(읽기 전용, 76권).

## 놓친 까닭(21차 분류)

| 책 | 이름 | 지금 규칙이 떨군 곳 |
|---|---|---|
| How Do You Sleep? | Pula | `pula`가 사전 낱말이라 이름 후보에서 빠짐 |
| Pip and the Yellow Bag · Pip Is Pink | Pip | `pip`이 사전 낱말이라 빠짐 |
| Sleepy Mr Sloth | Mr Sloth | `Mr`은 호칭 거르기(TITLES), `sloth`는 사전 낱말이라 둘 다 빠짐 |
| Pip Snack | Pip | 제목에만 있고 쪽 글에는 없음 |

## 보완 규칙

- **R1 사전 낱말이라도 이름으로 본다**: 다음을 모두 만족하면 이름이다.
  - 문장 가운데에서 첫 글자만 대문자로 1회 이상 나온다.
  - 그 책 쪽 글에서 소문자로는 한 번도 나오지 않는다.
  - 가족 호칭(Mom · Dad · Grandma …)이 아니고, 전부 대문자(강조: CUBE)가 아니다.
- **R2 호칭과 붙은 이름은 한 덩어리**: `Mr|Mrs|Ms|Miss|Dr|Aunt|Uncle` 바로 뒤의 대문자 낱말은 호칭과 합쳐 이름 하나로 친다(`Mr Sloth`). 이 경우 뒷낱말 혼자(`Sloth`)는 따로 넣지 않는다.
- **거르기(오탐 막기)**
  - g1: 같은 글자를 늘인 소리말(Meoww · brrr)은 뺀다.
  - g2: `+` 목록이나 쉼표 목록 안의 대문자 일반 명사(Snail + Fish + Butterfly)는 뺀다.
  - g3: 쉼표 뒤 대문자 기능어 · 자주 쓰는 낱말(How · Look 등, frequent-300)은 뺀다.
- **제목에만 있는 이름(Pip Snack)은 넣지 않는다**: §34 `nameInPages` 검사가 쪽 글에 있는 이름만 받는다. 이 책은 그대로 두고 이 사실만 기록한다.

## 76권 시험 결과

- 놓친 5권 중 4권을 잡는다(Pula · Pip ×2 · Mr Sloth). Pip Snack은 위 까닭으로 제외한다.
- 이름 없는 71권 중 거르기 전에 새로 걸린 것은 2권이다.
  - How Many?: How · Look · Butterfly · Pig · Ant · Worm → g2·g3로 빠짐
  - Cube Cat, Cone Cat: Meoww → g1로 빠짐
- 거르기를 적용하면 오탐은 0이다. 시험 스크립트에는 아직 g1~g3가 없고, 위 두 권은 손으로 확인했다.

## 적용하면

- `names-listen.mts`의 이름 판정(`judgeNames`)에 R1·R2·g1~g3를 더하고 시험을 추가한다.
- 4권의 premeet.names를 `premeet-names-apply.mts`로 계획 → sha → 승인 → 적용한다. DB 쓰기이므로 승인이 필요하다.
