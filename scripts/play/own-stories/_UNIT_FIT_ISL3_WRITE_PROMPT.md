# 섬 3 유닛 맞춤 이야기 — 글쓴이 지시 (열리는 책 12차 · 2026-12-24)

목적: 섬 3(파닉스 섬) 아이(섬 1~2 를 마친 8~10살 한국 첫 영어 학습자)가 **그 유닛을 배우는 동안 처음 만나는 읽어 줄 책**, 되도록 **혼자서도 읽을 수 있는 책**. 가진 책 575권을 섬 3 코스에 대면 30유닛 대부분에서 새로 열리는 책이 0권이다. 유닛마다 한 편을 써서 그 빈 곳을 메운다.
너는 글만 쓴다(맡은 유닛 파일 하나 출력). 저장소·DB·네트워크를 바꾸지 않는다.

## 입력

- `D:/workspace/Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-steps-isl23.json` — `units[]` 에서 `island: 3` 인 것(unitInIsland 1~30 · unit · title(파닉스 규칙) · `new_words` = 그 유닛에서 처음 배우는 낱말 · `learned_through` = 그 유닛 끝까지 배운 낱말 — 섬 1~2 포함).
- 그림 꾸러미 `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r12/packet3/packet.json` — `words[<낱말>]` = 그림 칸 파일(null = 그림 없음).
- **섬 3 낱말에는 아직 그림이 없다**(그림 칸 228개는 모두 섬 1~2 낱말). 쪽 그림은 섬 1~2 그림 칸으로만 고른다.

## 쪽 그림 — 섬 1·2 와 같은 방식(새 그림 없음)

- 쪽 그림 = 그림 칸 하나나 둘(`picture.words`, 흰 무대에 나란히 놓이는 **서로 떨어진 카드**).
- **쓰기 전에 쓸 그림 파일을 모두 Read 로 열어 본다.** 그림에 없는 것·다른 색·다른 개수를 글에 쓰지 않는다.
- 카드 두 장 쪽은 「둘 다 보인다」만 말한다 — in / on / with / 함께 하는 동작 같은 관계를 말하지 않는다.
- 동작은 그 동작 카드에 그려진 사람/동물이 주어일 때만. 수·복수는 그림 개수 그대로. 색은 실제 색이 맞을 때만.
- **섬 3 새 낱말을 쓰는 방법**(그림이 없으므로): ① 말하는 이의 생각·마음 말 — `I think` · `I like` · `I want` · `I need` · `I wish` · `I hope` · `I feel` · `I remember` · `I know` · `Look!` 처럼 그림에 보이지 않아도 되는 말로 그림 속 사물을 감싼다(`I think it is a cat.` `I want the cake.`). ② 그림에서 실제로 보이는 성질 — 크기·색·모양·온도가 그 카드와 맞을 때만(`It is a big, soft bed.` 는 침대 카드가 실제로 커 보이고 폭신해 보일 때만). ③ 그림 속 사람·동물이 하는 동작이 그 카드에 그려져 있을 때만. 그림에 없는 사물·장소·사건(ship, shop, school…)을 「있다」고 말하지 않는다. 그런 낱말은 생각·바람으로만(`I wish I had a ship.` 는 안 된다 — had 는 못 쓴다. `I want a ship.` 처럼 learned_through 안의 말로).

## 글 규칙(검사기 `unit-fit-check-isl3.mts` 가 그대로 잰다)

- **7~10쪽, 쪽마다 한두 문장**(문장 끝 `.` `!` `?`), 문장당 낱말 8개 이하.
- 낱말 = **그 유닛까지 배운 낱말(learned_through)** + 기능어 39개(`i me my you your we our it its he his she her they their a an the this that here there is am are was can do does and but or in on at to of with see`) + 새 낱말 셋까지(`premeet` — 되도록 0개). 복수 -s/-es 는 같은 낱말로 센다. learned_through 에 없는 낱말(동사 활용 -ed/-ing 포함)은 못 쓴다.
- **처음 나오는 코스가 그 유닛 안이어야 한다**: 그 유닛의 새 낱말을 이야기의 중심으로 여러 번(되도록 셋 이상 서로 다른 것) 쓴다. 새 낱말을 `premeet` 에 넣지 않는다.
- 되짚기 유닛 6·12·18·24·30(new_words 빈 것)은 구조상 앞 유닛에서 열린다. 유닛 제목의 규칙 묶음을 되짚되 **바로 앞 다섯 유닛의 새 낱말을 많이** 써서 바로 앞 유닛에서 열리게 한다.
- **파닉스 우선**: 그 유닛까지 배운 파닉스 규칙(유닛 제목 — sh·ch·th·이어진 자음·마법의 e·모음 짝꿍·r 모음 …)으로 읽을 수 있는 낱말을 앞세운다. 검사기가 「파닉스 %」(기능어 아닌 낱말 중 섬 2 전체 + 섬 3 그 유닛까지 새 낱말의 비율)를 보여 준다 — 높을수록 좋다. 특히 **그 유닛 규칙의 낱말**(예: a_e 유닛 = make·take·name·same·late)을 되풀이한다. 억지 말장난보다 바른 영어가 먼저.
- **혼자 읽기(98%)**: 검사기의 「혼자 읽기 ★」 = 그 유닛 안에서 혼자 읽기 기준도 넘는 편. 되도록 ★ 이 되게 쓴다(배운 낱말·기능어만, premeet 0). ★ 이 안 되면 왜인지(어느 낱말) 마지막 답에 적는다.
- 이야기가 되게: 되풀이 문형 + 작은 흐름(찾기·모으기·고르기·하루 차례·바람) + 끝쪽 살짝 비틀기. 한 쪽에 두 문장이면 둘째가 첫째를 이어 준다.
- 바른 영어(관사·복수·대문자). 아이용 — 겁주거나 슬프게 끝나지 않는다. 사람 이름은 쓰지 않는다. 다른 편과 사물·흐름·끝맺음을 다르게 한다(섬 2 통과 26편 `scripts/play/own-stories/unit-fit2-passed-20261224.json` 와도 겹치지 않게).

## 질문 하나(읽고 난 뒤 그림 고르기)

```json
"question": { "prompt_ko": "케이크는 어느 그림에 있었나요?", "choices": [0, 2, 3], "answer": 1,
  "evidence": { "illustration": 2, "basis": "text", "quote": "I want the cake." } }
```
- `choices` = 쪽 번호(0부터) 2~3개, 서로 그림이 달라야 한다 · `answer` = choices 안의 자리 · `evidence.illustration` = `choices[answer]` · `basis` = `text`/`picture` · 정답이 하나뿐(「무엇이 보였나요」로, 관계·동작·생각으로 묻지 않는다).

## 출력 · 스스로 검사

맡은 유닛을 모아 `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r12/stories/stories-<묶음>.json`:

```json
{ "writer": "<실제 모델 이름>", "stories": [
  { "id": "unit-fit3-<unit>", "unitNo": <unitInIsland>, "unit": "<unit id>", "title": "<영어 제목 · 배운 낱말·기능어만>", "title_ko": "<한국어 제목>",
    "premeet": [], "pages": [ { "n": 1, "picture": { "words": ["cake"] }, "text": "I see a cake. I want the cake!" } ],
    "question": { … }, "why_pictures": "쪽마다 그림 근거 한 줄씩" } ] }
```

모든 편이 `OK` 가 될 때까지 고친다(되짚기 유닛의 「다름(낱말 안 더하는 유닛)」은 실패 아님):

```
cd D:/workspace/Vocaflow-play-method/apps/web && node ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-check-isl3.mts <출력 파일>
```

마지막 답: 편마다 검사기 한 줄(읽어 주기·혼자 읽기 ★·파닉스 %), ★ 아닌 편의 까닭, 실제로 열어 본 그림 파일 수.
