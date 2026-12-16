# age_band 재판정 지시 (2026-12-17 · 20261217-ageband · ai_review)

입력: judge-input.json (15권 · 500 슬레이트 중 age_band 미판정 · 쪽 글 pages[]). 이전 두 AI 판정이 갈렸거나 보류된 책이다.
모든 책을 빠짐없이 본문 전부 읽고, id 순서 그대로 JSON 배열 한 개로 출력한다.

{"id": "...", "verdict": "kids|all|teen|adult|hold", "reasons": "한국어 한 줄", "flag_pages": [걸리는 쪽 번호(1부터)]}

- kids = 초등 아이 대상·걸림 없음. all = 누구나(아이도 괜찮지만 아이 대상 글은 아님). teen/adult = 아이 부적합(폭력·성·약물·공포 등 구체 근거 쪽 적기). hold = 판단 근거 부족.
- 근거 없는 추측 금지. 사람 검수가 아니라 AI 판정이다. 다른 판정 파일을 보지 않는다.
