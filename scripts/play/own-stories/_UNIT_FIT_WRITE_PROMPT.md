# 섬 1 유닛 맞춤 이야기 — 글쓴이 지시 (열리는 책 8차 · 2026-12-23)

목적: 섬 1 아이(7~9살 한국 첫 영어 학습자)가 **그 유닛을 배우는 동안 처음 만나는 읽어 줄 책**. 지금 구간 가 읽어 줄 책 27권은 가장 이른 것이 41번째 코스라 1~40번 코스에 책이 없다. 유닛 31개마다 한 편을 써서 그 빈 곳을 메운다.
너는 글만 쓴다(파일 하나 출력). 저장소·DB·네트워크를 바꾸지 않는다.

## 입력

- `D:/workspace/Vocaflow-play-method-admin/scripts/play/own-stories/unit-fit-steps.json` — `units[]`(unitNo·unit·title·courses[첫,끝]·new_words=그 유닛에서 처음 배우는 낱말·learned_through=그 유닛 끝까지 배운 낱말), `steps[]`(코스마다 배운 낱말). 앱이 아이에게 책을 여는 판정과 같은 자료다.
- 그림 꾸러미 `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/own-stories/packet.json` — `words[<낱말>]` = 그 낱말 그림 칸 파일(null 이면 그림 없음: 색·수 낱말), `scenes[<id>]` = 장면 그림 파일 목록(pip-picnic 4장·pip-snack 4장은 차례 있는 장면, curriculum-things/colors/numbers/animals·sun-moon-story 는 한 장).

## 쪽 그림 — 기존 자체 이야기와 같은 방식(새 그림을 만들지 않는다)

- 쪽 그림 = 낱말 그림 칸 하나나 둘(`picture.words`, 흰 무대에 나란히 놓인다) 또는 장면 파일 하나(`picture.scene` 경로 + `focus` 에 가리킬 곳을 한국어로).
- **쓰기 전에 쓸 그림 파일을 모두 Read 로 열어 본다.** 그림에 없는 것·다른 색·다른 개수를 글에 쓰지 않는다. 그림 칸이 있는 낱말만 `picture.words` 에 쓴다.
- 수: 같은 그림 칸 둘(`["cat","cat"]`)로 `two cats` 까지만 그릴 수 있다. 셋 이상은 장면(curriculum-numbers 등)에 실제로 그 개수가 보일 때만.
- 색: 그림 칸 사물의 실제 색이 맞을 때만(`a red hat` 은 모자 그림이 빨강일 때만). 색 낱말만 있는 쪽은 그림 칸이 없으니, 색은 사물과 함께 쓴다.

## 글 규칙(검사기가 그대로 잰다)

- 4~8쪽, **쪽마다 한 문장**(문장 끝 `.` `!` `?` 하나), 문장당 낱말 6개 안팎(8개 넘으면 실패).
- 낱말 = **그 유닛까지 배운 낱말(learned_through)** + 기능어 39개(`i me my you your we our it its he his she her they their a an the this that here there is am are was can do does and but or in on at to of with see`) + **새 낱말 셋까지**(`premeet` 에 적는다 — 되도록 0개, 쓰면 그림에 실제로 보이는 것만). 복수 -s/-es 는 같은 낱말로 센다.
- 이 밖의 낱말은 쓰지 않는다: `like look go have good night yes no big`(U11 전) 등 — learned_through 에 없으면 못 쓴다. U10 전에는 기능어 밖 동사가 없다 → `I see …` / `Here is …` / `This is my …` / `It is a …` / `Is it a …? It is a …!`(한 쪽 한 문장이므로 질문 쪽·답 쪽을 나눈다) / `The cat is in the box.` 같은 문형.
- **처음 나오는 코스가 그 유닛 안이어야 한다**: 새 낱말을 더하는 유닛(new_words 가 있는 유닛)은 그 유닛의 새 낱말을 이야기의 중심으로 여러 번 쓴다 — 새 낱말을 `premeet` 에 넣지 않는다(넣으면 앞 유닛에서 열린다). 1유닛은 5번째 코스 안에 열려야 한다.
- 새 낱말을 더하지 않는 유닛(new_words 빈 유닛 — 되짚기·산책 등)은 구조상 앞 유닛에서 열린다. 유닛 제목(title)의 주제로 쓰되, **가장 최근에 배운 낱말을 많이 써서** 되도록 늦게(바로 앞 유닛에서) 열리게 한다.
- 되풀이 문형 + 끝쪽 살짝 비틀기. 바른 영어(관사·복수). 아이용 — 겁주거나 슬프게 끝나지 않는다. 핍(Pip, 분홍 아홀로틀)은 장면 그림에 나올 때만 이름으로 쓸 수 있고, 이름은 새 낱말로 센다(`premeet` 에 `pip`).
- 31편이 서로 같은 글이 되지 않게 한다(같은 문형이어도 사물·차례·끝맺음이 다르게).

## 질문 하나(읽고 난 뒤 그림 고르기)

```json
"question": { "prompt_ko": "모자는 어느 그림에 있었나요?", "choices": [0, 2, 3], "answer": 1,
  "evidence": { "illustration": 2, "basis": "text", "quote": "This is my hat." } }
```
- `choices` = 쪽 번호(0부터) 2~3개, 서로 그림이 달라야 한다 · `answer` = choices 안의 자리(0부터) · `evidence.illustration` = `choices[answer]` · `basis` = `text`(글이 근거) 또는 `picture`(그림이 근거) · `prompt_ko` 4자 이상, 아이가 이해하는 쉬운 한국어. 정답이 하나뿐이어야 한다.

## 출력 · 스스로 검사

`C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/unit-fit/stories-<이름>.json`:

```json
{ "writer": "<실제 모델 이름>", "stories": [
  { "id": "unit-fit-<unit>", "unitNo": 4, "unit": "animals", "title": "<영어 제목 · 배운 낱말·기능어만>", "title_ko": "<한국어 제목>",
    "premeet": [], "pages": [ { "n": 1, "picture": { "words": ["cat"] }, "text": "I see a cat." } ],
    "question": { … }, "why_pictures": "쪽마다 그림 근거 한 줄씩" } ] }
```

다 쓰면 검사기를 돌려 **모든 편이 `OK`** 가 될 때까지 고친다(낱말 안 더하는 유닛의 「유닛다름」 표시는 실패가 아니다 — issues 가 비면 OK):

```
cd D:/workspace/Vocaflow-play-method-admin/apps/web && node ../../node_modules/.pnpm/tsx@4.22.1/node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.json ../../scripts/play/own-stories/unit-fit-check.mts <출력 파일>
```

마지막 답에는 편마다 검사기 한 줄(처음 코스·유닛)과, 그림을 실제로 열어 본 파일 수를 적는다.

## 고쳐 쓰기(1차 검수 뒤 · 두 AI 판정 이유 `r1-feedback.json`)

1차 검수에서 Codex 가 24편을 떨어뜨렸다. 공통 까닭: **낱말 그림 칸은 서로 떨어진 카드 두 장일 뿐**이다. 다음을 지킨다.
- 카드 두 장 쪽은 「둘 다 보인다」만 말한다: `I see a cat and a box.` · `Here is my mom and my cake.` — **in / on / with / 함께 하는 동작 같은 관계를 말하지 않는다**(「The cat is in the box」·「Dad is in the car」·「My hat is on my hair」 = 불일치).
- 동작(run·sit·eat·sleep·up·down)은 그 동작 카드에 **그려진 사람/동물이 주어일 때만**: run 카드(달리는 아이) → `I can run!` 은 되지만 `The horse can run` · `My brother can run` 은 안 된다. 동물이 그 동작을 하는 그림이 없으면 동물 동작을 쓰지 않는다(`can run` 처럼 능력이어도 피한다).
- 수·복수는 그림 개수 그대로: 다리 카드 하나 = `my leg`(legs 아님) · `our arms`·`We …` 처럼 여럿이 하는 일은 여럿이 보일 때만.
- 온도·느낌(hot·cold·happy·sad)은 그 카드 그림(김 나는 컵·눈송이 아이·웃는 얼굴·우는 얼굴)이 있는 쪽에서만. 비 카드가 없으면 `in the rain` 금지. 화살표 up 카드만 있으면 `down` 금지.
- 어색한 영어 금지: `my legs sleep`·`My legs are in blue shoes`·`My hat is on my hair`.
- 질문의 답도 그림에 실제로 보이는 것이어야 한다(관계·동작으로 묻지 말고 「무엇이 보였나요」로).
- 처음 열리는 코스·유닛 조건은 그대로다(새 낱말 유닛은 그 유닛 새 낱말을 중심으로).
