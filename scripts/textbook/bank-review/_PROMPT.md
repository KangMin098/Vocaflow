# 은행 검수 — 명세(역할별 파일 · 출제자 가림 풀이)

> `bank-review-export.mjs` 가 낸 **자기 역할의 파일 하나만** 읽고 채운다. 다른 역할의 파일 · 판정을 열지 않는다.
> 세 역할의 뜻은 기존 3인 검수(`scripts/textbook/item-review-drain/_PROMPT.md`)와 같다. 여기서 더한 것은 넷이다:
> ① 역할마다 따로 읽는다(파일이 갈라져 있다) ② 출제자는 정답을 가린 채 먼저 푼다 ③ 판정마다 모델 · 세션을 적는다 ④ 만든 세션은 검수하지 않는다.

## 누가 무엇을 맡나(F1 §3 K1)
| 역할 | 맡는 쪽(문항을 claude 가 만들었을 때) | 파일 |
|---|---|---|
| `setter` 출제자 | **codex** — 만든 쪽과 다른 모델 | 1걸음 `chunk-NN.setter.blind.json` → 2걸음 `chunk-NN.setter.json` |
| `analyst` 오답 분석가 | claude — **문항을 만든 세션이 아닌 새 세션** | `chunk-NN.analyst.json` |
| `tutor` 강사 | codex — setter 와 **다른 세션** | `chunk-NN.tutor.json` |
문항을 codex 가 만들었으면 둘을 바꾼다. 청크 머리의 `model` 이 맡을 모델이다 — 적재가 다르면 넣지 않는다.

## 출제자 — 두 걸음
1. **가림판**: 지문 · 발문 · 선지만 있다. 풀어서 문항마다 `blind_answer`(1~5)를 적고, 파일 머리에 `reviewer_model` · `reviewer_session` 을 적어 `chunk-NN.setter.blind.out.json` 으로 저장한다. 정답을 찾으려고 다른 파일을 보지 않는다.
2. `bank-review-reveal.mjs` 가 정답 · 해설을 붙인 `chunk-NN.setter.json` 을 연다(가림 답은 여기서 잠긴다 — 나중에 고칠 수 없다). **같은 세션**이 기존 명세대로 `verdict` · `findings` · `checked` 를 채워 `chunk-NN.setter.out.json` 으로 저장한다.
- 가림 답이 정답과 다르면 그 문항은 은행에 들어가지 못한다. 고른 답이 왜 달랐는지를 `findings` 에 적는다(정답이 둘로 읽히는가 · 근거가 없는가).

## 오답 분석가 · 강사
- 기존 명세의 그 역할 그대로. 정답 · 해설을 본다. `verdict` · `findings` · `checked` 를 채워 `chunk-NN.<역할>.out.json`.

## 채우는 꼴(파일 머리 + 문항)
```json
{ "run": "…", "persona": "analyst", "model": "claude",
  "reviewer_model": "claude", "reviewer_session": "<이 세션의 이름>",
  "items": [ { "id": "…", "reviewed_digest": "…(고치지 않는다)", "verdict": "pass",
               "findings": [], "checked": ["오답 4개의 탈락 이유를 각각 확인"] } ] }
```

## 적재가 거르는 것(넣지 않고 사유를 찍는다)
정의 밖 역할 · 판정 / 모델 · 세션이 빔 / 만든 세션 / 맡을 모델과 다른 모델 / checked 없는 pass / 판이 내보낸 판과 다름 /
출제자: 가림 답 없음 · 만든 쪽과 같은 모델 · 잠긴 가림 답 · 세션과 다름 / 한 문항에서 두 역할의 세션이 같음.

## 그다음
`bank-review-import.mjs --run <id> --commit` → `bank-item-sync.mjs --run <id> --commit`(상태 판정) → `bank-compose.mjs`.
`revise` 는 문항을 고쳐 **세 역할을 다시** 받는다(판이 바뀌므로 옛 판정은 저절로 세지 않는다).
