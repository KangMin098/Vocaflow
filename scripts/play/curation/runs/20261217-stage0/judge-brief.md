# Play 큐레이션 판정 지시 (2026-12-17 · 20261217-stage0 · ai_review)

입력: judge-input.json + 그림 index.json (20권 · 아동 출판 그림책 · text = 쪽 글(앞 1,400자), 단계 0 = 글 없는 그림책이라 text 가 비거나 그림 설명뿐).
책마다 아래를 판정해 JSON 배열 한 개로 출력한다. 모든 책을 빠짐없이, id 순서 그대로.

{"id": "...", "verdict": "kids|all|teen|adult|hold", "type": "story|info", "stem": true|false, "stem_loop": "investigate|why|compare_explain|null", "shelf": "이야기|생활|과학·자연|세계·사람", "reasons": "한국어 한 줄"}

- verdict: 초등 아이에게 보여도 되는가. kids=아이 대상·걸림 없음, all=누구나, teen/adult=아이 부적합(폭력·성·약물 등), hold=판단 근거 부족. needs_kid_verdict=false 인 책도 verdict 를 적는다(참고용).
- type: story = 인물·사건이 있는 이야기 / info = 사실 설명·개념(알파벳·색·숫자·동물 정보 등 포함).
- stem: 과학·자연·수학·기술 개념을 아이가 탐구할 거리가 본문에 있으면 true. stem=false 면 stem_loop=null.
- stem_loop: investigate(관찰·세기·조사) / why(원인·이유) / compare_explain(비교·분류·설명).
- 근거 없는 추측 금지. 사람 검수가 아니라 AI 판정이다.

## 이번 배치(stage-0 보강) 추가 규칙
- **저장된 쪽 그림을 반드시 직접 본다**(Read 도구로 이미지 파일). 글 없는 책 4권은 그림이 유일한 근거다. 각 책 최소 절반 이상의 쪽을 열어 본다.
- 출력 객체에 `"images_viewed": <연 이미지 수>` 를 넣는다. review=ai_review.
- 그림에 폭력·위험 행동·부적절한 장면이 있으면 flag_pages 에 쪽 번호를 적는다.
