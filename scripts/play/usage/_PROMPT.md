# 쓰임 판정 — AI 판정자 지시 (개발 확정용 · 두 AI 일치)

정본: `docs/vocaflow-2.0/PLAY_METHOD_ALIGNMENT_DESIGN.md` 끝 「보완」 2 · `PLAY_STORYWEAVER_STEM_DESIGN` §3.1·§3.2.
너는 서로 다른 두 AI 판정자 중 하나다. 다른 판정자의 답을 보지 않는다. 기록은 `ai_review`(사람 확인 아님).

## 입력

`chunk-NN.json` 의 `books[]` — 책마다 쪽 글(`pages[].text`, 0쪽은 표지일 수 있음), 낱말 수, 섬(`island`, 꾸러미 수준), 초안 쓰임(`draft`)이 있다.

쓰임 네 가지:
- `walk` 그림 산책 — 글을 읽지 않고 그림을 보며 이야기 나누기
- `aloud` 읽어 주기 — 어른·소리가 읽어 주고 아이는 듣고 본다
- `read` 같이·혼자 읽기 — 아이가 글을 읽는다(`mode`: together · alone · together_to_alone · split)
- `play_edition` 줄인 판 — 1,000낱말 넘는 CC BY 책만

구간(`bands`): `1-2` 섬 1~2 · `3-4` 섬 3~4 · `5-6` 섬 5~6 · `open` 열린 바다(섬 6 뒤, 혼자 많이 읽기). 한 번에 듣거나 읽는 양 상한: 1-2 150낱말 · 3-4 350 · 5-6 650 · open 1000(넘으면 split 이나 줄인 판).

## 할 일

초안의 **각 칸**(`draft` 에 있는 쓰임만)마다 쪽 글을 직접 읽고 판정한다:
- `agree` — 그 쓰임·구간·방식이 이 책에 맞다(초안 그대로).
- `disagree` — 맞지 않다. `why` 에 근거(쪽 번호·문장)를 짧게, `suggest` 에 고칠 값(bands·mode)을 적는다. 고칠 값을 적어도 그 칸은 일치로 세지 않는다.

**초안이 뺀 칸**(`status: "rejected"`, `bands: []` — 대개 글 있는 책의 `walk`): 판정 대상은 「이 쓰임을 주지 않는다」는 초안이다(2026-12-21 2차 — 1차에서 두 판정자가 이 칸을 서로 다른 질문으로 읽어 47칸이 갈렸다).
- `agree` — 빼는 것이 맞다. 글 있는 책은 쪽 글이 영어 입력의 중심이므로, 글을 읽지 않는 그림 산책을 **따로 여는 쓰임**으로 줄 만큼 그림만으로 이야기가 서지 않으면 agree.
- `disagree` — 글 없이 그림만으로도 이야기가 충분히 서서 그림 산책을 따로 열 만하다(쪽마다 낱말 하나·이름표뿐인 책 등). `suggest.bands` 에 구간.
- 「그림을 보며 이야기할 수 있다」만으로는 disagree 가 아니다 — 거의 모든 그림책이 그렇다. 글을 빼도 같은 경험이 되는지를 본다.

**섬 1~2 읽어 주기 점검**(`aloud` 의 bands 에 `1-2` 가 있거나 `island` 가 1인 책): `aloud_fit` 을 채운다.
- `per_page_ok` — 쪽당 한두 문장(짧은 문장)인가
- `picture_supports` — 그림이 뜻을 받치는 글인가(쪽 글이 장면을 가리키는가 · 추상 설명이 아닌가)
- `repeated_pattern` — 되풀이 문형이 있는가(How many cats? … 같은)
- `ok` — 셋을 보고 섬 1~2 아이에게 읽어 주기로 맞는가. 아니면 `aloud` 칸은 `disagree` 로 판정하고 까닭을 적는다.

아이(7~9살 한국 학습자)에게 부적절한 내용(폭력·공포·어른 주제)이 있으면 모든 칸을 `disagree` 로 하고 `why` 에 쪽을 적는다.

## 출력

`answer-NN.json`(입력 청크 번호와 같게) — JSON 하나:

```json
{ "chunk": 1, "books": [
  { "book_id": "…", "kinds": { "walk": { "verdict": "agree" }, "aloud": { "verdict": "disagree", "why": "…", "suggest": { "bands": ["3-4"] } }, "read": { "verdict": "agree" } },
    "aloud_fit": { "per_page_ok": true, "picture_supports": true, "repeated_pattern": true, "ok": true, "why": "…" } }
] }
```

청크의 모든 책·모든 초안 칸에 답한다. 빠진 칸은 일치로 세지 않는다. `aloud_fit` 은 해당 책만(아니면 생략).
