# 섬 2 유닛 맞춤 이야기 — 글쓴이 지시 (열리는 책 11차 · 2026-12-24)

목적: 섬 2(글자 섬) 아이(섬 1 을 마친 7~9살 한국 첫 영어 학습자)가 **그 유닛을 배우는 동안 처음 만나는 읽어 줄 책**. 지금 가진 책 575권을 섬 2 코스에 대면 섬 2 의 30유닛 중 29번째 유닛 전까지 새로 열리는 책이 0권이다. 유닛마다 한 편을 써서 그 빈 곳을 메운다.
너는 글만 쓴다(맡은 유닛의 파일 하나 출력). 저장소·DB·네트워크를 바꾸지 않는다.

## 입력

- `D:/workspace/Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-steps-isl23.json` — `units[]` 에서 `island: 2` 인 것(unitInIsland 1~30 · unit · title · courses[첫,끝] · `new_words` = 그 유닛에서 처음 배우는 낱말 · `learned_through` = 그 유닛 끝까지 배운 낱말 — 섬 1 낱말 포함). 앱이 아이에게 책을 여는 판정과 같은 자료다.
- 그림 꾸러미 `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r11/packet2/packet.json` — `words[<낱말>]` = 그 낱말 그림 칸 파일(null = 그림 없음: 색·수 낱말). 장면 그림은 없다.

## 쪽 그림 — 섬 1 과 같은 방식(새 그림을 만들지 않는다)

- 쪽 그림 = 낱말 그림 칸 하나나 둘(`picture.words`, 흰 무대에 나란히 놓이는 **서로 떨어진 카드**).
- **쓰기 전에 쓸 그림 파일을 모두 Read 로 열어 본다.** 그림에 없는 것·다른 색·다른 개수를 글에 쓰지 않는다. 그림 칸이 있는 낱말만 `picture.words` 에 쓴다.
- 카드 두 장 쪽은 「둘 다 보인다」만 말한다(`I see a bee and a ball.`) — in / on / with / 함께 하는 동작 같은 관계를 말하지 않는다.
- 동작은 그 동작 카드에 그려진 사람/동물이 주어일 때만. 수·복수는 그림 개수 그대로(같은 카드 둘 = 둘까지). 색은 카드 사물의 실제 색이 맞을 때만. 온도·느낌은 그 카드가 있는 쪽에서만.

## 글 규칙(검사기 `unit-fit-check-isl2.mts` 가 그대로 잰다)

- **6~10쪽, 쪽마다 한두 문장**(문장 끝 `.` `!` `?`), 문장당 낱말 8개 이하(6개 안팎 권장).
- 낱말 = **그 유닛까지 배운 낱말(learned_through)** + 기능어 39개(`i me my you your we our it its he his she her they their a an the this that here there is am are was can do does and but or in on at to of with see`) + **새 낱말 셋까지**(`premeet` 에 적는다 — 되도록 0개, 쓰면 그림에 실제로 보이는 것만). 복수 -s/-es 는 같은 낱말로 센다. learned_through 에 없는 낱말(동사 포함)은 못 쓴다 — 먼저 learned_through 를 다 읽고 쓸 수 있는 동사·형용사를 확인한다.
- **처음 나오는 코스가 그 유닛 안이어야 한다**: 새 낱말을 더하는 유닛은 그 유닛의 새 낱말을 이야기의 중심으로 여러 번(되도록 모두) 쓴다 — 새 낱말을 `premeet` 에 넣지 않는다(넣으면 앞 유닛에서 열린다).
- 새 낱말을 더하지 않는 유닛(new_words 가 빈 「되짚기」 6·12·18·24·30)은 구조상 앞 유닛에서 열린다. 유닛 제목의 글자 소리 주제(예: s a t p i n 낱말 되짚기)로 쓰되, **바로 앞 다섯 유닛의 새 낱말을 많이** 써서 바로 앞 유닛에서 열리게 한다.
- 글자 섬이므로 **그 유닛의 글자 소리로 시작하는 낱말을 앞세운다**(예: 「s 소리」 유닛 = sand·sea·sky·snow…). 다만 억지 말장난보다 바른 영어가 먼저다.
- 이야기가 되게: 되풀이 문형 + 작은 흐름(찾기·모으기·고르기·하루 차례) + 끝쪽 살짝 비틀기. 섬 1 보다 한 걸음 긴 글 — 한 쪽에 두 문장이면 둘째 문장이 첫 문장을 이어 준다(`I see a key. It is my key!`).
- 바른 영어(관사·복수·대문자). 아이용 — 겁주거나 슬프게 끝나지 않는다. 사람 이름은 쓰지 않는다.
- 같은 섬 2 의 다른 편과 같은 글이 되지 않게 한다(사물·흐름·끝맺음을 다르게).

## 질문 하나(읽고 난 뒤 그림 고르기)

```json
"question": { "prompt_ko": "열쇠는 어느 그림에 있었나요?", "choices": [0, 2, 3], "answer": 1,
  "evidence": { "illustration": 2, "basis": "text", "quote": "I see a key." } }
```
- `choices` = 쪽 번호(0부터) 2~3개, 서로 그림이 달라야 한다 · `answer` = choices 안의 자리(0부터) · `evidence.illustration` = `choices[answer]` · `basis` = `text` 또는 `picture` · `prompt_ko` 쉬운 한국어. 정답이 하나뿐이어야 한다(관계·동작으로 묻지 말고 「무엇이 보였나요」로).

## 출력 · 스스로 검사

맡은 유닛마다 이야기 하나를 모아 `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r11/stories/stories-<묶음>.json`:

```json
{ "writer": "<실제 모델 이름>", "stories": [
  { "id": "unit-fit2-<unit>", "unitNo": <unitInIsland>, "unit": "<unit id>", "title": "<영어 제목 · 배운 낱말·기능어만>", "title_ko": "<한국어 제목>",
    "premeet": [], "pages": [ { "n": 1, "picture": { "words": ["key"] }, "text": "I see a key. It is my key!" } ],
    "question": { … }, "why_pictures": "쪽마다 그림 근거 한 줄씩" } ] }
```

다 쓰면 검사기를 돌려 **모든 편이 `OK`** 가 될 때까지 고친다(되짚기 유닛의 「다름(낱말 안 더하는 유닛)」 표시는 실패가 아니다 — issues 가 비면 OK):

```
cd D:/workspace/Vocaflow-play-method/apps/web && node ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-check-isl2.mts <출력 파일>
```

마지막 답에는 편마다 검사기 한 줄(처음 코스·유닛)과, 그림을 실제로 열어 본 파일 수를 적는다.
