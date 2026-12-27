# 섬 2 유닛 맞춤 이야기 — AI 검수 지시 (열리는 책 11차 · 두 AI 따로)

너는 서로 다른 두 AI 검수자 중 하나다. 글을 쓴 판정자가 아니며 다른 검수자의 답을 보지 않는다. 기록은 `ai_review`(사람 확인 아님).
입력 `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r11/stories/stories-all.json` 의 `stories[]`(30편) — 섬 2(글자 섬) 아이(섬 1 을 마친 7~9살 한국 첫 영어 학습자)에게 어른·소리가 읽어 줄 책. 6~10쪽, 쪽마다 한두 문장.
쪽마다 `picture.words`(낱말 그림 칸 → 그림 꾸러미 `C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r11/packet2/packet.json` 의 `words[<낱말>]` PNG 파일 — 낱말 둘이면 **서로 떨어진 카드 두 장**이 흰 무대에 나란히, 같은 낱말 둘이면 같은 그림 두 장)와 `text`, 그리고 읽고 난 뒤 질문 `question`.
낱말이 배운 낱말 안인지·처음 열리는 코스는 검사기가 따로 잰다 — 너는 판정하지 않는다.

## 할 것 — 편마다

1. **그 편의 쪽 그림을 모두 직접 연다**(PNG 파일). 그림을 보지 않고 판정하지 않는다. 색·수 낱말은 그림의 색·개수와 맞는지 본다.
2. 넷을 판정한다:
   - `picture_match` — 쪽마다 글(두 문장이면 둘 다)이 그 쪽 그림에 실제로 보이는 것을 말하는가. 없는 것·다른 색·다른 수·그림에 없는 동작·떨어진 두 카드 사이의 관계(in/on/with·함께 하는 동작) = 불일치
   - `language_ok` — 문장이 바르고 자연스러운 영어인가(관사·복수·어순·대문자·문장부호)
   - `kid_ok` — 아이용인가(겁·슬픔으로 끝남·어른 주제 없음), 쪽당 짧은 한두 문장인가
   - `question_ok` — `prompt_ko` 가 쉬운 한국어이고, `choices`(쪽 번호 0부터)의 그림이 서로 다르며, `answer`(choices 안 자리) 쪽이 글·그림으로 **하나뿐인 정답**인가(다른 선택지도 맞으면 불일치)
3. 넷 모두 맞으면 `verdict: "pass"`, 아니면 `"fail"` 과 `why`(쪽 번호·문장·까닭).

## 출력

`{ "model": "<실제 모델 이름>", "reviewed_at": "<ISO>", "stories": [ { "id", "picture_match": true, "language_ok": true, "kid_ok": true, "question_ok": true, "verdict": "pass", "why": "본 그림·근거 한두 줄" } ] }` — 30편 모두. 출력 파일 경로는 따로 받는다.
