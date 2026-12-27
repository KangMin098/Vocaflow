# 섬 5·6 유닛 맞춤 이야기 — 글쓴이 지시 (29차 · 2026-12-27)

목적: 섬 5(문장 섬)·섬 6(이야기 섬) 아이(섬 1~4 를 마친 9~11살 한국 영어 학습자 · 초5~초6 수준)가 **그 유닛을 배우는 동안 처음 만나는 읽어 줄 책**, 되도록 **혼자서도 읽을 수 있는 책**. 유닛마다 한 편을 써서 섬 5·6 의 유닛마다 책 하나가 열리게 한다.
너는 글만 쓴다(맡은 유닛을 파일 하나로 출력). 저장소·DB·네트워크를 바꾸지 않는다.

## 입력

- 낱말 범위 `D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-steps-isl5-6.json` — `units[]`(섬 5 30개 다음 섬 6 30개):
  `island`(5·6) · `unitInIsland`(1~30) · `unit` · `title`(그 유닛 주제) · `frame`(섬 5 = 그 유닛 문형 예 `I like ~.` `How many ~?` · 섬 6 = 글 갈래 예 `까닭 because` `따옴표 대화`) · `focus` ·
  `new_words` = 그 유닛에서 처음 나오는 낱말 · `roles[낱말]` = picture(그림 받을 낱말 — 아래 참고) / plain / sight(사이트 워드) · `sight_popped` = 그 유닛 터뜨리기 활동이 실제로 보여 준 사이트 워드 · `review`(새 낱말 없는 되짚기) · `learned_through` = 그 유닛 끝까지 배운 낱말(섬 1~4 와 섬 4 사이트 워드 95개 포함).
  이 파일은 커서 통째로 읽지 말고 node 로 맡은 유닛만 뽑아 본다:
  `node -e "const j=require('<경로>');for(const u of j.units.filter(u=>u.island===I&&u.unitInIsland>=A&&u.unitInIsland<=B))console.log(JSON.stringify({...u,learned_through:undefined}))"`
  낱말이 배운 범위 안인지는 `node -e "const j=require('<경로>');const u=j.units.find(u=>u.island===I&&u.unitInIsland===N);const s=new Set(u.learned_through);console.log(['word1','word2'].map(w=>w+':'+s.has(w)).join(' '))"` 로 확인한다.
- 그림 꾸러미 `C:/Users/kille/AppData/Local/Temp/claude/ab709ecb0589c9ae/97589042-002c-4bd2-882f-a81d850d8126/scratchpad/r29/packet56/packet.json` — `words[<낱말>]` = 그림 칸 PNG 경로(null = 그림 없음) · `from[<낱말>]` = 어느 섬 그림인지. 그림이 있는 낱말은 445개(섬 1 55 · 섬 2 173 · 섬 3 56 · 섬 4 161)이다. 시트에 그림이 아직 없는 빈 칸(섬 3 의 like · want · look · cook … 와 섬 4 의 alien · yam 등 207개)은 null 로 뺐다 — 섬 4 꾸러미(packet4)에는 이 빈 칸이 그림처럼 들어 있었으니 섬 4 쪽 그림을 옮겨 쓰지 말고 이 꾸러미로 다시 확인한다.
- **섬 5·6 낱말에는 아직 그림이 없다**(roles 가 picture 여도 그림 파일이 아직 없다 · `units[].new_with_picture` 가 모두 빈 칸). 쪽 그림은 꾸러미에 PNG 가 있는 낱말로만 고른다.

## 쪽 그림 — 섬 1~4 와 같은 방식(새 그림 없음)

- 쪽 그림 = 그림 칸 하나나 둘(`picture.words`, 흰 무대에 나란히 놓이는 **서로 떨어진 카드**).
- **쓰기 전에 쓸 그림 파일을 모두 Read 로 열어 본다.** 그림에 없는 것·다른 색·다른 개수를 글에 쓰지 않는다.
- **카드 이름을 바꾸지 않는다** — 그림 속 것을 다른 이름으로 부르지 않는다. `Look at the tree. I think it is an oak.` 은 「그 나무가 참나무」라는 말이라 불일치다. 쪽마다 그 카드를 바른 이름(꾸러미의 낱말)으로 한 번은 말해 준다.
- **그림이 보여 주는 것 밖의 사실을 말하지 않는다** — 사실 문장(I see X · Here is X · It is X · X runs · 색·수·크기·재료·성격·이름)은 그 쪽 그림에 맞아야 한다. 김이 나는 수프는 `hot` 이라 해도 되지만, 목도리를 `wool` 이라 하거나 개를 `careful` 이라 하지 않는다.
- **두 카드 사이 관계를 말하지 않는다** — 카드 두 장 쪽은 「둘 다 보인다」만 말한다. in / on / under / with / next to / 함께 하는 동작 / 누가 누구에게 하는 일 / 크기 견주기를 두 카드 사이에 쓰지 않는다.
- **견주는 말(-er · than · more)은 견주는 둘이 모두 그 쪽 그림에 있을 때만** 쓴다(섬 6 `비교 -er` 유닛도 같다). 그리고 둘의 크기·길이 차이가 카드에서 실제로 보여야 한다 — 카드끼리 크기 비율은 정해져 있지 않으므로, 같은 카드 안에 둘이 다 그려진 경우가 아니면 견주는 사실 문장 대신 바람·물음으로 쓴다(`Is the bus taller than the car? I think so!` 는 생각 문장이다 · `bigger` 는 섬 6 끝까지 배운 낱말에 없다).
- 동작은 그 동작 카드에 그려진 사람/동물이 주어일 때만. 수·복수는 그림 개수 그대로. 색은 실제 색이 맞을 때만.
- **섬 5·6 새 낱말을 쓰는 방법**(그림이 없으므로): ① 말하는 이의 생각·마음 말 — `I think` · `I like` · `I want` · `I need` · `I hope` · `I know` · `Can I …?` 처럼 그림에 보이지 않아도 되는 말로 감싼다(`I want a rope and a tool.` `I hope we see an oak.` 는 그 쪽 그림이 무엇이든 「있다」고 말하지 않는다). ② 그림에서 실제로 보이는 성질 — 그 카드와 맞을 때만. ③ 그림 속 사람·동물이 하는 동작이 그 카드에 그려져 있을 때만. 그림에 없는 사물을 「있다·보인다」고 말하지 않는다. 생각·마음 말에 쓰는 동사도 learned_through 안이어야 한다(확인하고 쓴다).

## 글 규칙(검사기 `unit-fit-check-isl5-6.mts` 가 그대로 잰다)

| | 섬 5 | 섬 6 |
|---|---|---|
| 쪽 | 7~10 | 7~12 |
| 쪽마다 문장(끝 `.` `!` `?` · 섬 6 은 `."` `!"` `?"` 도) | 1~2 | 1~3 |
| 문장당 낱말(겉 낱말 · don't 는 한 낱말) | 10 이하 | 12 이하 |

- 한도의 까닭은 검사기 머리 주석에 있다(섬 5 코스 문장은 2~7 낱말이라 섬 4 와 같은 한도 · 섬 6 은 because · 대화 · first 같은 두 마디 글 갈래라 한 칸 넓힘). 한도까지 채울 필요는 없다 — 짧은 문장이 낫다.
- 낱말 = **그 유닛까지 배운 낱말(learned_through)** + 기능어 39개(`i me my you your we our it its he his she her they their a an the this that here there is am are was can do does and but or in on at to of with see`) + 새 낱말 셋까지(`premeet` — 되도록 0개). 복수 -s/-es 는 같은 낱말로 센다. 줄임꼴은 앱처럼 풀어서 센다(don't → do + not · I'm → i + am · let's → let + us · it's → it + is). learned_through 에 없는 낱말(동사 활용 -ed/-ing 포함)은 못 쓴다.
- 알아 둘 빈칸(29차 잰 값): `let` `us` 가 없어 섬 5 `Let's ~.` 문형(i5-l23-u4)은 그대로 못 쓴다 · `color`(i5-l24-u3) · `doing`(i5-l24-u5) 과 -ing 꼴(`I'm ~ing.`)도 없다 · 섬 6 끝까지 `then` `next` `said` `says` `asked` `love` `dear` `last` 가 없다(섬 6 `first·then` · 따옴표 대화 · 편지 유닛). 이런 문형·갈래는 배운 낱말로 바꿔 쓰거나(`First, … After that, …` · `"Can I help?" I ask.` · `Here is a letter for Dad.`) 꼭 필요하면 premeet 하나로 쓴다.
- **처음 나오는 코스가 그 유닛 안이어야 한다**: 그 유닛의 새 낱말을 이야기의 중심으로 여러 번(되도록 넷 이상 서로 다른 것) 쓴다. 새 낱말을 `premeet` 에 넣지 않는다.
- 되짚기 유닛(`review: true` — 섬 5 i5-l24-u6 · i5-l25-u6, 섬 6 의 u6 다섯)은 구조상 앞 유닛에서 열린다. 유닛 제목의 주제를 되짚되 **바로 앞 다섯 유닛의 새 낱말을 많이** 써서 바로 앞 유닛에서 열리게 한다(검사기 「다름(낱말 안 더하는 유닛)」은 실패 아님). 섬 5 i5-l21-u6 · i5-l22-u6 · i5-l23-u6 은 되짚기 유닛이지만 사이트 워드 하나(energy · add · bill)를 새로 터뜨려 `review: false` 다 — 그 낱말을 써야 그 유닛에서 열린다.
- **섬 5 — 문형 우선**: 그 유닛의 `frame` 문형을 이야기 뼈대로 되풀이한다(`I can ~.` 유닛이면 `I can go anywhere!` `I can be careful.` `I can laugh and play.`). 그 유닛의 `sight_popped` 사이트 워드도 되도록 넣는다. 물음 문형(`Can you ~?` `Where is ~?` `How many ~?`)은 물음·대답 짝으로 쓴다. 대답은 그림에 맞아야 한다(`How many fish? I see one fish.` 는 물고기 카드가 한 마리일 때만).
- **섬 6 — 글 갈래 우선**: 그 유닛의 `frame`(글 갈래)을 따른다 — 인물 찾기(누가 나오나) · 배경(어디·언제) · 일어난 순서(First … After that …) · 까닭(because) · 문제와 해결 · 따옴표 대화(`"Can I help?" I ask.`) · 일기(`Today I …`) · 설명글(사실은 그림에 맞는 것만) · 편지 · 짧은 시·운율 · 옛이야기 · 사실과 상상(상상은 `I think` · `I hope` 로) · 다른 결말 · 자기소개. 섬 6 은 사이트 워드가 없다.
- **혼자 읽기(98%)**: 검사기의 「혼자 읽기 ★」 = 그 유닛 안에서 혼자 읽기 기준도 넘는 편. 되도록 ★ 이 되게 쓴다(배운 낱말·기능어만, premeet 0). ★ 이 안 되면 왜인지 마지막 답에 적는다.
- 이야기가 되게: 되풀이 문형 + 작은 흐름(찾기·모으기·고르기·하루 차례·바람·물음과 대답·까닭) + 끝쪽 살짝 비틀기. 한 쪽에 두세 문장이면 뒤 문장이 앞 문장을 이어 준다. 9~11살에게 너무 아기 같지 않게 — 작은 유머·마음·까닭을 담는다.
- 바른 영어(관사·복수·대문자). 이름처럼 쓴 가족말(Mom · Dad)은 대문자. 아이용 — 겁주거나 슬프게 끝나지 않는다(steal · thief · monster · army 같은 새 낱말은 바람·놀이로 순하게, 무섭게 쓰지 않는다). 사람 이름은 쓰지 않는다. 다른 상표·작품·캐릭터 이름 금지. 다른 편과 사물·흐름·끝맺음을 다르게 한다(섬 2·3 통과 편 `scripts/play/own-stories/unit-fit2-passed-20261224.json` · `unit-fit3-passed-r13-20261224.json` 과도 겹치지 않게 — 제목만 훑어본다).

## 질문 하나(읽고 난 뒤 그림 고르기)

```json
"question": { "prompt_ko": "물고기는 어느 그림에 있었나요?", "choices": [0, 2, 4], "answer": 1,
  "evidence": { "illustration": 2, "basis": "text", "quote": "Look at the fish!" } }
```
- `choices` = 쪽 번호(0부터) 2~3개, 서로 그림이 달라야 한다 · `answer` = choices 안의 자리 · `evidence.illustration` = `choices[answer]` · `basis` = `text`/`picture` · `quote` 는 정답 쪽 글에 그대로 있어야 한다(검사기가 본다) · 정답이 하나뿐(「무엇이 보였나요」로, 관계·동작·생각으로 묻지 않는다).

## 출력 · 스스로 검사

맡은 유닛을 모아 `C:/Users/kille/AppData/Local/Temp/claude/ab709ecb0589c9ae/97589042-002c-4bd2-882f-a81d850d8126/scratchpad/r29/stories/stories-isl56-<묶음>.json`:

```json
{ "writer": "<실제 모델 이름>", "stories": [
  { "id": "unit-fit<섬>-<unit>", "island": 5, "unitNo": <unitInIsland>, "unit": "<unit id>", "title": "<영어 제목 · 배운 낱말·기능어만>", "title_ko": "<한국어 제목>",
    "premeet": [], "pages": [ { "n": 1, "picture": { "words": ["beach"] }, "text": "I see the beach. I can go anywhere!" } ],
    "question": { … }, "why_pictures": "쪽마다 그림 근거 한 줄씩" } ] }
```

모든 편이 `OK` 가 될 때까지 고친다:

```
cd D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web && node ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-check-isl5-6.mts <출력 파일>
```

마지막 답(짧게): 편마다 검사기 한 줄, ★ 아닌 편의 까닭, 쓴 premeet 와 그 까닭, 실제로 열어 본 그림 파일 수.
