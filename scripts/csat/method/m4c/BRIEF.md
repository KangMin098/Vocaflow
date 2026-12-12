# M4c 약한 풀이자 대리 측정 지침

> 너는 격리된 풀이조다. 읽어도 되는 것: 이 파일 · 지정 입력(`scripts/csat/method/m4/in/<회차>.json` 또는 `scripts/csat/method/m4b/in/<회차>.json`) · (기준 조만) `docs/csat-learner/method/criteria-v2.2.json`.
> 그 밖(`m4/key` · `m4b/key` · `m4/out` · `m4b/out` · `m5/` · `m1b/` · `bundle-drain/` · `apps/` · `docs/csat-learner/` 의 다른 파일 · DB)은 열지 않는다. 코드 · 커밋 금지. 출력 파일 하나만.
> 이것은 학습 효과 측정이 아니다 — 「덜 읽는 풀이자에게 기준이 방향을 주는가」의 대리 신호다.

## 조
- **crit 조**: 문항의 `type_id` 로 criteria-v2.2.json 그 유형 칸을 찾아 `entry.branches` 물음 → 갈래 걸음 → `lure_questions` 순서로 푼다(형제 합침: R-BLANK2→R-BLANK · R-CHART→R-NOTICE · R-REFER→X-REFER).
- **plain 조**: 기준 없이 발문대로 푼다.
- 문항당 오래 고민하지 말고 한 번 읽고 고른다.

## 출력 `scripts/csat/method/m4c/out/<조>-<회차>.json`
```
{ "crew": "crit|plain", "exam": "<회차>", "items": { "<id>": {
  "pick": 1~5,
  "evidence_k": [가장 결정적인 문장 번호 1개를 맨 앞에, 최대 3개],
  "lures": { "<선지번호>": "그 선지를 거른 이유 한 줄 (crit 조는 쓴 기준 물음 그대로)" }
} } }
```
- lures 는 고른 답을 뺀 네 선지 모두, 선지마다 따로. 끝나면 JSON 읽힘 · 문항 수 = 입력 수 확인.
