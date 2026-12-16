# Play 큐레이션 판정 지시 (2026-12-17 · 20261217-c · ai_review)

입력: classify-input.json (156권 · 아동 출판 그림책 · text = 쪽 글(앞 1,400자), 단계 0 = 글 없는 그림책이라 text 가 비거나 그림 설명뿐).
책마다 아래를 판정해 JSON 배열 한 개로 출력한다. 모든 책을 빠짐없이, id 순서 그대로.

{"id": "...", "verdict": "kids|all|teen|adult|hold", "type": "story|info", "stem": true|false, "stem_loop": "investigate|why|compare_explain|null", "shelf": "이야기|생활|과학·자연|세계·사람", "reasons": "한국어 한 줄"}

- verdict: 초등 아이에게 보여도 되는가. kids=아이 대상·걸림 없음, all=누구나, teen/adult=아이 부적합(폭력·성·약물 등), hold=판단 근거 부족. needs_kid_verdict=false 인 책도 verdict 를 적는다(참고용).
- type: story = 인물·사건이 있는 이야기 / info = 사실 설명·개념(알파벳·색·숫자·동물 정보 등 포함).
- stem: 과학·자연·수학·기술 개념을 아이가 탐구할 거리가 본문에 있으면 true. stem=false 면 stem_loop=null.
- stem_loop: investigate(관찰·세기·조사) / why(원인·이유) / compare_explain(비교·분류·설명).
- 근거 없는 추측 금지. 사람 검수가 아니라 AI 판정이다.
