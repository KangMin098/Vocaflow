# Play 꾸러미 AI 품질 검수 지시 (2026-12-17 · ai_review · 사람 검수 아님)

대상: 초등(7~12세) 아이가 영어 그림책을 읽고 노는 앱의 책 꾸러미. 입력 `chunk-NN.json` 의 `items[]` 마다 책 한 권:
`pages[]`(illustration 번호 0부터 + 쪽 글 원문), `slate.stage`(단계 0~4, 높을수록 어려움), `elements`(꾸러미).

꾸러미 칸: `opening`(첫 삽화·낱말) · `words`(익힐 낱말) · `questions[]`(prompt_ko 질문, choices = 삽화 번호, answer = choices 안 정답 위치 0부터)
· `try` · `home_mission_ko` · `talk_card`(question_ko, answer_en) · `premeet`(읽기 전 미리 만날 낱말 words[], met, names) · `level`.

책의 **모든 쪽 글을 직접 읽고** 꾸러미를 대조해 검사한다. 다른 검수 결과 파일은 보지 않는다.
1. words_fit — 낱말이 책 핵심과 맞고 초등·그 단계 수준에 맞는가(너무 기능어·너무 어려운 말·이름)
2. meaning — 한국어 글(뜻·설명·질문)이 정확한가. 꾸러미에 한국어 뜻 칸이 없으면 한국어 문장의 사실 정확성만.
3. answerable — 각 질문이 본문 근거로 답 가능한가. **정답 삽화 쪽 글에 그 장면이 실제로 있는가**, 오답 선택지에도 같은 장면이 있어 정답이 둘이 되지 않는가, 글 빈 쪽이 선택지인가.
4. answer_error — 정답 위치가 틀렸는가.
5. premeet — 미리 만날 낱말이 이야기 이해에 도움 되는 낱말인가(기능어·이름·엉뚱한 말 아닌가), opening.word 가 그 쪽에 있는가.
6. inappropriate — 아이에게 부적절한 내용·표현(꾸러미 글 또는 책 자체).
그 밖에 talk_card.answer_en 이 어색하거나 책과 무관한 경우도 적는다.

판정: pass = 결함 없음 · minor = 학습에 지장 적은 흠(낱말 하나 아쉬움, 어색한 한국어) · major = 정답 오류, 답할 수 없는 질문, 사실과 다른 내용, 부적절 내용, 엉뚱한 낱말 다수.

출력 `chunk-NN.out.json` = JSON 배열, items 순서대로:
{"bookId":"…","bundleId":"…","revision":n,"verdict":"pass|minor|major","defects":[{"field":"questions[1]|words|premeet|opening|talk_card|try|home_mission_ko|book","type":"words_fit|meaning|answerable|answer_error|premeet|inappropriate|other","severity":"minor|major","detail":"한국어 한 줄, 쪽/삽화 번호 근거"}]}
근거 없는 추측 금지. 다 쓴 뒤 `node -e "JSON.parse(require('fs').readFileSync('<경로>','utf8'))"` 로 확인.
