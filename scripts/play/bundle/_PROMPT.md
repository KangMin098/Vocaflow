# Play 책 꾸러미 드레인 — 청크 채우기 지시

입력 `chunk-NN.json` 의 `items[]` 마다 책 한 권. 각 책의 `pages[].text`(원문, 바꾸지 않는다)를 **전부 읽고** 판 1 꾸러미 칸을 쓴다.
출력 `chunk-NN.out.json` = `{ "items": [ … ] }`, 항목 모양:

```json
{
  "bookId": "<입력 그대로>",
  "opening": { "illustration": <0부터 삽화 번호>, "word": "<그 쪽에 나오는 낱말>" },
  "words": ["3~6개"],
  "questions": [ { "prompt_ko": "4~80자", "choices": [<삽화 번호 2~3개, 서로 다름>], "answer": <choices 안 정답 위치 0부터> }, … 2~3개 ],
  "try": { "kind": "hidden_picture|order|repeat", "note_ko": "4~120자" },
  "home_mission_ko": "4~80자 한 줄",
  "talk_card": { "question_ko": "4~80자", "answer_en": "2~60자 영어 한 문장" },
  "taught": ["premeetCandidates 의 word 중 줄거리 핵심 최대 8개(차례 = 중요도)"],
  "names": ["본문의 사람·동물 이름(있으면)"]
}
```

규칙(검사 `checkBookBundle` 이 막는다):
- `opening.word` 와 `words` 는 **`playWordsInBook` 안에서만** 고른다(`words` 는 `storyWordsInBook` 도 가능). 소문자, 중복 없음. opening.word 는 반드시 playWordsInBook.
- 삽화 번호 = `pages[].illustration`(0부터, pageCount 미만). 질문의 정답 삽화는 그 장면 글이 실제로 그 쪽에 있는 것.
- `talk_card.answer_en` 의 모든 낱말은 `playWordsInBook` 또는 아주 쉬운 기본 낱말(I, a, the, is, it, can, see, like, my …)이어야 한다 — 확신 없으면 playWordsInBook 만으로 짧게(예: "I see a big dog."). 이름·숫자 금지.
- 한국어 칸(prompt_ko·note_ko·home_mission_ko·question_ko)은 보호자 화면 글이다(소리로 만들지 않는다). 수업안·교사 안내 문장은 쓰지 않는다. 짧고 자연스럽게.
- 아이에게 보이는 영어는 `talk_card.answer_en` 하나뿐 — 영어만, 짧게.
- `taught` 는 premeetCandidates 의 낱말만, 이름 빼고, 최대 8.
- 책 내용과 사실을 지어내지 않는다.

다 쓰면 `node -e "JSON.parse(require('fs').readFileSync('<out 경로>','utf8'))"` 로 JSON 이 맞는지 확인한다.

추가 규칙(묶음 2~ 경험):
- `questions` 는 **정확히 2~3개**(4개 이상 금지).
- `talk_card.answer_en` 은 그 책 `playWordsInBook` + i, a, an, the, is, are, it, can, see, like, to, and, in, on 만. "my" 금지.
- 글이 빈 쪽 삽화는 질문 선택지로 쓰지 않는다.
- premeetCandidates 가 비면 `taught: []`.
