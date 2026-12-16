# Play 큐레이션 판정 지시 (2026-12-17 · 20261217-fkb · ai_review)

입력: scripts/play/curation/runs/20261217-fkb/judge-input.json (7권 · StoryWeaver 그림책 · pages = 쪽 글).
책마다 아래를 판정해 JSON 배열 한 개로 출력한다. 모든 책을 빠짐없이, 입력 순서 그대로. JSON 외 다른 글 금지.

{"id": "...", "verdict": "kids|all|teen|adult|hold", "reasons": "한국어 한 줄", "flag_pages": [], "type": "story|info", "stem": true|false, "stem_loop": "investigate|why|compare_explain|null", "shelf": "이야기|생활|과학·자연|세계·사람"}

- verdict: 초등 아이에게 보여도 되는가. kids=아이 대상·걸림 없음, all=누구나, teen/adult=아이 부적합(폭력·성·약물 등), hold=판단 근거 부족.
- flag_pages: 걸리는 쪽 번호(0부터). 없으면 [].
- type: story = 인물·사건이 있는 이야기 / info = 사실 설명·개념.
- stem: 과학·자연·수학·기술 개념을 아이가 탐구할 거리가 본문에 있으면 true. stem=false 면 stem_loop=null.
- stem_loop: investigate(관찰·세기·조사) / why(원인·이유) / compare_explain(비교·분류·설명).
- 근거 없는 추측 금지. 사람 검수가 아니라 AI 판정이다.
