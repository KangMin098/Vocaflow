# P5 실서버 걷기 — 2026-12-05 (worktree feat/csat-bundle-samples, dev :3047)

결과: **부분 — 로그인 뒤 화면 걷기 BLOCKED.** 이 worktree·main-serving 의 `apps/web/.env.local` 에 `PLAYWRIGHT_RUNTIME_PASSWORD` 가 없고, 개발 검수 계정 파일(`.env.lcp-story-dev-e2e.local`)도 없다. `scripts/e2e-session.mts` 가 세션을 만들지 못해 `/csat/*` 전부가 로그인으로 돌아간다. 브라우저 도구도 이 세션에 없다.

| 경로 | 결과 | 문제 |
|---|---|---|
| `/csat/bundle`, `/csat/bundle/{purpose-02,blank-05,order-03,grammar-02,summary-02,gist-01}` | 307 → `/login?next=…` (500 없음) | 로그인 뒤 판단→장면→한 줄 미확인 |
| `/csat/item/{M2309-29,M2509-23,2014A-36,2025-18}` | 307 → 로그인 | M2109 문항은 등록 묶음에 없음 · 화면 미확인 |
| `/csat/dissect`, `/csat/dissect?item=2025-18` | 307 → 로그인(미들웨어가 먼저) | 리다이렉트 대상(묶음 목록/문항) 미확인 — 코드상 `bundlesEnabled()` 이면 `dissectRedirect` |
| `/csat/item/2025-18?phase=delayed&src=M2606-18` | 307 → 로그인(쿼리 보존) | 재확인 화면 미확인 |
| `GET /api/csat/bundle/purpose-02/{reveal,lecture}` · `POST …/task` | 401 `로그인이 필요해요` | 비로그인 정답 노출 없음. 로그인 상태의 제출 전 응답 검사는 미확인 |
| dev 서버 로그 | 오류 0 | — |

남은 것: 검수 계정 비밀번호(`PLAYWRIGHT_RUNTIME_PASSWORD`)가 `apps/web/.env.local` 에 들어오면 1~5 항을 다시 걷는다. 앱 코드 결함은 찾지 못했고 고친 것 없음.
