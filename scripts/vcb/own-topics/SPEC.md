# Vocaflow 자체 주제 분류 — 작성 규칙 (2026-11-13)

목적: 외부 Oxford 주제 매핑(`dictionary_word_categories` source=imported, 권리 불명)을 쓰지 않고,
Vocaflow 가 직접 판단한 상위 주제로 주제별 단어장을 만든다. **외부 주제 목록·DB 매핑·웹을 보지 않는다.**

입력: `run-20261113/chunk-NN.json` — `[{word, pos, meaning_ko, v_level}]` (뜻은 검증된 출처만).
출력: `run-20261113/chunk-NN.out.json` — 입력과 같은 순서·같은 수:

```json
{"word": "tram", "topics": ["travel"], "confidence": "high"}
```

- `topics`: 0~2개. 아래 18개 키만. **그 주제의 단어장에 넣었을 때 학습자가 "이 주제 낱말"이라고 바로 납득할 때만** 붙인다.
  일반어(make, thing, important, quickly …)·기능어·추상 일반어는 `[]`.
- `confidence`: high(전형적) · medium(주제 안에서 쓰이지만 덜 전형적). 애매하면 붙이지 않는다.

| 키 | 범위 |
|---|---|
| animals | 동물·곤충·새·물고기, 동물의 몸·행동 |
| appearance | 외모·체형·옷·장신구·패션 |
| communication | 말하기·글·언어·대화·매체·통신 |
| culture | 예술·음악·문학·종교·전통·축제 |
| food-and-drink | 음식·재료·요리·식사·음료·맛 |
| functions | 의사소통 기능 표현(인사·사과·요청·동의·감사 등) — 대개 구·감탄사 |
| health | 몸·질병·치료·의료·건강 습관 |
| homes-and-buildings | 집·방·가구·건물·건축·살림 |
| leisure | 취미·놀이·여가 활동·게임 |
| notions | 시간 외 일반 개념 중 수량·크기·모양·색·위치 등 "기본 개념어" |
| people | 사람·가족·관계·성격·감정·직업 이름 |
| politics-and-society | 정치·법·정부·사회 문제·경제 정책·군사 |
| science-and-technology | 과학·수학·기술·컴퓨터·실험 |
| sport | 운동 종목·경기·선수·장비 |
| the-natural-world | 날씨·지형·식물·환경·자연 현상 |
| time-and-space | 시간·날짜·계절·방향·거리·공간 |
| travel | 여행·교통·숙박·관광·길 찾기 |
| work-and-business | 일·직장·회사·돈·거래·산업 |

예: `lion`→animals · `fever`→health · `parliament`→politics-and-society · `beautiful`→appearance(medium) ·
`the`→[] · `however`→[] · `seed`→the-natural-world · `bank`→work-and-business(medium).
