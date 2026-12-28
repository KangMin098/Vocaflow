# 섬 4 유닛 맞춤 이야기 — 글쓴이 지시 (29차 · 2026-12-27)

목적: 섬 4(낱말 섬) 아이(섬 1~3 을 마친 8~10살 한국 첫 영어 학습자)가 **그 유닛을 배우는 동안 처음 만나는 읽어 줄 책**, 되도록 **혼자서도 읽을 수 있는 책**. 유닛마다 한 편을 써서 섬 4 의 유닛마다 책 하나가 열리게 한다.
너는 글만 쓴다(맡은 유닛을 파일 하나로 출력). 저장소·DB·네트워크를 바꾸지 않는다.

## 입력

- 낱말 범위 `D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-steps-isl4.json` — `units[]`(unitInIsland 1~30 · unit · title(그 유닛 주제) · `new_words` = 그 유닛에서 처음 나오는 낱말 · `roles[낱말]` = picture(그림 낱말) / plain / relation(자리·관계 말) / sight(사이트 워드) · `learned_through` = 그 유닛 끝까지 배운 낱말 — 섬 1~3 포함).
  이 파일은 커서 통째로 읽지 말고 node 로 맡은 유닛만 뽑아 본다:
  `node -e "const j=require('<경로>');for(const u of j.units.filter(u=>u.unitInIsland>=A&&u.unitInIsland<=B))console.log(JSON.stringify({...u,learned_through:undefined}))"`
  낱말이 배운 범위 안인지는 `node -e "const j=require('<경로>');const s=new Set(j.units[N-1].learned_through);console.log(['word1','word2'].map(w=>w+':'+s.has(w)).join(' '))"` 로 확인한다.
- 그림 꾸러미 `C:/Users/kille/AppData/Local/Temp/claude/ab709ecb0589c9ae/97589042-002c-4bd2-882f-a81d850d8126/scratchpad/r29/packet4/packet.json` — `words[<낱말>]` = 그림 칸 PNG 경로(null = 그림 없음). 그림이 있는 낱말은 463개이고 모두 섬 1~3 낱말이다.
- **섬 4 낱말에는 아직 그림이 없다.** 쪽 그림은 꾸러미에 PNG 가 있는 낱말로만 고른다.

## 쪽 그림 — 섬 1~3 과 같은 방식(새 그림 없음)

- 쪽 그림 = 그림 칸 하나나 둘(`picture.words`, 흰 무대에 나란히 놓이는 **서로 떨어진 카드**).
- **쓰기 전에 쓸 그림 파일을 모두 Read 로 열어 본다.** 그림에 없는 것·다른 색·다른 개수를 글에 쓰지 않는다.
- 카드 두 장 쪽은 「둘 다 보인다」만 말한다 — in / on / under / with / 함께 하는 동작 같은 관계를 말하지 않는다(관계 말 relation 은 그림 관계를 말하는 데 쓰지 않는다).
- 동작은 그 동작 카드에 그려진 사람/동물이 주어일 때만. 수·복수는 그림 개수 그대로. 색은 실제 색이 맞을 때만.
- **섬 4 새 낱말을 쓰는 방법**(그림이 없으므로): ① 말하는 이의 생각·마음 말 — `I think` · `I like` · `I want` · `I need` · `I hope` · `I know` · `Look!` 처럼 그림에 보이지 않아도 되는 말로 감싼다(`I want a crayon.` `I hope I see an owl.` 는 그 쪽 그림이 무엇이든 「있다」고 말하지 않는다). **그림 속 것을 다른 이름으로 부르지 않는다** — `I think it is an owl.` 을 새 카드 아래 쓰면 「그 새가 부엉이」라는 말이라 불일치다(29차 고침: 처음 지시에 이것을 허용 예로 적은 것은 잘못). 쪽마다 그 카드를 바른 이름으로 한 번은 말해 주면 흐름이 그림과 이어진다. ② 그림에서 실제로 보이는 성질 — 그 카드와 맞을 때만. ③ 그림 속 사람·동물이 하는 동작이 그 카드에 그려져 있을 때만. 그림에 없는 사물을 「있다·보인다」고 말하지 않는다(`I see a deer.` 는 사슴 그림이 있을 때만). 생각·마음 말에 쓰는 동사도 learned_through 안이어야 한다(확인하고 쓴다).

## 글 규칙(검사기 `unit-fit-check-isl4.mts` 가 그대로 잰다)

- **7~10쪽, 쪽마다 한두 문장**(문장 끝 `.` `!` `?`), 문장당 낱말 10개 이하.
- 낱말 = **그 유닛까지 배운 낱말(learned_through)** + 기능어 39개(`i me my you your we our it its he his she her they their a an the this that here there is am are was can do does and but or in on at to of with see`) + 새 낱말 셋까지(`premeet` — 되도록 0개). 복수 -s/-es 는 같은 낱말로 센다. learned_through 에 없는 낱말(동사 활용 -ed/-ing 포함)은 못 쓴다.
- **처음 나오는 코스가 그 유닛 안이어야 한다**: 그 유닛의 새 낱말을 이야기의 중심으로 여러 번(되도록 셋 이상 서로 다른 것) 쓴다. 새 낱말을 `premeet` 에 넣지 않는다.
- 되짚기 유닛 6·12·18·24·30(new_words 빈 것)은 구조상 앞 유닛에서 열린다. 유닛 제목의 주제를 되짚되 **바로 앞 다섯 유닛의 새 낱말을 많이** 써서 바로 앞 유닛에서 열리게 한다(검사기 「다름(낱말 안 더하는 유닛)」은 실패 아님).
- **사이트 워드 우선**: 그 유닛의 사이트 워드(roles = sight, 그리고 유닛 제목 옆 사이트 워드 — 예 what who where when · why how be do)를 문형으로 되풀이한다(`Where is the cat?` `Here it is!`). 섬 4 아이는 문장을 읽는다 — 물음·대답, 되풀이 문형이 잘 맞는다.
- **혼자 읽기(98%)**: 검사기의 「혼자 읽기 ★」 = 그 유닛 안에서 혼자 읽기 기준도 넘는 편. 되도록 ★ 이 되게 쓴다(배운 낱말·기능어만, premeet 0). ★ 이 안 되면 왜인지 마지막 답에 적는다.
- 이야기가 되게: 되풀이 문형 + 작은 흐름(찾기·모으기·고르기·하루 차례·바람·물음과 대답) + 끝쪽 살짝 비틀기. 한 쪽에 두 문장이면 둘째가 첫째를 이어 준다.
- 바른 영어(관사·복수·대문자). 아이용 — 겁주거나 슬프게 끝나지 않는다. 사람 이름은 쓰지 않는다. 다른 상표·작품·캐릭터 이름 금지. 다른 편과 사물·흐름·끝맺음을 다르게 한다(섬 2·3 통과 편 `scripts/play/own-stories/unit-fit2-passed-20261224.json` · `unit-fit3-passed-r13-20261224.json` 와도 겹치지 않게 — 제목만 훑어본다).

## 질문 하나(읽고 난 뒤 그림 고르기)

```json
"question": { "prompt_ko": "케이크는 어느 그림에 있었나요?", "choices": [0, 2, 3], "answer": 1,
  "evidence": { "illustration": 2, "basis": "text", "quote": "I want the cake." } }
```
- `choices` = 쪽 번호(0부터) 2~3개, 서로 그림이 달라야 한다 · `answer` = choices 안의 자리 · `evidence.illustration` = `choices[answer]` · `basis` = `text`/`picture` · 정답이 하나뿐(「무엇이 보였나요」로, 관계·동작·생각으로 묻지 않는다).

## 출력 · 스스로 검사

맡은 유닛을 모아 `C:/Users/kille/AppData/Local/Temp/claude/ab709ecb0589c9ae/97589042-002c-4bd2-882f-a81d850d8126/scratchpad/r29/stories/stories-isl4-<묶음>.json`:

```json
{ "writer": "<실제 모델 이름>", "stories": [
  { "id": "unit-fit4-<unit>", "unitNo": <unitInIsland>, "unit": "<unit id>", "title": "<영어 제목 · 배운 낱말·기능어만>", "title_ko": "<한국어 제목>",
    "premeet": [], "pages": [ { "n": 1, "picture": { "words": ["cake"] }, "text": "I see a cake. I want the cake!" } ],
    "question": { … }, "why_pictures": "쪽마다 그림 근거 한 줄씩" } ] }
```

모든 편이 `OK` 가 될 때까지 고친다:

```
cd D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/apps/web && node ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json ../../../Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-check-isl4.mts <출력 파일>
```

마지막 답(짧게): 편마다 검사기 한 줄, ★ 아닌 편의 까닭, 실제로 열어 본 그림 파일 수.
