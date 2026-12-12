# 6막 4차 걷기 — 결함 목록 (round4 · 2026-12-05)

round3와 같은 방법(walk3/lib4 → walk4/lib5, 저장 경로만 round4). 별도 dev 서버 localhost:3100(distDir `.next-dev-segwalk`), 17개 경로 1회 예열 후 캡처. 5구간 × 375·1440, 일반 구간은 `/for/adult`. 서재 경로 preschool·elementary·middle 375, middle·high 1440(`*-L1~L4`). 대상 커밋 6f67ee984. 코드 수정·DB 직접 쓰기 없음(배치 저장은 걷기 자체 동작), 「내 학습에 추가」 누르지 않음.

## 결론

**깨끗하지 않음.** 깨짐 수준(404·진행 불능·오류 화면·가로 넘침) 결함은 0이다. 구간 일관성 결함이 1건 새로 나왔고(R4-1), 부분 남은 것이 2건(N3 중등 375 · #16 /start 한 줄)이다.

## 6f67ee984 고침 판정

| # | 판정 | 근거 |
|---|---|---|
| R3-1 | 고침 | preschool-375-L1-shelf — 추천·짧게 읽기 줄이 Bed-Time Stories · The Mango Tree · The Race(전부 A1 · 그림책). Fifi and Teddy(V7) 없음. 표지 있는 책이 먼저 |
| R3-2 / #14 | 고침 | middle-1440-09-hub-bottom — V4 학습자 「새로 들어온 고전」이 How Many? · Bed-Time Stories · Who Stole Bhaiya's Smile? · The Race · The Mango Tree(1~5분). Canterbury Tales 없음. 단 R4-1 |
| N3 미취학 375 | 고침 | preschool-375-11-library — 「혼자 읽는 책 1 · 함께 읽는 그림책 2 · 새 낱말 5개」가 히어로 위, 첫 화면 안 |
| N3 중등 375 | 부분(남음) | middle-375-11-library — 중등에는 두 줄이 없고, 첫 화면은 여전히 히어로와 「도서」 머리까지. 첫 진열 줄은 첫 화면 밖 |
| #13 | 고침 | middle-375-06: 「46 · V4 칸 짧은 글」 + 「V4 칸 하나에서 읽히는 수예요 — 아래 칸 자료는 세지 않았어요」 / middle-375-10-course: 「내 칸 V1~V4 누적 발행 글 281편」. 두 숫자가 DB와 맞음(V4 칸 발행 46 · V1~V4 누적 281) |
| #16 | 부분 | 대문·/for/preschool·/for/elementary·/for/adult·/start 첫 화면 본문에 「준비 중」 0. 남은 곳 하나: preschool-*-05-start-excerpt 「V0 글은 준비 중이라 V1 글이에요」. 대문 긴 문단(220자 초과) 1개 여전 |

## 앞 회차 고침 재확인

| # | 판정 | 근거 |
|---|---|---|
| 1·2 | 유지 | preschool/elementary-*-14-guardian — 안내·출구, 404 없음 |
| 3 | 유지 | 미취학 서재에 성인 책 없음(그림책 3권만) |
| 4 / N4 | 유지 | preschool-*-06 — V1 글로 열림, 문구 일치 |
| 5·6 | 유지 | preschool/elementary-*-09-hub-bottom |
| 7 / N5 | 유지 | high-375-12/13 |
| 8 | 유지 | high/general-*-10-course |
| 10 | 유지 | 전 캡처 134장 `scrollWidth − innerWidth = 0` |
| 11 | 유지 | CTA `/library/books/<id>` 「미리보고 내 학습에 추가」(lib5 5경로) |
| 12 | 유지 | 44px 미만은 경로마다 1(건너뛰기 링크) |
| N1 | 유지 | middle-*-L1-shelf 첫 줄 「추천 도서」 How Many? · Who Stole Bhaiya's Smile? … 성인 희곡 없음 |
| N2 | 유지 | preschool 머리 「혼자 읽는 책 1 · 함께 읽는 그림책 2」 = 진열 3권 |
| N6 | 유지 | *-L3-item·L4-preview — 도서 입구·미리보기 그려짐 |

## 신규 결함

| # | 구간 | 경로 | 폭 | 캡처 | 무엇이 깨졌나 | 의심 소스 |
|---|---|---|---|---|---|---|
| R4-1 | 중등(모든 구간 공통 의심) | /hub 「새로 들어온 고전」 수준 열 | 1440 | middle-1440-09-hub-bottom.png | 같은 책의 CEFR 표기가 서재와 다르다 — 허브: How Many? **B1** · Bed-Time Stories **B1** · The Race **A2** · The Mango Tree **A2** / 서재(middle-*-L1-shelf): How Many? A2 · Bed-Time Stories A1 · The Race A1 · The Mango Tree A1. 미취학·초등 그림책이 허브에선 B1로 보임 | lib/learner/hub-portal-query.ts(수준 열이 서재와 다른 컬럼 — book_v_level 환산 등 — 을 읽는 것으로 의심) |

참고(결함 아님): preschool-1440-10-course 콘솔에 「Failed to fetch RSC payload for /hub … Falling back to browser navigation」 1회(dev 첫 컴파일 중 이동, 화면 정상). 걷기 스크립트의 /library/books 카드 클릭은 「no book card」(카드에 img 버튼이 없어 선택자 불일치 — round3와 같음), 서재 경로는 lib5에서 별도로 다 걸음.

## 개수
6f67ee984 대상 6건(R3-1 · R3-2/#14 · N3 두 폭 · #13 · #16) 중 고침 4 · 부분 2(N3 중등 375 · #16 한 줄). 앞 회차 고침 전부 유지. 신규 1(R4-1, 구간 일관성). 깨짐 수준 0.
