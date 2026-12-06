# M5 적합도 전수 지침 (fit)

> 기준: `docs/csat-learner/method/criteria-v2.1.json`(+ `docs/csat-learner/method/M2_ROOTS.md`). 입력: 지정 회차의 `scripts/csat/method/m1b/in/<회차>.json` 또는 `scripts/csat/method/m4/in/<회차>.json`(지문 · 발문 · 선지 · 정답). 도표 문항은 `scripts/csat/method/m4/chart-fill/<회차>_<번호>.json` 값이 있으면 쓴다.
> 코드 · DB · 커밋 금지. 출력 파일 하나만. 영어는 `k` 번호로 가리키고 옮겨 적지 않는다(필요하면 6단어 이하). 원문 8단어 연속 0. 실존 강사 이름 · 구호 금지. 학습 효과 주장 금지.

## 문항마다 (`scripts/csat/method/m5/fit/<회차>.json`)
```
{ "exam": "<회차>", "criteria": "v2.1", "items": { "<id>": {
  "type": "<type_id>", "criteria_type": "<쓴 기준 유형 — 형제 합침이면 형제>",
  "fit": "통함|조건 밖|안 통함",
  "steps_k": [[걸음1 짚은 k], [걸음2 …]],
  "condition": "조건 밖이면 기준 conditions 의 when 문장 그대로 · 아니면 null",
  "lecture_note": "조건 밖 · 안 통함이면 강의 조각이 말할 한 문장 — 「이 문항은 기준이 깨지는 경우다, 그래서 …」꼴(학습자 말 · 40자 안팎 · 근거 말 금지) · 통함이면 null",
  "root_back": "조건 밖 · 안 통함이면 돌아갈 뿌리 R1~R4 · 아니면 null",
  "why": "안 통함이면 어느 걸음/물음이 왜 안 맞나 한 줄"
} } }
```
- 정답을 알고 보되, 판정은 「기준 걸음을 순서대로 밟으면 정답 근거에 닿는가」로 한다. 닿으면 통함, 기준 `conditions` 의 꼴로 닿으면 조건 밖, 어느 쪽도 아니면 안 통함.
- 끝나면 `node -e` 로 JSON 읽힘 · 문항 수 = 입력 문항 수를 확인한다.
