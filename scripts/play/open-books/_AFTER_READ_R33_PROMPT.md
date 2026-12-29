# 33차 ②③ — 열린 바다 혼자 읽기 책: 「읽은 뒤 한 가지」 + 주제 (Claude 한 번)

입력 `chunk-NN.json` 의 `items` = 책마다 `bookId` · `title` · `seaStage`(1~4) · `pages[]`(`illustration` · `text` · `image` = 그 쪽 그림 png 경로). **모든 쪽 그림을 Read 로 열어 보고** 모든 쪽 글을 읽는다. 읽는 아이 = 7~10살 한국 아이, 섬 1~6 을 마치고 혼자 영어 그림책을 고른다.

## 1. 주제 `themes` (하나~둘, 앞이 주된 것)
닫힌 목록에서만: `animals`(동물) · `family_friends`(가족·친구) · `vehicles`(탈것·길) · `nature`(자연·날씨·계절·식물) · `food`(먹을 것) · `stem`(수·셈·몸·과학·만들기·탐구) · `feelings`(마음·자라기) · `school_play`(놀이·학교·운동·음악) · `home_town`(집·마을·일하는 사람) · `folk_tale`(옛이야기·우화).

## 2. 그림 물음 `picture_q` — 그림을 보고 답하는 물음 하나
- 영어 한 문장(그 책 낱말 · 짧게) + 한국어 뜻. 답은 **그 쪽 그림에 또렷이 보이는 것**(색 · 수 · 무엇 · 어디)이고 글만 읽어서는 답이 정해지지 않아도 된다.
- `page` = 그 그림 쪽 `illustration` 번호 · `look_for_ko` = 어른이 볼 「그림에서 찾을 것」 한 줄(정답 채점이 아니라 대화 실마리).
- 무서운 장면 · 다치는 장면 · 사람 생김새(피부·몸)를 묻지 않는다. 수를 물을 때는 그림에서 셀 수 있게 또렷한 것만.

## 3. 다시 말하기 틀 `retell` — 채점 없음
- `frame_en` = 빈칸 둘~셋 있는 영어 틀(`___`), 그 책 이야기 차례를 따라가게(예: `First, ___. Then ___. At the end, ___.` 또는 그 책에 맞는 `___ wanted ___, so ___.`). 빈칸에 넣을 말은 아이가 그 책에서 고를 수 있어야 한다.
- `frame_ko` = 같은 틀의 한국어 · `hint_words` = 빈칸에 쓸 만한 그 책 낱말 셋~다섯(책 글에 그대로 있는 것).
- 점수 · 정답 · 몇 권 · 몇 쪽 · 상 · 비교 · 재촉 말 없음. 수업안·교사 안내 말투(「지도하세요」 「학습 목표」) 없음.

## 4. `verdict`
- `ok` = 위를 모두 채움. `skip` = 그림이 비었거나 깨져서 물음을 만들 수 없음(`why` 에 까닭).

출력 `chunk-NN.out.json`:
```json
{ "model": "claude-opus-5-5", "actor": "claude-after-read-r33", "at": "<ISO>", "kind": "ai_draft",
  "items": [ { "bookId": "...", "title": "...", "pages_seen": <연 그림 수>, "themes": ["animals"],
    "picture_q": { "page": 3, "en": "What color is the bird?", "ko": "새는 무슨 색이에요?", "look_for_ko": "나뭇가지 위 새의 색" },
    "retell": { "frame_en": "First, ___. Then ___. At the end, ___.", "frame_ko": "처음에 ___. 그다음 ___. 끝에 ___.", "hint_words": ["bird", "nest", "fly"] },
    "verdict": "ok", "why": "" } ] }
```
입력의 모든 책을 같은 차례로. `pages_seen` 은 실제로 연 그림 수(입력 쪽 수와 같아야 한다).
