# 6막 2차 걷기 — 결함 목록 (round2 · 2026-12-05)

별도 dev 서버(localhost:3100, distDir `.next-dev-segwalk`)에서 5구간 × 375·1440을 걸었다. 첫 화면은 뷰포트만 찍었고 /hub·/dashboard는 맨 아래까지 내린 화면도 찍었다. 서재 첫 진열 줄은 `*-L1-shelf`, 도서 대화상자는 `*-L2-dialog`, 도서 입구는 `*-L3-item`이다(서재 경로는 4건만: preschool·elementary·middle 375, high 1440). 코드 수정·커밋·DB 직접 쓰기 없음. 단, 배치(/start) 저장은 걷기 자체가 하는 일이다. 도서 등록(「내 학습에 추가」)은 하지 않았다.

## round1 결함 판정

| # | 판정 | 근거 캡처 · 메모 |
|---|---|---|
| 1 | 고침 | elementary-*-14-guardian — 404가 아니라 「보호자 보기는 아직 열리지 않았어요」 안내와 「내 기록 보기」·「학급 화면(교사)」 출구 |
| 2 | 고침 | preschool-375-14-guardian — 위와 같음 |
| 3 | 고침 | preschool-375-L1-shelf — 미취학 서재에는 The Mango Tree(A1 그림책)만 보이고 성인 희곡은 없음 |
| 4 | 고침(관찰 1) | preschool-375-06-start-result — 「준비 중」 대신 「15 V1 짧은 글 · 14 V1 단어장」. 다만 V0에서 시작한다고 하면서 열린 것은 V1 자료다(아래 신규 N4) |
| 5 | 고침 | preschool-375-09-hub-bottom — 03 「한 줄 책」이 「준비 중」이 아니고 탭 바에 가리지 않음 |
| 6 | 고침 | elementary-375-09-hub-bottom — 4번째 카드 「The Mango Tree」 제목이 탭 바 위로 다 보임 |
| 7 | 고침 | high-375-12/13 — 「12.5」는 날짜 「12/5」로 바뀌고 「막대 위 날짜는 그 칸에 닿은 날」 설명 있음; 맨 아래 「최근」 카드도 탭 바 위로 보임. 「어휘의 무게중심」 빈 칸은 이번 첫 화면·맨 아래에 보이지 않음(중간 구간 미캡처) |
| 8 | 고침 | high-375-10-course · general — 목적 단추 아래 기출 문항·단어장 묶음이 바로 이어짐 |
| 9 | 걷기 스크립트 문제(앱 결함 아님) | 카드는 `article > a.book-title-card__main`(클릭 시 대화상자). 이번에는 대화상자 → 주 CTA → `/library/books/[id]`까지 갔다. 미등록 계정이라 `/text/` 읽기 화면은 등록 없이는 열 수 없어 찍지 않음 |
| 10 | 고침 | 서재 모든 구간 `scrollWidth − innerWidth = 0` |
| 11 | 고침 | 카드 링크가 `/library/books/<id>`로 열리고 대화상자 주 CTA 「미리보고 내 학습에 추가」가 동작 |
| 12 | 고침 | /reading-lab 44px 미만 대상 0(건너뛰기 링크 1×1 제외) |
| 13 | 부분 | middle-375-06: V4 「짧은 글 28」 / middle-375-10-course: 「V4까지 읽히는 발행 글 137편」. 정의가 다름(칸 = V4 하나 vs V1~V4 누적)을 문구가 밝혀 모순은 아니나, 두 화면에 다른 숫자가 그대로 나란함 |
| 14 | 부분 | middle-1440-09-hub-bottom — 홍보 섹션(학급 초대코드·START TODAY)은 사라짐. 그러나 V4 학습자에게 「새로 들어온 고전」이 전부 B1·6~32시간 책(Anne of Avonlea, Household Tales …) |
| 15 | 재현 안 됨(서버) | `Failed to fetch RSC payload` 이번에도 다수(첫 컴파일 중 이동). dev 서버 첫 컴파일 현상으로 보고 결함에서 뺌 |
| 16 | 부분 | 대문·/for 「준비 중」 문구 여전, 영어 411자 문단 1(「Every reader encounters…」), 하단 링크 폭 24~36px(높이는 44) |

## 신규 결함

| # | 구간 | 경로 | 폭 | 캡처 | 무엇이 깨졌나 | 의심 소스 |
|---|---|---|---|---|---|---|
| N1 | 중등 | /library/books 첫 진열 | 375·1440 | middle-375-L1-shelf.png | V4 학습자의 첫 진열 줄 「삽화와 함께 읽기」가 V8·V9 성인 희곡(Suppressed Desires · The Proposal · Trifles · Hyacinth Halvey, 「어려워요」)으로 시작 — 구간과 안 맞는 책이 맨 앞 | components/library/browse/BooksExplorer.tsx 501행 `illustrated` 줄(수준 정렬·거르기 없음) |
| N2 | 미취학 | /library/books 머리 | 375 | preschool-375-L1-shelf.png | 「혼자 읽는 글·책 43 · 함께 읽는 그림책 2」인데 같은 화면 「전체 도서 1」·진열 1권 — V0 아이에게 「혼자 읽는 43」, 함께 읽는 2권 중 1권만 보임(숫자와 진열 불일치) | 서재 머리 두 줄 집계(readable-level.ts readAlone/readAlong 집계 쿼리)·진열 필터 |
| N3 | 서재 두 줄 | /library/books 첫 화면 | 375·1440 | middle-1440-11-library.png · middle-375-11-library.png | 첫 화면 전체가 히어로(「읽고 싶은 이야기…」)라 혼자/함께 읽기 두 줄이 첫 화면에 안 보임 — 한 번 내려야 보임 | books-reference__hero |
| N4 | 미취학 | /start 결과 | 375 | preschool-375-06-start-result.png | 「V0에서 시작해요」 아래 「이 칸에서 지금 열린 것」이 V1 짧은 글·V1 단어장 — 「이 칸」 문구와 다른 칸 자료 | components/start/StartFlow.tsx OpenThings |
| N5 | 일반 | /dashboard 맨 아래 | 375 | high-375-13-dashboard-bottom.png(일반 동일) | 「학습 관리」 제목 바로 아래 같은 글 「학습 관리」 반복; 「문제까지 푼 글 —」 값 없음 표기 | dashboard 학습 관리 섹션 |
| N6 | 공통 | /library/books/[id] 도서 입구 | 375·1440 | middle-375-L3-item.png · high-1440-L3-item.png | 대화상자 CTA 뒤 도서 입구가 networkidle + 1초 뒤에도 가운데 스피너만(4건 모두). dev 첫 컴파일일 수 있어 확인 필요 | app/(main)/library/books/[bookId] 로딩 |

참고(결함 아님): 걷기 스크립트가 일반 구간을 `/for/general`로 불러 404 — 실제 경로는 `/for/adult`. preschool-1440 로그인 1회 30초 초과(첫 컴파일).

## 개수
round1 16건 중 고침 11 · 부분 3(#13·#14·#16) · 스크립트 문제 1(#9) · 서버 현상 1(#15). 신규 6건(N6은 확인 필요).
