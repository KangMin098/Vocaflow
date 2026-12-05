# 6막 3차 걷기 — 결함 목록 (round3 · 2026-12-05)

round2와 같은 방법(walk2/lib3 재사용 · 별도 dev 서버 localhost:3100, distDir `.next-dev-segwalk`, 각 경로 1회 예열 후 캡처). 5구간 × 375·1440, 일반 구간은 `/for/adult`. 서재 경로는 preschool·elementary·middle 375, middle·high 1440(`*-L1~L4`). 대상 커밋 1781987750 이하. 코드 수정·DB 직접 쓰기 없음(배치 저장은 걷기 자체 동작), 「내 학습에 추가」 누르지 않음.

## round2 신규 결함 판정

| # | 판정 | 근거 |
|---|---|---|
| N1 | 고침 | middle-375/1440-L1-shelf — 중등 첫 진열이 「추천 도서」(How Many? A2 · Who Stole Bhaiya's Smile? A2 …), 성인 희곡 줄 없음. 고등(high-1440-L1)의 「삽화와 함께 읽기」에 V8 희곡이 있으나 V7 학습자 기준 「도전적」이라 구간 안 |
| N2 | 고침 | preschool-1440-11-library — 머리 「혼자 읽는 책 1 · 함께 읽는 그림책 3」, 「전체 도서 4」·진열 4권과 일치. 단 혼자 읽는 1권이 V7 책(아래 R3-1) |
| N3 | 부분 | 1440은 두 줄이 히어로 위 첫 화면에 보임(preschool-1440-11). 375는 첫 화면이 여전히 히어로뿐(middle-375-11-library) |
| N4 | 고침 | preschool-375-06-start-result — 「V0에는 아직 없어요 — 바로 위 V1에서 열린 것」으로 문구가 자료와 맞음 |
| N5 | 고침 | high-375-13-dashboard-bottom — 「학습 관리」 제목 반복 없음, 「—」 값 표기 안 보임 |
| N6 | 고침 | middle-375-L3-item 외 5건 — 도서 입구가 난이도 지수·본문 미리보기·단어장까지 그려짐(스피너 아님), L4 미리보기도 열림 |

## round1 결함 재확인

| # | 판정 | 근거 |
|---|---|---|
| 1·2 | 고침 유지 | *-14-guardian — 안내·출구, 404 없음 |
| 3 | 고침 유지(관찰) | 미취학 서재에 성인 희곡 없음. 단 R3-1 |
| 4 | 고침 유지 | preschool-*-06 (N4 참조) |
| 5·6 | 고침 유지 | preschool/elementary-*-09-hub-bottom |
| 7 | 고침 유지 | high-375-12/13 |
| 8 | 고침 유지 | high/general-*-10-course |
| 10 | 고침 유지 | 전 캡처 `scrollWidth − innerWidth = 0` |
| 11 | 고침 유지 | CTA `/library/books/<id>` 「미리보고 내 학습에 추가」 |
| 12 | 고침 유지 | /reading-lab 44px 미만 1(건너뛰기 링크 1×1) |
| 13 | 부분(남음) | middle-375-06: V4 「짧은 글 38」 / middle-375-10-course: 「V4까지(V1~V4) 발행 글 247편」. 정의 문구는 있으나 두 숫자가 그대로 나란함 |
| 14 | 남음 | middle-1440-09-hub-bottom — V4 학습자의 「새로 들어온 고전」이 The Canterbury Tales(C1·17시간) 한 권. round2보다 더 벗어남 |
| 16 | 부분(남음) | 대문·/for/preschool·/for/adult 「준비 중」 문구, 대문 긴 문단 1 여전 |

## 신규 결함

| # | 구간 | 경로 | 폭 | 캡처 | 무엇이 깨졌나 | 의심 소스 |
|---|---|---|---|---|---|---|
| R3-1 | 미취학 | /library/books 추천·짧게 읽기 첫 카드 | 375·1440 | preschool-375-L1-shelf.png | V0 아이의 첫 카드가 「Fifi and Teddy · A1 · V7부터 읽혀요」(표지 없음). 「혼자 읽는 책 1」도 이 책 — 미취학 칸 거르기가 그림책 아닌 V7 책을 통과시킴 | lib/library/band-shelf-catalog.ts(1781987 신규 칸 거르기: CEFR A1만 보고 readable level 미검사 의심) |
| R3-2 | 중등 | /hub 「새로 들어온 고전」 | 1440 | middle-1440-09-hub-bottom.png | #14와 같은 뿌리 — V4에게 C1·17시간 책 | lib/learner/hub-book-pick.ts · hub-portal-query.ts |

참고(결함 아님): middle-375-07-after-start가 「저장하는 중…」 순간을 찍음(3초 대기 내 이동 전). 이어진 /hub 정상. dev 첫 컴파일 RSC 오류 없음.

## 개수
round2 신규 6건 중 고침 5 · 부분 1(N3). round1 고침 11건 유지 · #13·#16 부분 · #14 남음. 신규 2건(R3-2는 #14 연장). 깨짐 수준(404·진행 불능·오류 화면) 결함 0.
