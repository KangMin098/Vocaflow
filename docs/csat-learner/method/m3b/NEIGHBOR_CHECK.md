# M3 기준 v2 — 옆 유형 대조 (NEIGHBOR_CHECK)

대상: `docs/csat-learner/method/criteria-v2.json` (26유형)의 `neighbor.split` · `entry.text` · `method[].step`.
판정: **구별됨** = split·entry·method가 서로 다른 단서/대상을 가리킴 · **겹침** = 같은 문장(또는 거의 같은 문장)을 두 유형이 공유해 학습자가 유형을 가를 수 없음 · **모순** = 한쪽 split이 상대 유형 기술과 어긋남.
제약: holdout 회차 파일 미열람, 원문 인용 없음. 수정은 제안만 (criteria 파일 미수정). n·ids는 criteria-v2 기재값 기준(m1b-matrix 재집계는 하지 않음).

## 1. 주제·요지 계열 (R-GIST · R-TOPIC · R-TITLE · R-CLAIM · R-PURPOSE · X-TITLE)

| 쌍 | 판정 | 근거 한 줄 | 고칠 제안 |
|---|---|---|---|
| R-PURPOSE ↔ R-CLAIM | 구별됨 | 목적=받는 이의 할 일, 주장=필자 판단; entry(보내는 이/받는 이 vs 화제의 편)도 다름 | 없음 |
| R-CLAIM ↔ R-GIST | **모순** | R-CLAIM split은 "주장=당위꼴, 요지=서술꼴"인데 R-GIST split은 "요지는 문장(주장)"이라 요지를 주장으로 부름 | R-GIST split의 "(주장)"을 "(필자 결론의 서술문)"으로 바꿔 CLAIM의 당위/서술 축과 맞춘다 |
| R-GIST ↔ R-TOPIC | **겹침** | entry가 "거듭 나오는 화제/대상을 보고 …정한다"로 사실상 같고, method "역접 뒤/역접·비판을 보고 필자가 기운 쪽을 정한다"가 거의 동일 | GIST entry는 "축이 될 문장 하나"를, TOPIC entry는 "대상+관점 명사구 두 성분"을 고르게 분리; 공유 역접 걸음은 한 유형에만 두고 다른 쪽은 산출 꼴(문장/명사구) 확인 걸음으로 대체 |
| R-TOPIC ↔ R-TITLE | **겹침** | entry 둘 다 "거듭 나오는 대상을 보고 …정한다", method 1도 "결론 문장을 보고 대상과 (관점/방향)을 가른다"로 같은 문장꼴; split 자체는 서로 일관 | R-TITLE에 split 내용("비튼 말꼴을 풀어 대상+관점으로 되돌린다")을 method 걸음으로 하나 넣어 차이를 걸음에 반영 |
| R-TITLE ↔ X-TITLE | 구별됨 | 단일 단락 vs 한 단락만 담은 선지 가리기; X-TITLE entry는 "단락마다" | X-TITLE method에 "한 단락만 담은 선지 걸러내기"를 명시 걸음으로 추가 권장(현재 split에만 있음) |
| R-GIST ↔ R-IMPLY | 구별됨 | 밑줄 한 말 vs 글 전체 축; method 그룹도 층위·비유 중심 | 없음 |

## 2. 빈칸·요약 계열 (R-BLANK · X-BLANK · R-SUMMARY · R-BLANK2 · X-BLANK2)

| 쌍 | 판정 | 근거 한 줄 | 고칠 제안 |
|---|---|---|---|
| R-BLANK ↔ R-SUMMARY | 겹침(부분) | split은 한 칸/두 칸으로 갈리나, "같은 뜻 지문 문장을 찾아 맞댄다" 걸음이 양쪽에 같은 문장꼴로 있음; SUMMARY entry basis가 "화제·축 세우기"인데 entry 문장은 칸 성분 정하기라 라벨 불일치 | SUMMARY 걸음을 "칸 두 개가 한 결론 문장 안에서 짝이 맞는지"로 바꾸고, basis 라벨을 entry 문장과 맞게 재확인 |
| R-BLANK ↔ X-BLANK | **겹침** | X-BLANK 걸음 1 "빈칸 앞 대조 말을 보고 빈칸 쪽 방향을 정한다"가 R-BLANK 걸음 1과 거의 같고, X-BLANK split은 X-TITLE만 다루어 R-BLANK와의 차이를 말하지 않음 | X-BLANK split에 "장문은 두 문단에 걸친 결론을 받는다"를 R-BLANK 대비로 명시; 걸음 1은 "어느 문단 결론인지 먼저 정한다"로 교체 |
| X-BLANK ↔ X-TITLE | 구별됨(비대칭) | X-BLANK는 X-TITLE을 이웃으로 두지만 X-TITLE은 X-BLANK를 두지 않음 | X-TITLE neighbor.types에 X-BLANK 추가 |
| R-BLANK ↔ R-IMPLY | 구별됨(비대칭) | R-BLANK split이 IMPLY를 다루나 R-IMPLY는 R-GIST만 이웃으로 둠 | R-IMPLY neighbor에 R-BLANK 추가 |
| R-BLANK2 ↔ X-BLANK2 | **겹침** | entry 문장이 글자까지 동일하고 걸음 1도 동일(X-BLANK2는 형제 차용, n 작음) | 의도된 차용이면 `from` 표시를 entry에도 달고, X-BLANK2 split에 장문(문단 둘) 단서를 적어 구별점 1개 확보 |
| R-BLANK2 ↔ R-BLANK | 구별됨 | 둘째 칸 쌍에서 갈림을 명시 | 없음(n=3, 소표본 주의 표기 권장) |

## 3. 순서·삽입 계열 (R-ORDER · X-ORDER · R-INSERT · R-IRRELEVANT)

| 쌍 | 판정 | 근거 한 줄 | 고칠 제안 |
|---|---|---|---|
| R-ORDER ↔ R-INSERT | 구별됨 | 고리 둘 동시 vs 한 문장 앞뒤 고리 하나; entry도 주어진 글 끝 vs 주어진 문장 | 없음 |
| R-ORDER ↔ X-ORDER | 구별됨 | 논리 고리(지시어·연결사) vs 사건 시간(때·장소 표지, 행동→반응) | 없음 |
| R-INSERT ↔ R-IRRELEVANT | 구별됨(비대칭) | INSERT split은 "같은 고리를 반대로 본다"로 명확하나 IRRELEVANT split은 GIST 쪽만 말함 | IRRELEVANT split에 "삽입처럼 끊긴 자리를 찾지 않고 축에서 벗어난 문장을 뺀다"를 추가 |

## 4. 일치·안내·도표 계열 (R-FACT · X-FACT · R-NOTICE · R-CHART)

| 쌍 | 판정 | 근거 한 줄 | 고칠 제안 |
|---|---|---|---|
| R-FACT ↔ R-NOTICE | 구별됨 | 인물 삶의 사건 vs 안내 항목 값; entry(때·곳·행동 vs 선지 머리말→항목) 다름 | 없음 |
| R-FACT ↔ X-FACT | 구별됨(약함) | split은 인물 삶 vs 장문 이야기로 갈리나 entry가 "때·곳·행동" / "누가·무엇을"로 비슷하고 "반대말 짝" 걸음 공유 | X-FACT entry에 "장면 순서를 먼저 잡는다" 등 장문 고유 단서 하나 추가 |
| R-NOTICE ↔ R-CHART | 구별됨 | 값 그대로 대기 vs 비교·계산; CHART n=3(소표본) | CHART에 소표본 표기 유지 |
| X-FACT ↔ X-REFER | 구별됨 | 양쪽 split이 거울처럼 일치(사건 값 vs 밑줄 인물) | 없음 |

## 5. 지칭 계열 (R-REFER · X-REFER)

| 쌍 | 판정 | 근거 한 줄 | 고칠 제안 |
|---|---|---|---|
| R-REFER ↔ X-REFER | **겹침** | method 1·2 문장이 글자까지 동일하고 split은 지문 길이만 말함; 차이는 X-REFER의 대사 화자 걸음 하나 | 공유를 인정하는 형제 구조로 `from` 표기하고, X-REFER에 "장면이 바뀔 때 후보를 다시 세운다" 걸음을 고유 걸음으로 추가 |

## 6. 어휘·어법 계열 (R-VOCAB · X-VOCAB · R-GRAMMAR)

| 쌍 | 판정 | 근거 한 줄 | 고칠 제안 |
|---|---|---|---|
| R-VOCAB ↔ R-GRAMMAR | 구별됨 | 꼴이 자리에 맞는지 vs 뜻 방향; entry(역할 vs 늘림·줄임) 다름 | 없음 |
| R-VOCAB ↔ X-VOCAB | **겹침** | "반대말로 바꿔 넣고 어느 쪽이 이어지는지 가른다"가 글자까지 동일, entry·걸음 1도 "밑줄 (바로) 앞뒤 … 방향을 정한다"로 같음; R-VOCAB split에 X-VOCAB 대비가 없음 | R-VOCAB split에 "단문은 결론 문장까지, 장문은 인접 진술에 맞춘다"를 추가(X-VOCAB의 잔 라벨과 일치); 공유 걸음은 `from` 표기 |
| X-VOCAB ↔ X-REFER | 구별됨 | 누구인지 vs 뜻 방향 | 없음 |

## 요약 표

| 판정 | 쌍 수 | 쌍 |
|---|---|---|
| 구별됨 | 17 | PURPOSE–CLAIM, GIST–IMPLY, TITLE–X-TITLE, BLANK2–BLANK, X-BLANK–X-TITLE*, BLANK–IMPLY*, ORDER–INSERT, ORDER–X-ORDER, INSERT–IRRELEVANT*, FACT–NOTICE, FACT–X-FACT(약), NOTICE–CHART, X-FACT–X-REFER, VOCAB–GRAMMAR, X-VOCAB–X-REFER (+ 소표본 주석 2) |
| 겹침 | 7 | GIST–TOPIC, TOPIC–TITLE, BLANK–SUMMARY(부분), BLANK–X-BLANK, BLANK2–X-BLANK2, REFER–X-REFER, VOCAB–X-VOCAB |
| 모순 | 1 | CLAIM–GIST (요지를 "주장"으로 부름 vs 주장=당위꼴) |

\* 이웃 목록 비대칭(한쪽만 상대를 이웃으로 둠): X-TITLE→X-BLANK, R-IMPLY→R-BLANK, R-IRRELEVANT split의 INSERT 대비 누락.

우선 고칠 순서: ① CLAIM–GIST 모순 문구 ② 글자 동일 공유 걸음(REFER, VOCAB, BLANK2)에 `from` 표기 또는 고유 걸음 ③ GIST/TOPIC/TITLE entry를 산출 꼴(문장·명사구·비튼 말)로 분리 ④ 이웃 목록 대칭화.
