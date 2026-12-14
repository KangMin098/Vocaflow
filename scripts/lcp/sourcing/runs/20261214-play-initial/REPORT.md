# Play 초기 물량 큐레이션 — 20261214-play-initial

범위: 게시 전까지(ready). 새로 published 로 올린 책 없음. 선정은 AI 선정(ai_review) — 사람 검수 아님.

## 절차
1. `export-pool.mjs` — 원천별 카탈로그 후보 → pool.json (StoryWeaver 는 영어 Level 1·2·Emergent, 어린이 창작 제외, 읽힌 수 상위 700).
2. 원천별 선정 에이전트 5개가 BRIEF.md 기준(재미 최우선 → 섬·서가·유형 균형)으로 picks.json 작성.
3. 원천 간 제목 중복 23권 제거(lets_read > african_storybook > gdl > book_dash > storyweaver), 은행에 이미 있는 8권 제거.
4. `select.mjs` — 20권 이하 묶음 폴더로 selection.json · slate.json → `request.mjs commit` 으로 library_books queued 적재(115권).
5. slate.json → `library_books.curation_metadata.play_slate` {band, shelf, info, types, fun, slate:'20261214-play-initial'}.
6. `scripts/lcp/reprocess-book.mjs <id> --commit` 로 한 권씩 처리 → ready.

## 선정 분포 (적재분)
| 원천 | 권 | A | B | C |
|---|---|---|---|---|
| African Storybook | 37 | 10 | 14 | 13 |
| GDL | 18 | 3 | 7 | 8 |
| Let's Read | 35 | 10 | 12 | 13 |
| Book Dash | 25 | 8 | 8 | 9 |
| 합계 | 115 | 31 | 41 | 43 |

StoryWeaver 34권(A11·B11·C12)은 선정만 하고 보류 — 본문 API 가 로그인 세션 없이 401. 사용자가 `.env.local` 에 `STORYWEAVER_SESSION_COOKIE` 를 넣은 뒤 `storyweaver-1`·`storyweaver-2` 묶음을 commit 한다. `gdl-2` 폴더는 폐기된 묶음(쓰지 않음).

## 살펴볼 것
- 「세계·사람」 서가는 재미 기준 후보가 거의 없어 비었다 — 다음 회차에서 따로 찾는다.
- Book Dash 《The 3 Doof-Doofs》 무서움 정도, 《Amo and the missing mielies》 지역어(mielies) 확인.
- 처리 결과(ready/실패)는 아래 「처리 결과」.

## 처리 결과 (2026-12-14)
- ready **103 / 115** (DB 실측). 서가: 이야기 62 · 과학·자연 24 · 생활 17. published 로 올린 책 0.
- 막힘 해소: `reprocess-book.mjs` 가 lets_read · african_storybook 를 지원하지 않던 것을 등록(70권 처리 가능해짐).
- queued 로 남은 12권(정당한 거부 · 사람 판단 필요):
  - GDL 책 안 NC·ND 표기 4 — naughty-noodle · the-scissors-ate-your-cake-mommy · where-is-bonta · who-bit-the-guava (권리 보호로 거부, 수작업 검수 대상)
  - 본문 글 없는 책 4 — GDL goldfish-genius · ASB 32491(Out in the garden) · 32509(Crossing the river) · Let's Read Snip
  - ASB 읽기 화면 비공개/승인 전 3 — 110601 · 320401 · 441801
  - Let's Read 영어 판본 아님 1 — Counting Animals
- Book Dash 《Amo》: 표지 10.5MB 로 실패했는데 ready 가 먼저 박혀 있었다 → ready 를 자산 보관 뒤로 옮기고, 한도 초과 그림은 sharp 로 WebP 축소 → 표지+12쪽으로 ready. 《There’s an alien in my house!》는 원천에 표지가 없어 12쪽만.

## 2회차 — 「세계·사람」 서가 (slate `20261214-play-initial-world`)
- 1회차에서 비었던 서가만 따로 선정(AI 선정): 25권 적재 → **ready 24** (A 6 · B 9 · C 9), 모두 표지 있음.
- 거부 1: GDL my-trip-to-the-market — 책 안 NC·ND 표기(권리 보호).
- 주의: Let's Read 《I Spy!》(700낱말)·GDL 《Rhyming Grandpa》(672낱말)는 C 낱말 상한 초과 — 재미 5라 포함.
- `select.mjs <원천들> world` 로 picks-world.json → `<원천>-world-1/` · slate-world.json.
