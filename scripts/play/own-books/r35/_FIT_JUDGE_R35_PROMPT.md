# 35차 ⑤ — 섬 4·5 이야기 쪽 글 ↔ 종이 오림 그림 맞춤 판정 (Claude 한 번 · ai_review · 읽기만)

입력: `chunk-N.json`(이야기 20편). 이야기마다 `pages[]`(page · text · draw_request · image) 와 `question`(prompt_ko · choices = 쪽 자리 0부터 · answer · answer_page_index · quote).
**모든 쪽 그림을 Read 로 연다**(webp 가 열린다). 저장소·DB·네트워크를 바꾸지 않는다. 출력 파일 하나만 쓴다.

## 쪽마다 볼 것

1. `missing` — 쪽 글에 있는데 그림에 없는 것: 글이 말하는 물건·동물·사람 수·색·행동이 그림에 안 보인다(아이가 그림을 보고 글 뜻을 짐작할 수 없게 됨). 기능어·느낌 말(happy, like, think)은 제외 — **눈에 보일 것이 글에 있을 때만**.
2. `wrong` — 그림이 글과 다르다: 색이 다름(글 red ↔ 그림 blue) · 수가 다름(four coins ↔ 셋) · 다른 물건/동물.
3. `extra_text` — 그림 안에 영어 글자·낱말이 써 있음(간판·책 표지 글자 포함).
4. 아주 사소한 것(배경 소품 · 같은 뜻의 색조 차이)은 적지 않는다.

## 질문(이야기마다)

질문은 「X 는 어느 그림에 있었나요?」 — 아이가 고른 쪽들(choices)의 그림 가운데 하나를 누른다.
- `answer_missing` — 정답 쪽 그림에 X 가 안 보이거나 알아보기 어렵다.
- `ambiguous` — 정답이 아닌 choices 쪽 그림에도 X(또는 X 로 보이는 것)가 보인다 → 답이 둘.
- `gives_away` — 그림이 글을 읽지 않아도 답을 주는가: 이 물음은 원래 그림에서 찾는 것이므로 정답 쪽에 X 가 있는 것은 정상이다. **다만 X 가 그 쪽의 유일하고 커다란 주인공이라 글 없이도 바로 고를 수 있고, 다른 choices 쪽 그림과 비교할 필요가 전혀 없는 정도**면 `gives_away` 로 적고 `why` 에 한 줄. 아니면 적지 않는다.
- 문제가 없으면 `ok`.

## 출력

`chunk-N.judge.json`(입력과 같은 폴더):
```json
{ "model": "<실제 모델 이름>", "actor": "claude-fit-judge-r35", "at": "<ISO>", "kind": "ai_review",
  "items": [ { "story_id": "...", "book_id": "...", "pages_seen": 8,
    "page_issues": [ { "page": 3, "kind": "missing"|"wrong"|"extra_text", "text_says": "<글의 그 말>", "picture_shows": "<그림에 실제로 있는 것 · 한국어>", "fix_for_d1": "<다시 그릴 때 한 줄 · 한국어>" } ],
    "question": { "verdict": "ok"|"answer_missing"|"ambiguous"|"gives_away", "why": "<한 줄 · ok 면 빈 글>" } } ] }
```
입력의 모든 이야기를 같은 차례로, `pages_seen` 은 실제로 연 그림 수(쪽 수와 같아야 한다). 마지막 답(짧게): 이야기 수 · 어긋난 쪽 수 · 질문 판정 수.
