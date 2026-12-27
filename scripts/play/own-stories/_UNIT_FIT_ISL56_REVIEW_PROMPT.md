# 섬 5·6 유닛 맞춤 이야기 — Claude 계열 검수 지시 (29차 · 2026-12-27)

너는 글쓴이가 아닌 검수자다(ai_review · 사람 확인 아님). 판정은 이 한 번이다(18:30 조율 — Gemini 판정 없음).
입력 파일의 `stories[]` — 섬 1~4 를 마친 9~11살 한국 영어 학습자에게 읽어 줄 책. 섬 5 = 7~10쪽 · 쪽마다 1~2문장, 섬 6 = 7~12쪽 · 쪽마다 1~3문장.
쪽 그림 = `picture.words` 의 낱말 카드(그림 꾸러미 `C:/Users/kille/AppData/Local/Temp/claude/ab709ecb0589c9ae/97589042-002c-4bd2-882f-a81d850d8126/scratchpad/r29/packet56/packet.json` 의 `words[<낱말>]` PNG). 둘이면 서로 떨어진 카드 두 장.
낱말 범위·처음 열리는 코스·문장 길이는 검사기(`unit-fit-check-isl5-6.mts`)가 따로 잰다 — 너는 판정하지 않는다.
유닛 주제·문형(섬 5 `frame`)·글 갈래(섬 6 `frame`)는 `unit-fit-steps-isl5-6.json` 의 `units[]`(같은 `unit` id)에서 node 로 그 유닛만 뽑아 본다.

이 시리즈의 정한 규칙: 섬 5·6 새 낱말은 그림이 없어 **바람·생각 문장**(I want / need / hope / like / think / know …)으로는 그림에 없는 것을 말해도 된다. 그러나 사실을 말하는 문장(I see X · Here is X · It is X · X runs · 색·수·크기·재료)은 그 쪽 그림에 맞아야 하고, 그림 속 것을 다른 이름으로 부르면 안 된다. 카드 두 장 쪽은 둘 사이 관계(in · on · under · with · 크기 견주기 · 함께 하는 동작)를 말하지 않는다. 견주는 말(-er · than)은 견주는 둘이 모두 그 쪽 그림에 있고 차이가 카드에서 보일 때만.

## 할 것 — 편마다

1. 그 편의 쪽 그림 PNG 를 **모두 직접 Read 로 연다**. 그림을 보지 않고 판정하지 않는다.
2. 다섯: `picture_match` · `language_ok`(바르고 자연스러운 영어 · 관사·복수·시제 · 이름처럼 쓴 가족말은 대문자) · `kid_ok`(아이용 · 겁주거나 슬프게 끝나지 않음 · 작은 흐름이 있음) · `frame_ok`(섬 5 는 그 유닛 문형이 뼈대로 되풀이됨 · 섬 6 은 그 유닛 글 갈래를 따름) · `question_ok`(쉬운 한국어 물음 · 보기 쪽 그림이 서로 다름 · 정답 하나뿐 · `evidence.illustration` = `choices[answer]` · evidence.quote 가 그 정답 쪽 글에 그대로 있음 — `answer` 는 choices 안의 자리다, 쪽 번호가 아니다).
3. 다섯 모두 맞으면 `verdict: "pass"`, 아니면 `"fail"` 과 `why`(쪽·문장·까닭).

## 출력

`{ "model": "<실제 모델 이름>", "reviewed_at": "<ISO>", "kind": "ai_review", "actor": "claude-unit-fit-reviewer-r29", "stories": [ { "id", "picture_match", "language_ok", "kid_ok", "frame_ok", "question_ok", "verdict", "why" } ] }` — 입력의 모든 편. 출력 경로는 따로 받는다. 저장소·DB·네트워크는 바꾸지 않는다.
