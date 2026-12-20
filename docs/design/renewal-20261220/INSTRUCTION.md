# Claude Code 작업 지시 — everyEn 화면 리뉴얼 (P0 → P2)

권장 모델: **Opus 5.5 · 추론 중간**(P0~P2 는 판단형). P3 대량 적용은 team agent 최대 인원.
승인: 개발 단계 자동 승인. DB 변경 없음. 사용자에게 묻지 말고 권고안으로 진행한다.

## 먼저 읽을 것
1. `docs/design/renewal-20261220/SPEC.md` — 이 작업의 정본. 값은 전부 여기 있다.
2. `docs/design/renewal-20261220/proto/*.dc.html` — 시안 원본(마크업 · 인라인 스타일 · 모션 keyframes 가 그대로 있다). `Main`=오늘, `TopBar`=상단 메뉴, `Library`=서재, `Words`=단어, `Session`=복습 카드, `Record`=기록.
3. `DESIGN.md §0`, `docs/design/root-cause-20261214.md` §2~3 (왜 이전 시도가 수렴하지 않았는지).

## 지킬 것
- **화면을 하나씩 다듬지 않는다.** 토큰 → 부품 → 셸 → 틀 순서로만 고친다. 화면별 덮어쓰기 CSS(`*-reference.css`)를 새로 만들지 않고, 틀에 얹은 화면의 것은 지운다.
- 색 · 크기 · 굵기는 토큰으로만. hex 리터럴 · 임의 px 를 새로 쓰지 않는다(design-health 래칫은 내려가야 한다).
- IA 정본은 `sidebar-config.ts`. 주소를 다른 파일에 새로 적지 않는다. 「단어」 칸 추가와 라벨 한국어화는 정본에서 한다.
- 메뉴 패널의 「지금」 값은 `/hub` 가 이미 읽는 데이터를 재사용한다. 값이 없으면 0 대신 첫 행동 문구.
- 기존 테스트는 지우지 않고 새 구조에 맞게 고친다(`top-nav.test.tsx` · `learning-tone.test.ts` · design-health). 무리한 회귀 반복은 하지 않는다.
- 학습 로직 · 데이터 · 주소는 바꾸지 않는다. 이번 일은 보이는 것과 메뉴 배치다.
- 범위 밖: `/admin/*` · `apps/play` · 책 본문 조판 · CSAT 작업면 구조.

## 할 일
### P0 기초
1. `packages/design-tokens/src/skins/learner-pc.css` 를 SPEC §3 값으로 교체(밝은/어두운). `--p` `--ju` 는 `--t1` 로. `tines.css` 의존 제거.
2. `@fontsource-variable/bricolage-grotesque` 추가(버전 고정) → `--font-en`. 패키지가 없으면 OFL woff2 를 `public/fonts` 에 두고 `@font-face`.
3. `motion.ts` + `tokens.css` 에 SPEC §3 모션 일곱 개와 `--wght-*` `--hl-*` `--fs-56` `--fs-120` 추가. 공통 keyframes 는 `globals.css` 한 곳.
4. 부품: `MemoryWord` 신설, `Button`(먹색 알약/외곽선/형광) · `Card` · `ToneTabs`(알약 탭) · `ProgressBar`(칸형 포함) · `Badge`(상태 칩) 를 새 토큰으로.
5. `DESIGN.md §0` 의 시각 언어 · 색 · 지도 배색과 모션 · 삽화 그림체 행을 SPEC 로 교체, 충돌 문단은 「대체됨」.

### P1 셸
6. `AppHeader` · `top-nav-data.ts` · `sidebar-config.ts`: SPEC §4 대로 — 여섯 칸 한국어, 칸 누르면 이동, 패널 세 칸(지금/바로 가기/최근), 오른쪽 검색 · 이어 읽기 · 복습 N · 계정.
7. `LadderRibbon` 을 셸에서 제거. `MobileTabBar` 를 같은 칸 이름으로.
8. Ctrl K 검색 창(단어 · 책 · 화면). 기존 검색 단추 동작을 흡수.

### P2 대표 다섯 화면
9. `/hub`(T1) · `/library/books`(T2) · `/wordvault`(T3) · flashcard 진행 화면(T4) · `/dashboard`(T5) 를 시안과 같은 구조로. 머리 삽화 제거.

## 확인 · 보고
- 테스트 계정으로 로그인한 **정상 상태**에서 1440×900 과 1180×820 캡처(Playwright). 단어 · 책이 있는 계정이어야 한다 — 없으면 테스트 계정에 넣는다.
- `docs/design/renewal-20261220/shots/<단계>/<화면>@1440.png`.
- 단계가 끝날 때마다 `docs/design/renewal-20261220/REPORT.md` 에: 바꾼 파일 요약 · 캡처 경로 · 래칫 수치 전/후 · 시안과 다른 점과 이유 · 막힌 것.
- P2 까지 끝나면 멈추지 말고 SPEC §7 의 P3 대상 화면 목록을 틀별로 나눠 REPORT 에 적고 P3 를 시작한다.
- 커밋은 단계별로. 가지 · 작업 공간은 `AGENTS.md` 와 `docs/WORKTREE.md` 규칙대로.

## 추가(2026-12-20) — 학습 모션
SPEC §8 「학습 모션」 L1~L11 을 해당 단계에서 구현한다. P2 범위는 L1 · L3 · L8 · L9 · L11(+ L10 가능한 곳).
각 모션은 REPORT 에 「없으면 학습자가 놓치는 것」 한 문장과 함께 적는다. 답이 없으면 넣지 않는다.
