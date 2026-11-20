# 은행 검수 — 명세(역할별 파일 · 출제자 가림 풀이)

> `bank-review-export.mjs` 가 낸 **자기 역할의 파일 하나만** 읽고 채운다. 다른 역할의 파일 · 판정을 열지 않는다.
> 세 역할의 뜻은 기존 3인 검수(`scripts/textbook/item-review-drain/_PROMPT.md`)와 같다. 여기서 더한 것은 넷이다:
> ① 역할마다 따로 읽는다(파일이 갈라져 있다) ② 출제자는 정답을 가린 채 먼저 푼다 ③ 판정마다 모델 · 세션을 적는다 ④ 만든 세션은 검수하지 않는다.

## 누가 무엇을 맡나(F1 §3 K1)
| 역할 | 맡는 쪽(문항을 claude 가 만들었을 때) | 파일 |
|---|---|---|
| `setter` 출제자 | **codex** — 만든 쪽과 다른 모델 | 1걸음 `blind/chunk-NN.setter.blind.json`(가림판만 든 폴더) → 2걸음 `chunk-NN.setter.json` |
| `analyst` 오답 분석가 | claude — **문항을 만든 세션이 아닌 새 세션** | `chunk-NN.analyst.json` |
| `tutor` 강사 | codex — setter 와 **다른 세션** | `chunk-NN.tutor.json` |
문항을 codex 가 만들었으면 둘을 바꾼다. 청크 머리의 `model` 이 맡을 모델이다 — 적재가 다르면 넣지 않는다.

## 출제자 — 두 걸음
1. **가림판**: 지문 · 발문 · 선지만 있다. 풀어서 문항마다 `blind_answer`(1~5)를 적고, 파일 머리에 `reviewer_model` · `reviewer_session` 을 적어 `blind/chunk-NN.setter.blind.out.json` 으로 저장한다. 이 걸음은 `blind/` 폴더 안에서만 일한다 — 그 폴더 밖의 파일을 열지 않는다.
2. `bank-review-reveal.mjs` 가 정답 · 해설을 붙인 `chunk-NN.setter.json` 을 연다(가림 답은 여기서 잠긴다 — 나중에 고칠 수 없다). **같은 세션**이 기존 명세대로 `verdict` · `findings` · `checked` 를 채워 `chunk-NN.setter.out.json` 으로 저장한다.
- 가림 답이 정답과 다르면 그 문항은 은행에 들어가지 못한다. 고른 답이 왜 달랐는지를 `findings` 에 적는다(정답이 둘로 읽히는가 · 근거가 없는가).

## 오답 분석가 · 강사
- 기존 명세의 그 역할 그대로. 정답 · 해설을 본다. `verdict` · `findings` · `checked` 를 채워 `chunk-NN.<역할>.out.json`.

## 문장 넣기(type = insert · S33)
- 선지가 없다. `payload.remaining` 은 지문에서 문장 하나를 뺀 나머지(차례 그대로), `payload.insert_sentence` 는 뺀 「주어진 문장」 이다.
- 자리 p = 주어진 문장이 `remaining[p]` 앞(= 앞에서 p번째 문장 바로 뒤)에 들어간다. 정답은 `answer_key.position`(1~5).
- 출제자 가림판: 어느 자리인지 풀어 `blind_answer` 에 p(1~5 정수)를 적는다.
- 세 역할이 보는 것: **넣을 자리가 하나뿐인가**(이웃 자리에 넣어도 말이 되면 revise 또는 fail) · 주어진 문장의 단서(지시어 · 대명사 · 연결어)가 앞뒤 문장과 실제로 물리는가 · 문장을 빼도 단서가 남아 답이 너무 뻔하지 않은가 · 해설(`answer_key.rationale_ko`)이 단서를 정확히 인용하고 다른 자리가 안 되는 이유를 말하는가.
- 고칠 수 있는 것은 해설뿐이다(문장은 지문이라 못 고친다). 자리가 하나로 안 정해지면 `fail`.

## 무관한 문장(type = irrelevant · 수능 35번)
- 선지가 없다. `payload.intro` 는 번호 없는 도입, `payload.sentences` 다섯이 차례로 ①~⑤ 다. 그 가운데 하나(정답 `answer_key.position`)는 집필 세션이 써 넣은 문장이고 나머지는 원문 그대로다.
- 출제자 가림판: 전체 흐름과 관계 없는 문장의 번호를 `blind_answer` 에 적는다(1~5 정수).
- 세 역할이 보는 것: **무관한 문장이 정확히 하나인가**(원문 문장 가운데 곁가지로 읽혀 답이 둘이 되는 것이 없는가) · 끼운 문장이 글의 핵심 낱말을 이어받아 그럴듯하지만 요점이 실제로 흐름에서 벗어나는가(낱말부터 엉뚱해 너무 뻔하지 않은가 · 반대로 흐름에 들어맞아 무관하지 않은가) · 끼운 문장이 사실 · 문법 · 수준에서 지문과 어울리는가 · 끼운 문장을 빼면 앞뒤가 매끄럽게 이어지는가 · 해설이 흐름과 이탈 지점을 영어 인용으로 정확히 짚는가.
- 고칠 수 있는 것은 해설뿐이다(원문 문장은 지문이라 못 고친다). 끼운 문장이 흠이면 `revise` 가 아니라 `fail` 로 두고 사유를 적는다 — 새 문장으로 다시 만든다.

## 글의 순서(type = order_choice · 수능 36 · 37번)
- `payload.passage` 는 주어진 글 + (A)(B)(C) 세 덩이, 선지는 고정 다섯(① (A)-(C)-(B) ② (B)-(A)-(C) ③ (B)-(C)-(A) ④ (C)-(A)-(B) ⑤ (C)-(B)-(A)). 정답은 `answer_key.answer`(1~5).
- 출제자 가림판: 차례를 풀어 `blind_answer` 에 번호(1~5)를 적는다.
- 세 역할이 보는 것: **차례가 하나뿐인가**(두 덩이를 맞바꿔도 말이 되면 revise 또는 fail) · 각 덩이의 첫 문장 단서(지시어 · 대명사 · 정관사 명사 · 연결어)가 앞 덩이에 실제로 물리는가 · 단서가 너무 드러나 첫 낱말만 보고 풀리지 않는가 · 해설이 단서를 영어로 인용하고 가장 헷갈리는 오답 차례가 왜 끊기는지 말하는가.
- 고칠 수 있는 것은 해설뿐이다(덩이 · 자르는 자리 · 선지는 원장 구간에 묶여 못 고친다). 차례가 하나로 안 정해지면 `fail`.

## 장문 지칭(type = long_reference)
- 지문은 원장 구간 그대로다. 선지 다섯 = 지문에서 글자 그대로 따온 구절 (a)~(e) — 각 구절 안의 가리키는 말이 `payload.referents[].expression` 이다. 정답은 `answer_key.answer`(1~5) · 원장 길 문항은 `answer_key.referents` 에 다섯이 가리키는 사람이 있다.
- 출제자 가림판: 가리키는 대상이 나머지 넷과 다른 자리를 풀어 `blind_answer`(1~5)에 적는다.
- 세 역할이 보는 것: **다섯이 각각 한 사람으로만 읽히는가**(두 사람 다로 읽히면 revise 또는 fail) · 넷이 정말 같은 사람인가 · 구절 안에 이름이 붙어 답이 거저 보이지 않는가 · 해설이 근거 영어를 인용해 다섯 모두의 대상을 밝히는가.
- 고칠 수 있는 것은 해설뿐이다(지문 · 구절은 못 고친다). 대상이 하나로 안 정해지는 자리가 있으면 `fail`.

## 글자
- `findings` · `checked` 는 **한국어**로 쓰고 파일은 **UTF-8(BOM 없이)** 로 저장한다. 한글이 `?` 로 바뀐 판정은 버려진다(러너가 그 호출을 실패로 치고 적재도 거른다) — 한글이 든 내용을 셸 명령줄의 문자열 인자로 넘겨 쓰지 말고 파일 쓰기 도구로 직접 쓴다. 저장한 뒤 다시 읽어 확인한다.
- 지문 자체의 흠(사실 · 인과 · 끊긴 결말)은 `findings` 에서 「지문:」 으로 시작해 선지 · 해설의 흠과 구별해 적는다(지문은 이 줄에서 고치지 못한다).

## 채우는 꼴(파일 머리 + 문항)
```json
{ "run": "…", "persona": "analyst", "model": "claude",
  "reviewer_model": "claude", "reviewer_session": "<이 세션의 이름>",
  "items": [ { "id": "…", "reviewed_digest": "…(고치지 않는다)", "verdict": "pass",
               "findings": [], "checked": ["오답 4개의 탈락 이유를 각각 확인"] } ] }
```

## 적재가 거르는 것(넣지 않고 사유를 찍는다)
정의 밖 역할 · 판정 / 모델 · 세션이 빔 / 만든 세션 · 문항을 고친 세션 / 맡을 모델과 다른 모델 / checked 없는 pass / 지적문 · 확인 기록에 한글 0자 / 판이 내보낸 판과 다름 /
출제자: 가림 답 없음 · 만든 쪽과 같은 모델 · 잠긴 가림 답 · 세션과 다름 / 한 문항에서 두 역할의 세션이 같음.

## 그다음
`bank-review-import.mjs --run <id> --commit` → `bank-item-sync.mjs --run <id> --commit`(상태 판정) → `bank-compose.mjs`.
`revise` 는 문항을 **한 번** 고쳐 세 역할을 다시 받는다(판이 바뀌므로 옛 판정은 저절로 세지 않는다): `bank-item-revise.mjs --export` → 집필 세션이 `revise/held.out.json` → `--apply … --reviser-session <세션> --commit` → sync → `bank-review-export.mjs --changed-only`. 고칠 수 있는 것은 선지 · 정답 · 해설뿐이다.
