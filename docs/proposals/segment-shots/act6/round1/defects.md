# 6막 1차 걷기 — 결함 목록 (round1)

캡처 113장 판독 결과. 코드 수정·커밋·DB 쓰기 없음.

## 빠진 캡처
- general-375-01~13 전체 없음 · general-1440-12-dashboard 없음 (high·middle·general 는 보호자 단계 대상 아님 — 13 없음은 정상).
- 보충 시도 불가: localhost:3000 은 LISTENING(PID 15368)이나 `/` · `/start` 요청이 60~90초 안에 응답 없음. 같은 포트에 두 번째 서버는 띄우지 않음 → 다음 회차에서 서버 복구 후 보충.

## 사다리 모션 · 서가 두 줄
- `/start` 사다리: 375px 에서 위쪽 가로 띠(12칸)로 보이고 결과 화면에서 V0 칸에 불이 켜짐(preschool-375-04/06). 정지 캡처라 「옮겨 가는」 움직임 자체는 확인 불가 — 영상/연속 캡처 필요.
- 서가 두 줄(혼자/함께 읽기): 서재 캡처가 15,000px 전체 페이지 축소본이라 두 줄 표기를 판독할 수 없음 → 다음 회차에 첫 화면 영역만 따로 캡처.

## 결함

| # | 구간 | 경로 | 폭 | 캡처 | 무엇이 깨졌나 | 의심 소스 |
|---|---|---|---|---|---|---|
| 1 | 초등 | 보호자 뼈대 | 375 (1440 동일 추정) | elementary-375-13-guardian.png | 404 「페이지를 찾을 수 없어요」 — 막다른 길 | 보호자 라우트(apps/web/src/app/(…)/guardian 또는 걷기 스크립트의 URL) · 상단 「보호자·교사」 링크 대상 |
| 2 | 미취학 | 보호자 뼈대 | 375 | preschool-375-13-guardian.png | 같은 404 | 위와 같음 |
| 3 | 미취학 | /library | 375 | preschool-375-10-library.png · -11-library-item.png | 미취학 계정 서재에 성인 도서(The Proposal · Hyacinth Halvey · Spreading the News · Trifles 등)가 노출 — 구간과 맞지 않는 내용 | 서재 목록의 구간(연령대) 필터 — apps/web/src/app/library 목록 쿼리 |
| 4 | 미취학 | /start 결과 | 375 | preschool-375-06-start-result.png | 「이 칸에서 지금 열린 것: 준비 중」 — V0 칸 공급 0, 빈 약속 | /start 결과 컴포넌트 · V0 공급(낮은 칸 발행 승인 대기와 연동) |
| 5 | 미취학 | 오늘(hub) | 375 | preschool-375-08-hub.png | 03 「한 줄 책」 카드가 「준비 중」 — 막다른 카드; 하단 탭 바가 카드 내용을 가림(스크롤 여백 부족) | hub 오늘 카드 · 하단 탭 바 padding-bottom |
| 6 | 초등 | 오늘(hub) | 375 | elementary-375-08-hub.png | 4번째 카드가 하단 탭 바에 가려 제목 판독 불가(저자 「Kanchan Bannerjee」만 보임) | 하단 탭 바 고정 영역 · 페이지 하단 여백 |
| 7 | 고등 | /dashboard | 375 | high-375-12-dashboard.png | 「기억이 버티는 시간」 카드가 하단 탭 바에 겹쳐 글자가 잘림; 「어휘의 무게중심」 제목 아래 내용 없음(빈 칸); V7 막대 위 「12.5」 출처 불명 숫자 | dashboard 섹션 컴포넌트 · 하단 탭 바 여백 |
| 8 | 고등 · 일반 | 과정 | 375 · 1440 | high-375-09-course.png · general-1440-09-course.png | 「무엇을 위해 읽나요」 네 단추만 있고 나머지 빈 화면 — 선택 전 다음 걸음 안내 없음(시험 구간인데 목적을 또 물음) | 과정(course) 목적 선택 화면 |
| 9 | 중등 | 서재→읽기 | 375 | middle-375-12-reader.png | 읽기 화면 캡처가 서재 전체 목록 + 맨 아래 읽기 영역으로 찍힘 — 책 열기가 별도 화면으로 넘어가지 않거나 캡처 위치 오류(확인 필요) | 서재 항목 열기 동작 · 걷기 스크립트 |

## 판독 한계
113장 중 핵심 단계 위주로 판독(다섯 구간 전부 동일 단계 대조는 다음 회차). 1440 서재·기록 일부와 general 375 는 미판독/미캡처.

## 보충 — 독립 걷기 자동 측정(중등 1440·375 · DOM 탐침)

시험 계정 5개(개발 DB, `.env.seg-walk.local` · gitignore 확인)로 걸었다. 중등만 자동 탐침 수치가 남았고, 나머지 구간은 캡처만(20:02 이후 localhost:3000 이 60초 무응답 → 실행 중단, general-375 미캡처).

| # | 구간 | 단계 | 폭 | 캡처 | 결함 | 의심 소스 |
|---|---|---|---|---|---|---|
| 10 | 중등 | 서재 /library/books | 375 | middle-375-10-library.png | 가로 넘침 24px(scrollWidth−innerWidth) · 페이지 16,000px 길이 | apps/web/src/app/(main)/library/books |
| 11 | 중등 | 서재 → 책 열기 | 1440·375 | middle-*-11-library-item.png | `main` 안에 책 상세/읽기 링크(/library/books/<id>·/text/)가 첫 화면에 없음 — 첫 링크가 자기 목록(/library/books) · 「읽기」 단추 없음 → 읽히는 책을 열지 못함(막다른 길 또는 카드가 링크 아님) | library 목록 카드 컴포넌트 |
| 12 | 중등 | 과정 /reading-lab | 1440·375 | middle-*-09-course.png | 44px 미만 대상 13개(낱말 사이 「/」 끊기 단추) | apps/web/src/app/(main)/reading-lab |
| 13 | 중등 | /start 결과 ↔ 과정 | 1440 | middle-1440-06-start-result.png · middle-375-09-course.png | 같은 V4 인데 「짧은 글 21」과 「V4 발행 글 66편」 — 숫자 정의 불일치(같은 칸 수치가 둘) | components/start/StartFlow.tsx OpenThings · reading-lab 로더 |
| 14 | 중등 | 오늘 /hub | 1440 | middle-1440-08-hub.png | 학습자 오늘 화면 아래에 홍보 섹션(「고전 293권 글 380편」·「학급과 함께, 초대코드」 교사 홍보·「START TODAY」) — 글자 과다·구간 무관 메뉴 · V4 학습자에게 B1·6~18시간 고전이 「새로 들어온 고전」으로 | app/(main)/hub · 대문 섹션 재사용 |
| 15 | 중등 | 화면 전환 | 1440 | (console) | `Failed to fetch RSC payload` 2회(/reading-lab · /library/books 이동 시) — 서버 과부하 신호 | dev 서버 |
| 16 | 공통 | 대문 · /for/middle | 1440·375 | middle-*-01-gate.png · -02-for.png | 44px 미만 대상 8~9개 · 대문에 220자 넘는 문단 1 · 「준비 중」 문구 노출 | app/page.tsx · (marketing)/for |

배치(/start)는 중등에서 band→path→grade→낱말 6→토막→시작 까지 끊김 없이 저장, 다음 화면 /hub(V4 표시 확인).
