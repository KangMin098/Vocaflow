# P5 실서버 걷기 — 2026-12-06 (worktree feat/csat-bundle-samples, dev :3047)

스펙: `apps/web/tests/e2e/csat-p5-walk.spec.ts` (page.route 모의 없음 · 키보드만).
로그인: 5a31e2f62 걷기가 남긴 `apps/web/playwright-auth/.fresh-item-flow.json` 상태를 재사용(새 계정 만들지 않음 · `P5_STATE` 로 바꿀 수 있음).
실행: `CSAT_BUNDLE_SAMPLES=1 next dev -p 3047` → `PLAYWRIGHT_BASE_URL=http://localhost:3047 pnpm exec playwright test tests/e2e/csat-p5-walk.spec.ts --workers=1 --project=chromium`.
캡처: `docs/csat-learner/samples/p5/walk/<경로>/` (1440).

| 경로 | 결과 | 비고 |
|---|---|---|
| 묶음 purpose-02 · blank-05 · order-03 · grammar-02 · summary-02 — 첫 문항 판단 → 장면(끝 박자) → 한 줄 | **PASS 5/5** (7.0분) | 제출 전 응답(문서 · RSC · API)에 answer · evidence · lureSpots · lureHow · 강의 텍스트 0건 |
| `/csat/dissect` → `/csat/bundle` | **PASS** | redirect 가 스트리밍 뒤 클라이언트 이동으로 끝난다(waitForURL) |
| `/csat/dissect?item=2026-18` → `/csat/item/2026-18` 새 과정 · `?item=../x` → `/csat/bundle` | **PASS** | |
| `/csat/item/2026-18?phase=delayed&src=M2609-18` | **PASS** | `item-flow[data-recheck=true]` · 판단부터 · 제출 전 누설 0건 |
| `/csat/item/{M2109-18, M2309-29, M2509-23, 2014A-36}` 새 과정 | **FAIL 4/4** | 옛 해설 극장(판단 먼저 + 「묶음으로 배우기」 링크)으로 열림 — `item-flow` 없음 |
| `/csat/item/2025-18?phase=delayed&src=M2606-18` | 옛 재확인 화면 | 같은 원인 |

## 결함

1. **단독 새 과정 미등록 회차** — `apps/web/src/lib/csat/items/flow.ts` 의 `FILES` 가 2015 · 2017 · 2018 · 2026 · M1809 · M2609 여섯 회차만 싣는다. M2109 · M2309 · M2509(STATE 상 화법 통과) · 2014A · 2025 등 나머지 item-v1 파일은 `itemV1Of` 가 null 이라 `/csat/item` 이 새 과정으로 열리지 않는다. 화법 통과 회차를 언제 등록할지는 콘텐츠 공개 판단이라 이 걷기에서 고치지 않았다(리드 결정 필요). 등록 뒤 `ITEMS=… -g 단독` 으로 다시 걷는다.
2. 묶음 링크: 옛 화면에서는 M2509-23(topic-01) · 2014A-36(blank2-01) · M2309-29(grammar-03)에 「묶음으로 배우기」가 보인다. M2109 문항은 어느 묶음에도 없다(링크 없음이 맞다).

앱 코드는 고치지 않았다. dev 서버 로그 500 없음.
