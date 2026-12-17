# 글 없는 그림책 꾸러미 — 그림 보고 채우기 지시 (계약 판 7 `elements.wordless`)

입력 `input.json` 의 `items[]` 중 맡은 책마다 `pages[].image`(로컬 파일)를 **Read 로 한 장씩 전부 열어 본다**. 쪽 글은 없다.
목표 = 초등 저학년이 그림을 손으로 가리키며 영어 낱말을 말해 보는 것. 낱말 근거는 그림 설명이다.

출력 항목 모양:
```json
{
  "bookId": "<그대로>",
  "wordless": {
    "version": 1,
    "scenes": [ { "illustration": <0부터>, "describe_en": "그림에 실제로 보이는 것을 쓴 쉬운 영어 한 문장(3~160자)", "words": ["그 그림에서 가리킬 낱말 1~4개 — describe_en 안의 낱말 그대로"] } ],
    "judged": { "kind": "ai_review", "ai_model": "claude-opus-5.5-subagent", "images_viewed": true, "at": "<ISO 시각>" }
  },
  "opening": { "illustration": <scenes 에 있는 번호>, "word": "<그 장면 describe_en 안의 낱말>" },
  "words": ["3~6개 — 모두 scenes[].words 안에서, 소문자, 중복 없음"],
  "questions": [ { "prompt_ko": "4~80자", "choices": [<scenes 에 있는 삽화 번호 2~3개, 서로 다름>], "answer": <choices 안 정답 위치> } ],
  "try": { "kind": "hidden_picture|order|repeat", "note_ko": "4~120자" },
  "home_mission_ko": "4~80자",
  "talk_card": { "question_ko": "4~80자", "answer_en": "2~60자 영어 한 문장" }
}
```
규칙:
- 장면(scenes)은 표지·크레디트·빈 쪽을 빼고 내용 있는 그림 **최소 4장**(책이 4장뿐이면 3장 이상). 보이지 않는 것을 지어내지 않는다. 사람 이름·고유명사 금지.
- 낱말은 초등 1~2학년 기본 명사·색·동작(dog, ball, red, cat, hat, tree, sun, eat, run 등). 어려운 낱말(knitting, wheelbarrow 등) 금지. 각 낱말은 그 그림에서 실제로 가리킬 수 있어야 한다.
- describe_en 은 짧고 쉬운 낱말만(예: "A girl puts a red hat on her doll."). 가리킬 낱말은 기본형 그대로 문장에 넣는다(복수 dogs 는 dog 로 인정됨).
- questions 2~3개: 「○○는 어느 그림에 있나요?」처럼 그림을 고르는 질문, 정답 그림 describe_en 에 그 내용이 있어야 한다. 오답 그림에는 그 내용이 없어야 한다.
- talk_card.answer_en 은 I, a, the, is, it, can, see, like, my, have, and, on, in + 그 책 words 만으로(예: "I see a red ball.").
- 한국어 칸은 보호자 화면 글(짧고 자연스럽게, 교사용 문장 금지).
