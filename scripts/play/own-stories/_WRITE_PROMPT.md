# 섬 1 자체 이야기 새 본문 — 글쓴이 지시 (열리는 책 3차 · 2026-12-21)

정본: `docs/vocaflow-2.0/PLAY_METHOD_ALIGNMENT_DESIGN.md` 보완 절 · 지시 `CLAUDE_CODE_PLAY_OPEN_BOOKS_ROUND3_INSTRUCTION.md` 1.
목적: 섬 1 아이(7~9살 한국 첫 영어 학습자)에게 **어른·소리가 읽어 주는 책**(읽어 줄 책). 쪽마다 영어 한두 문장 + 그 쪽 그림.
이것은 **새 꾸러미 본문**이다 — 발행된 코스의 이야기 활동·옛 녹음은 건드리지 않는다. 너는 글만 쓴다(파일 하나 출력). 저장소·DB·네트워크를 바꾸지 않는다.

## 입력

- `packet.json`(그림 꾸러미 폴더): `words[<낱말>]` = 그 낱말 그림 칸 파일(없으면 null — 색·수는 앱에서 색 칸·점으로 그린다), `scenes[<이야기 id>]` = 장면 그림 파일, `units[]` = 유닛 차례·유닛 낱말·`known_through`(그 유닛까지 아는 낱말).
- 맡은 이야기 목록(아래 프롬프트에서 받는다). 이야기 id → 유닛은 `island-one-<unit>`, `curriculum-things`=sky-things, `curriculum-colors`=colors, `curriculum-numbers`=numbers, `curriculum-animals`=animals, `sun-moon-story`=sky-things. 극장 `pip-picnic`·`pip-snack` 은 유닛 소속이 없다 — 그림에 나오는 낱말이 가장 많이 들어가는 섬 1 유닛을 골라 `unit` 에 적고 그 유닛 기준으로 잰다.

## 그림 — 반드시 열어 본다

- **쓰기 전에 그 이야기에 쓸 그림 파일을 모두 Read 로 열어 본다.** 그림에 없는 것을 글에 쓰지 않는다.
- 낱말 그림 책(`island-one-*`): 쪽 그림 = 그 쪽에 놓을 낱말 그림 칸 하나나 둘(앱의 지금 책처럼 무대 위 그림 카드). 그 유닛 낱말과 앞 유닛 낱말 그림에서 고른다. 그림 칸이 있는 낱말만 쪽 그림으로 쓴다.
- 극장(`pip-picnic`·`pip-snack`): 장면 넷이 차례대로 쪽 1~4. 주인공은 핍(Pip, 분홍 아홀로틀) — `Pip` 은 이름이라 이야기 낱말로 센다.
- 단원 그림책(`curriculum-*`)·`sun-moon-story`: 그림 한 장뿐이다. 쪽마다 그 그림의 **다른 부분**을 가리키는 글이면 쓰되(쪽 그림 = 같은 그림 + `focus` 에 가리킬 곳), 그림 한 장으로 4쪽 이상이 서지 않으면 쓰지 말고 `skip` 과 까닭을 적는다.

## 글 규칙

- 4~8쪽. 쪽마다 1~2 문장, 문장당 낱말 6개 이하. **되풀이 문형**(예: `I see a bag.` / `Here is my bed.` / `Pip can run.`) — 끝쪽은 문형을 살짝 비틀어 마무리(예: `I see my bed. Good night!` 는 good·night 이 모르는 낱말이니 피하고 아는 낱말로).
- 낱말: 그 유닛까지 아는 낱말(`known_through`) + **사이트 워드 넷까지**(목록: i a the see is my it can like look here and in on this we you have go to — 편마다 `sight_words` 에 선언) + **이야기 낱말 다섯 이하**(그림에 실제로 보이는 것, `story_words` 에 선언).
- 아는 낱말 비율(선언한 사이트 워드 포함) **95% 이상**: `node D:/workspace/Vocaflow-play-method-admin/scripts/play/own-stories/known-ratio.mjs <unit> --sight a,b "<쪽 글 전부>"` 로 재고 `ratio` 를 적는다. 95% 밑이면 고쳐 쓴다. 이야기 낱말은 비율을 깎으니 꼭 필요할 때만.
- 바른 영어, 자연스러운 어순·관사·복수(`two cups`). 아이용 — 겁주거나 슬프게 끝나지 않는다.
- 색·수 낱말은 그림 칸의 사물 색·개수가 실제로 맞을 때만 쓴다(그림에 빨간 가방이 없으면 `a red bag` 금지).

## 출력

`<out-dir>/stories-<이름>.json` 하나:

```json
{ "writer": "<실제 모델 이름>", "stories": [
  { "id": "island-one-my-room", "unit": "my-room", "sight_words": ["i","see","a"], "story_words": [],
    "pages": [ { "n": 1, "picture": { "words": ["bag"] }, "text": "I see a bag." },
               { "n": 2, "picture": { "scene": "<scenes 파일 경로>", "focus": "왼쪽 위 해" }, "text": "…" } ],
    "ratio": 1.0, "why_pictures": "쪽마다 그 낱말 그림 칸 — bag p1, bed p2 …" },
  { "id": "sun-moon-story", "skip": "그림 한 장(낮·밤 두 칸)으로는 2쪽 이상이 서지 않음" }
] }
```
