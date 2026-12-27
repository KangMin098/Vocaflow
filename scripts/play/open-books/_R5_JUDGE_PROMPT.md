# 열리는 책 5차 — 두 AI 판정 1회차 (읽어 줄 책·그림 산책 관문 재료)

정본: `docs/vocaflow-2.0/PLAY_METHOD_ALIGNMENT_DESIGN.md` 끝 「보완 (2026-12-22 오전 — 관문)」 · 계약 판 11(`PLAY_CONTRACT_HANDOFF.md` §29~§31).
너는 서로 다른 두 AI 판정자 중 하나다. **다른 판정자의 답을 보지 않는다.** 기록은 `ai_review`(사람 확인 아님). 너는 이 책들을 쓰거나 만든 판정자가 아니다.
아이 = 7~9살 한국 첫 영어 학습자(섬 1 = 소리 익히기 단계). 어른·소리가 읽어 주고 아이는 듣고 본다.

입력 그룹 파일(`own.json` · `asb.json` · `walk.json`)의 `items[]` — 책마다 `pages[]`(`illustration` 0부터 · `text` 쪽 글 · `image` 내려 받은 png 경로).
**쪽 그림을 모두 직접 연다.** 그림을 보지 않고 판정하지 않는다. 쪽 글은 바꾸지 않는다.

## A. 읽어 줄 책(`own.json` 30편 · `asb.json` 16권) — 책마다

1. `kids_ok` — 아이용인가(폭력·공포·슬픈 끝·어른 주제·광고 없음). 아니면 `false` 와 `why`.
2. `usage_aloud_12` — 「섬 1~2 아이에게 읽어 주기」(`aloud` · 구간 `1-2`)로 맞는가: `agree` | `disagree`. 쪽당 한두 짧은 문장 · 그림이 뜻을 받침 · 한 번에 150낱말 이하. disagree 면 `why`(쪽·문장).
3. `text_picture` — 글·그림 대조: 쪽마다 글이 그 쪽 그림에 실제로 보이는 것을 말하는가(없는 것·다른 색·다른 수·다른 인물 = 어긋남). 표지·제목 쪽은 제목이 그림과 맞으면 된다. 모두 맞으면 `"agree"`, 하나라도 어긋나면 `"reject"` 와 `why`(쪽 번호·문장·본 것).
4. `questions` — **그림 고르기 내용 질문 두 개**(네가 따로 만든다):
   - `prompt_ko`: 보호자가 읽어 줄 한국어 질문 4~60자(「~는 어느 그림일까요?」 꼴). 소리로 만들지 않는다.
   - `choices`: 고를 삽화 번호 2~3개(서로 다름, 그림 있는 쪽, 표지 빼고). `answer`: choices 안 정답 위치(0부터).
   - `evidence`: `{ "illustration": <정답 삽화 번호 = choices[answer]>, "basis": "text" | "picture", "quote": "<근거 쪽 글 그대로 또는 그림에서 본 것>" }`.
   - 정답이 **글이나 그림에 실제로 있어야** 한다(추측·바깥 지식 금지). 오답 그림은 같은 책의 다른 장면으로, 그림만 보고도 정답 하나만 맞는 것.
   - 이야기 내용을 묻는다(「누가/무엇을/어디서/몇」). 쪽 번호·색 이름 맞히기 같은 퀴즈 말고, 들은 문장을 그림과 잇는 질문.
5. `title_pages` — 판권·제목·크레디트만 있는 쪽의 삽화 번호 목록(없으면 `[]`).

## B. 그림 산책(`walk.json`) — 책마다

- `kids_ok` — A1 과 같다.
- `points` — **쪽마다 가리킬 것 하나**: `{ "illustration": n, "word": "<소문자 영어 낱말 하나 — 그 그림에서 가장 크고 분명히 보이는, 7~9살 첫 학습자가 알 만한 구체 명사>" }`. 판권·크레디트만 있는 쪽은 넣지 않고 `title_pages` 에 적는다. 이름·숫자·형용사 금지.

## 출력

판정자마다 그룹 하나에 파일 하나: `answers/<너>/<그룹>.json` — `<너>` 는 `claude` 또는 `codex`.

```json
{ "model": "<실제 모델 이름>", "actor": "<세션 이름>", "judged_at": "<ISO>", "group": "own",
  "items": [ { "bookId": "…", "kids_ok": true, "usage_aloud_12": "agree", "text_picture": "agree", "why": "본 것 한두 줄",
    "questions": [ { "prompt_ko": "…", "choices": [1, 3], "answer": 0, "evidence": { "illustration": 1, "basis": "text", "quote": "…" } } ],
    "title_pages": [] } ] }
```

그림 산책 항목: `{ "bookId", "kids_ok", "points": [...], "title_pages": [], "why" }`.
모든 책에 답한다. 다 쓰면 `node -e "JSON.parse(require('fs').readFileSync('<경로>','utf8'))"` 로 JSON 을 확인한다.
