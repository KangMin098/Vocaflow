# 은행 검수 — 명세(역할별 파일 · 출제자 가림 풀이)

> `bank-review-export.mjs` 가 낸 **자기 역할의 파일 하나만** 읽고 채운다. 다른 역할의 파일 · 판정을 열지 않는다.
> 세 역할의 뜻은 기존 3인 검수(`scripts/textbook/item-review-drain/_PROMPT.md`)와 같다. 여기서 더한 것은 넷이다:
> ① 역할마다 따로 읽는다(파일이 갈라져 있다) ② 출제자는 정답을 가린 채 먼저 푼다 ③ 판정마다 모델 · 세션을 적는다 ④ 만든 세션은 검수하지 않는다.

## 누가 무엇을 맡나(F1 §3 K1)
| 역할 | 맡는 쪽(문항을 claude 가 만들었을 때) | 파일 |
|---|---|---|
| `setter` 출제자 | **codex** — 만든 쪽과 다른 모델 | 1걸음 `blind/chunk-NN.setter.blind.json`(가림판만 든 폴더) → 2걸음 `chunk-NN.setter.json` |
| `analyst` 오답 분석가 | 청크 model 배정 — **문항을 만든 세션이 아닌 새 세션** | `chunk-NN.analyst.json` |
| `tutor` 강사 | codex — setter 와 **다른 세션** | `chunk-NN.tutor.json` |
문항을 codex 가 만들었으면 둘을 바꾼다. 청크 머리의 `model` 이 맡을 모델이다 — 적재가 다르면 넣지 않는다.

2026-11-23 사용자 승인에 따른 Codex 인계 회차는 `bank-review-export.mjs --codex-review`로 세 역할을 Codex에 배정한다. 각 역할은 `bank-codex-review.mjs --persona setter|analyst|tutor`가 띄우는 별도 프로세스가 실제로 읽고 판정한다. 제작·수정 세션은 검수하지 않고, 세 역할의 세션도 모두 다르다. setter의 가림 답과 공개 검수는 잠긴 같은 세션 식별자를 유지한다. 같은 Codex 제작·검수는 `codex-runs.jsonl`의 blind/open·analyst·tutor 네 성공 호출과 현재 입출력 파일 SHA-256이 모두 맞아야 한다. 검증된 증거는 문항의 현재 digest와 함께 review_summary에 남긴다. 기존 회차의 배정과 검수 기록은 변경하지 않는다. 모델은 실제 사용한 `codex`로 기록하며 `claude`로 바꿔 적지 않는다.

## 단건 stdin transport (2026-11-23)

`bank-codex-review.mjs --transport stdin-readonly`는 기존 K1 단건 입력을 runner가 읽어 stdin으로 고정하고, 별도 `codex exec --sandbox read-only --json -`를 호출한다. 모델은 파일·셸·MCP·웹 도구를 쓰지 않고 JSON 하나를 최종 응답으로 반환한다. blind에는 가림판만 전달하고 공개 역할에는 이 명세와 자기 역할 입력만 전달한다. 모델·인증·보호 설정은 바꾸지 않는다. 기본 file transport와 기존 회차는 유지한다.

runner는 현재 manifest/digest·maker/reviser 배제·역할별 세션·잠긴 blind 답을 확인하고, 실제 native 세션/완료 이벤트와 변경 불가 필드·한국어 판정·입력 SHA를 검증한 뒤에만 canonical `.out.json`을 새로 쓴다. exit0이어도 결과가 없거나 도구를 호출하거나 판이 바뀌면 실패다. `native-stdin/<역할-단계-UUID>/`에 prompt·stdout·stderr·receipt를 보존하고 실제 입출력/영수증 SHA를 `codex-runs.jsonl`에 기록한다. 테스트용 fixture는 실제 K1 증거가 아니다.

실행은 기존 승인 조율이 맡는다. blind 성공 → `bank-review-reveal.mjs` → 같은 잠긴 논리 세션의 setter open, 서로 다른 analyst/tutor의 총 네 성공 호출을 유지한다. 실패 자료를 덮거나 재출제하지 않는다. 검수 import/sync 전에는 admitted·권수에 산입하지 않는다. 실제 read-only CLI 성공은 별도 실행 증거로만 확인한다.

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
- 세 역할 공통 기준(화제 유지): 끼운 문장은 **같은 화제 안에서 초점 · 방향만 어긋난 문장**이어야 한다. 화제를 통째로 바꾸는 문장(다른 대상 · 다른 분야로 넘어감)은 「너무 쉬움」 이다 → 끼운 문장은 고칠 수 없으니 `fail`(사유 「화제 전환 · 너무 쉬움」) — 새 문항으로 다시 쓴다.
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

## 함축(implication · 수능 21번)
- 밑줄은 **비유 · 압축 표현**이어야 한다. 글자 그대로의 사실 · 행동 묘사 밑줄은 `fail`(밑줄은 지문이라 못 고친다).
- 정답은 밑줄의 낱말을 되풀이하지 않고 글의 논지에서 추론한 뜻을 말한다. 밑줄 앞뒤 한 문장을 바꿔 쓴 것뿐이면 표면 대응이다.
- 오답 가운데 **밑줄을 글자 그대로 읽은 함정**이 하나 있어야 한다 · 오답마다 탈락 이유가 따로 있어야 한다.
- **표면 대응(본문 한 문장과 선지 낱말 맞추기)만으로 풀리면 `fail`** — 새 구간으로 다시 만든다.

## 선지 규칙(유형 공통 · 2026-11-21 · 정본 `scripts/textbook/choice-rule.mjs`)
세 역할 모두 선지가 있는 문항에서 이것을 본다. 어기면 `revise`(선지 · 정답 · 해설은 고칠 수 있다), 고쳐도 표면 대응을 벗어날 수 없으면 `fail`.
- 정답은 논지를 **추상화해 바꿔 말한다** — 지문 낱말 · 구를 옮기지 않는다(특히 결론 문장 · 빈칸 앞뒤 문장). 빈칸은 예외(정답 = 지운 말)지만 앞뒤 문장이 같은 말로 되풀이하는 자리의 빈칸은 흠이다.
- 오답은 「부분만 맞음 · 과잉 일반화 · 통념 · 원인과 결과 뒤집기」 에서 나온다. **화제 이탈 오답은 많아야 하나.**
- **절대어**(only · never · always · all · every · 전혀 · 늘 · 항상 · 모든 · 오직)가 선지에 있으면 소거 단서다 → `revise`.
- 어휘: 바꾼 낱말이 같은 문장의 although · but · not A but B 표지로 바로 뒤집혀 보이면(한 절 안에서 풀림) `revise`.
- 정답 자리는 권 안에서 고르게(같은 번호가 꼭지 안에서 이어지지 않게).
- 본보기(F 가 꼽은 좋은 문항): 0050fafe · 87b83fe7 · 747023eb · d417ece8 · 89423532 · fd0150be · e8f967f4 · 7fefad2b · 5070197f · 90a600ef.

## 선지만 풀이(진단만 · 탈락 사유 아님 · type 이 insert · order · order_choice · irrelevant · long_reference · vocab_choice 이면 면제)
- `bank-review-export.mjs` 가 `optonly/chunk-NN.options.json`(발문 · 선지만) 과 `optonly-last/chunk-NN.last_sentence.json`(발문 · 선지 · 지문 마지막 문장) 을 낸다. 지문 · 정답 · 해설은 없다.
- 차례마다 **새 Claude 세션 하나**(문항을 만든 · 고친 세션이 아니고, 두 차례가 서로 다른 세션)가 그 폴더 안의 파일 하나만 읽는다. 다른 폴더 · 다른 역할 파일을 열지 않는다.
- 선지 낱말 · 상식 · 소거로 가장 그럴듯한 답을 `optonly_answer`(1~5)에 적는다. 근거가 전혀 없으면 찍지 말고 0. 파일 머리에 `reviewer_model: "claude"` · `reviewer_session` 을 적어 `chunk-NN.<차례>.out.json` 으로 같은 폴더에 저장한다.
- `bank-item-sync.mjs` 가 읽어 `review_summary.options_only_judgement`(solvedBy · complete)에 **진단으로만** 남긴다 — 상태를 바꾸지 않고 탈락 사유가 아니다. 보정(2026-11-21): 평가원 기출 38/40 · F 좋은 문항 8/8 이 선지만으로 풀려 좋은 문항과 나쁜 문항을 가르지 못했다. `--require-optonly` 는 무시된다.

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
출제자: 가림 답 없음 · 만든 쪽과 같은 모델(위 Codex 실행 증거 예외 외) · 잠긴 가림 답 · 세션과 다름 / 한 문항에서 두 역할의 세션이 같음.

## 그다음
`bank-review-import.mjs --run <id> --commit` → `bank-item-sync.mjs --run <id> --commit`(상태 판정 · 선지만 풀이는 진단 기록) → `bank-compose.mjs`.
`revise` 는 문항을 **한 번** 고쳐 세 역할을 다시 받는다(판이 바뀌므로 옛 판정은 저절로 세지 않는다): `bank-item-revise.mjs --export` → 집필 세션이 `revise/held.out.json` → `--apply … --reviser-session <세션> --commit` → sync → `bank-review-export.mjs --changed-only`. 고칠 수 있는 것은 선지 · 정답 · 해설뿐이다.
