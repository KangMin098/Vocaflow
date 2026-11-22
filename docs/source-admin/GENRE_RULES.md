# 기출 갈래 판정 규칙 (genre-judge-1 · 2026-11-22 · 작업 S)

표 `csat_item_genre` 한 행 = 평가원 기출 문항 하나의 지문 갈래. `source=existing` 은 유형에서 바로 정한 값(도표 → chart · 안내문 → practical/notice · 장문 이야기 → narrative/story), `source=judged` 는 판정자가 지문을 읽고 붙인 값. 판정은 비어 있는 열(`need`)만 채운다.
드레인: `scripts/source-genre/genre-export.mjs` → 판정자가 `chunk-NN.out.json` → `genre-import.mjs --commit`(재실행 안전 · 빈 열만 · 건너뛴 수 출력). 기출 원문은 외부로 보내지 않는다.

## mode — 서술 방식(지문 전체의 주된 방식 하나)
- `argument` 논증: 필자가 주장 · 당위 · 평가를 세우고 근거로 민다(should · must · 반론 뒤 반박 · 「~해야 한다」 요지).
- `exposition` 설명: 개념 · 현상 · 원리 · 연구 결과를 풀어 알린다(주장보다 사실 · 기제 전달이 목적).
- `narrative` 서사: 인물 · 사건 · 시간 흐름이 중심(일화 · 이야기 · 경험담). 일화로 시작해 교훈을 끌어내도 본문 대부분이 사건이면 narrative.
- `practical` 실용문: 편지 · 이메일 · 안내 · 공지 · 광고(받는 이가 정해진 글).
- `biography` 전기: 실존 인물의 생애 · 업적 소개(내용 일치형에 많음).
- `chart` 도표 설명.

## field — 분야(소재)
`humanities` 인문(철학 · 역사 · 언어 · 문학 · 심리 중 인간 마음 일반) · `social` 사회(경제 · 경영 · 정치 · 법 · 사회학 · 교육 · 미디어) · `natural` 자연(생물 · 물리 · 화학 · 지구 · 의학) · `technology` 기술(공학 · 컴퓨터 · 기술의 사회 영향 중 기술이 중심) · `arts` 예술(음악 · 미술 · 건축 · 문학 창작 · 공연) · `life` 생활(일상 · 운동 · 취미 · 인간관계 · 행사 안내).

## register — 글의 성격(어디서 뽑은 꼴인가)
도표(chart) 문항은 `news`(통계 보고 꼴). `academic` 학술서 · 개론서 발췌 꼴(개념어 · 연구 인용 · 비인칭) · `essay` 교양 에세이 꼴(필자 목소리 · 1인칭 · 비유) · `news` 기사 꼴(최근 사건 · 보도 문체) · `story` 이야기 꼴 · `notice` 안내 · 편지 꼴.

## abstraction — 추상도
`low` 구체 사물 · 사건 · 사람 중심 · `mid` 구체 예와 일반 진술이 섞임 · `high` 개념 · 원리 · 일반화가 대부분(구체 예가 거의 없음).

## reason_ko
한두 문장 · 판단 근거가 된 지문 특징(예: 「1인칭 경험 뒤 일반화 — 교양 에세이 꼴」). 지문을 옮겨 적지 않는다.
