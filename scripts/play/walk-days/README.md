# 검사용 아이 걷기 · 날짜 당기기 (방법 정렬 5차)

검사용 아이(구간 가 `검사2차-가5세`)로 실제 경로를 걷는 Playwright 스크립트와, 둘째·셋째 날을 걷기 위해 검사용 아이 셋의 기록 시각을 하루씩 당기는 SQL.

## 준비

- 개발 서버 3130: `apps/web` 에서 `node D:/workspace/Vocaflow-AI-Control/bin/qa-withenv.mjs --dotenv <main-serving>/apps/web/.env.local -- pnpm exec next dev -p 3130`(앞에 `DOTENV_REQ=<dotenv/config.js 경로>` 를 줘야 env 가 실린다)(사용자 허용 2026-12-22).
- 보호자 검사 계정은 `D:/workspace/Vocaflow-AI-Control/.env.lcp-story-dev-e2e.local` 에서 읽는다(값은 출력하지 않는다).
- 책 낭독은 Windows 헤드리스 WebKit 에서 재생되지 않는다 → `BROWSER=chromium`.
- 결과(스크린샷·log.json)는 `WALK_OUT`(기본 `walk-out`) 아래. 하위 폴더는 미리 만든다(`pwalk`, `review`).

## 스크립트

| 파일 | 하는 일 |
|---|---|
| `walk-explore.mjs` | 홈 → 오늘 코스(→ `BOOK=1` 이면 오늘의 책). `OUT`·`STEPS` · 아이 `CHILD`·`CHILD_NAME` · `START`(홈 대신 열 주소) · `NO_ASSESS`(평가 화면이면 멈춤) |
| `walk-home.mjs` | 홈의 버튼·글(오늘의 책·그림 산책·다시 만나기 자리) |
| `walk-picture.mjs` | 그림 산책: 쪽 넘김·핍 가리키기·낱말 클립·마치기 → 「본 책」(기기)·성장 화면 Seen |
| `walk-review.mjs` | 홈의 「… 다시 만나기」 한 번 |
| `walk-book.mjs` | 오늘의 책 읽기(Chromium, 서버 액션 응답까지 기다림) |
| `walk-report2.mjs` | 보호자 리포트의 읽은 양(이번 주 지금까지 · 지난주) |
| `walk-after-course.mjs` | 8차: 코스를 마친 뒤 완료 화면·홈 캡처(`PAGES=이름=주소,…` · `WAIT` 밀리초). Git Bash 에서는 `MSYS_NO_PATHCONV=1` |
| `walk-first-day.mjs` | 7차: 진행 0인 검사 아이(`CHILD_NAME`, 기본 검사2차-나7세)로 첫날 홈 → 캡처·글·그림 목록. 서버는 `PLAY_DEV_GUIDE_CHILD_IDS` 에 그 아이 id 를 넣어 띄운다 |
| `outbox-dup-check.mjs` | 6차: 보낼 함으로 같은 기록을 두 번(보내는 중 새로고침)·두 탭 동시에 보내 `play_book_reads` 가 한 행인지(서버 함수 직접, 검사 아이 가 · 출처 shelf 에 오늘 행 하나를 남긴다). 브라우저 없이 `node` |

## 날짜 당기기 (개발 DB, 사용자 승인 2026-12-22 — 검사용 아이 셋의 행에만)

- `shift-day.sql` — 한 번 적용 = 하루 당김. 배치 평가 기록·배치 결과·보호자 연결은 건드리지 않는다. 하루 한 번 완료 제약 때문에 코스 완료는 이른 것부터 하나씩.
- `shift-day.rollback.sql` — 한 번 되돌림. `'CUTOFF'` 를 그 당기기의 값(`shift-log.txt`)으로 바꿔 나중 당기기부터 하나씩. 열마다 CUTOFF 보다 이른 값만 되돌린다.
- 적용 전후로 다른 아이 행(개수·시각 합)과 배치 평가 기록 시각이 그대로인지 확인한다.
- 승인 없이 다시 적용하지 않는다(DB 쓰기는 대화에서 SQL 을 보이고 승인받은 뒤).
- `shift-day-ga.sql` / `shift-day-ga.rollback.sql` — 13차: 가 한 아이만(사용자 승인 2026-12-23 · 한 번). 나 판과 대상 id 만 다르다.
