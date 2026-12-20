# 리뉴얼 진행 보고 — 「형광펜과 글자 굵기」

정본: [SPEC.md](./SPEC.md) · 지시: [INSTRUCTION.md](./INSTRUCTION.md)
작업 공간: `D:/workspace/Vocaflow-renewal-20261220` · 가지 `feat/renewal-20261220`(main `8a816708e` 기준).
main 작업 공간에는 다른 세션의 미커밋 변경(AppHeader · hub · library 등 980건)이 있어 같은 파일을 겹쳐 쓰지 않으려고 기능 가지로 분리했다.

---

## P0 기초

### 바꾼 것

| 층 | 파일 | 내용 |
|---|---|---|
| 토큰 | `packages/design-tokens/src/tokens.css` | `--hl` · `--hl-mint/amber/pink/sky` · `--hl-*-soft` · `--hl-ink` · `--hl-*-rest`(남은 칸) · `--wght-new/risk/shaky/stable`(220/340/540/780) · `--memory-*-surface` · `--fs-56` `--fs-120` · `--r-card/card-sm/pill/cover` · `--sh-panel/hover` · 모션 `--dur-mark/settle/thicken/rise/pop/grow/lift` `--ease-mark` `--rise-step` |
| 스킨 | `packages/design-tokens/src/skins/learner-pc.css` | SPEC §3 값으로 **전면 교체**(밝은/어두운). `--p` `--ju` → `--t1`, 옛 `--tint-*` 는 `--hl-*-soft` 별칭, `--deep-*` 는 먹 하나. `tines.css` 의 `--tines-*` 를 더는 읽지 않는다. 폭 제한(≥1024) 밖으로 꺼내 학습자 표식 경로 전 폭에 적용. 보라 전용 덮개(메가메뉴 · 연습 보라 판 · 허브 혜택 · 책/기록/단어 화면별 면) 삭제 |
| 모션 | `motion.ts` `marks` · `globals.css` 끝 블록 | 일곱 개(`hl-mark` · `hl-settle` · `hl-thicken` · `hl-rise` · `hl-pop` · `hl-grow` · `hl-lift`). keyframes 는 `from` 만, 줄이기(OS · `data-reduced-motion`)에서는 전부 끈다 |
| 글꼴 | `@fontsource-variable/bricolage-grotesque@5.3.0`(정확 고정) · `layout.tsx` · `fonts.css` `.vf-font-en` · tailwind `font-en` | `--font-en`. 읽기 본문이 쓰는 `--font-serif` 는 바꾸지 않았다 |
| Tailwind | `tailwind.config.ts` | 색 `hl*` · `on-p` · 모서리 `card/card-sm/pill/cover` · 그림자 `panel/hover` · 글자 `text-fs-*`(임의 `text-[Npx]` 대체) |
| 유틸 | `lib/utils/cn.ts` | tailwind-merge 에 `text-fs-*` 를 글자 크기로 알림(안 알리면 뒤의 `text-t1` 이 크기를 지운다) |
| 부품 | `components/ui/MemoryWord.tsx`(신설) | `<MemoryWord word state size motion />` + `MemoryChip`(형광 면 + 이름) + `MemoryWeightLegend`. 스크린리더는 단어 뒤 상태 이름을 읽는다 |
| 부품 | `Button` | 알약. `primary` 먹 채움 · `outline`/`secondary` 외곽선 · `highlight` 형광. `lg` 56px = 화면의 주 행동 |
| 부품 | `Card` | 모서리 24 · 선만 · `interactive` = lift · `tint` 변형 |
| 부품 | `ToneTabs` | 원색 카드 탭 → 알약 탭(옅은 홈 + 고른 알약 흰 면 + 굵게). 탭 그림 삭제 |
| 부품 | `ProgressBar` | 진행 먹 · `grow` · `trackClassName` + **`SegmentBar`(칸형)** · **`StackBar`(분포 막대)** |
| 부품 | `Badge` | 상태 칩 변형 `highlight/mint/amber/pink/sky/neutral`, 크기 토큰 |
| 부품 | `tines-kit.ts` | 버튼 · 칩 · 카드 · 팝오버 · 분절을 새 토큰으로(이 파일을 쓰는 화면 전체가 같이 바뀐다) |
| 이름 | `lib/framework/memory-labels.ts` | stable 의 화면 이름 `안정` → **`단단함`**(SPEC §3 기억 굵기 표). 정본 한 곳만 바꾸고 테스트 2건 갱신 |
| 정본 | `DESIGN.md §0` | 시각 언어 · 색 · 모션(구 「지도 배색과 모션」) · 삽화 그림체 행을 SPEC 로 교체. 「두 디자인의 기본과 틀」의 Tines 열과 라우트 표 Tines 행은 「대체됨」 |

### 래칫(design-health) 전/후

| 지표 | 전(main 8a816708e) | P0 후 |
|---|---|---|
| hexLiterals | 7978 | **7974** |
| learner hexLiterals | 1281 | **1277** |
| arbitraryRadius | 33 | **32** |
| arbitrarySpacing | 30 | 30 |
| arbitraryFontSize | 108 | 108 |
| importantRules | 201 | 201 |
| canonReferences | 6 | **4** |

(main 의 `design-health.baseline.json` 자체가 이미 현재 값보다 낮아 `--check` 는 main 에서도 실패한다 — 측정일 12-14 이후 다른 작업이 늘린 몫. 이번 작업은 늘리지 않았다.)

### 검증

- `tsc --noEmit`: 이번 변경 파일 오류 0. 남은 오류 4건은 손대지 않은 파일의 기존 오류(`api/admin/csat/auto-reading` · `genre-shortfall.test` 누락 JSON · `scriptquiz/questions` 깊은 타입 · e2e `play-expansion`).
- vitest(토큰 · 부품 · 기억 이름 · 학습 톤 등 25파일): 이번 변경이 깬 것은 `popover-surface` 의 모서리 값 1건 → 새 토큰으로 갱신. 남은 실패는 손대지 않은 파일의 기존 실패(`token-exists` CSAT `--m-*` · `var-opacity` pairflip · `learner-routes` CSAT 라우트 · `memory-labels` WordRail/DiagnosisMapV2 직접 라벨 · `popover-surface` 리더 설정 · `book-detail-navigation` 5초 대기 시간 초과).
- `ai-slop-scan --changed`: 새 경고 없음(진행 중 표시 pulse 는 의도 주석).

### 시안과 다른 점

- 형광 위 글자 · 먹 지면 등 값은 시안 그대로. 어두운 화면의 `--hl-*-soft` 는 SPEC 에 값이 없어 밝은 값을 그대로 둔다(위 글자 먹 규칙과 맞음).
- `--font-serif` 는 바꾸지 않았다 — 읽기 본문(Lora)이 그 변수를 쓰므로(SPEC 「독서 화면 글꼴 유지」). 제목의 세리프는 틀(P2 · P3)에서 `font-display`/`font-en` 으로 옮긴다.

### 막힌 것

- 없음.

---

## P1 셸 — 상단 메뉴 「바로 보기」

### 바꾼 것

| 파일 | 내용 |
|---|---|
| `components/layout/sidebar-config.ts`(IA 정본) | 칸 이름 한국어 여섯(오늘 · 과정 · 서재 · **단어** · 연습 · 기록). `SlotKey` 에 `words` 신설, 연습 칸 `owns` 에서 `/wordvault` 제거. 항목 이름 한국어(내 단어 · 연습 고르기 · 아케이드 · 본문 퀴즈 · 받아쓰기 · 책 만화 · 옛 만화). 연습 도구 넷은 `owns` → `children`(카드 · 철자 쓰기 · 짝 맞추기 · 빠른 뜻 고르기), 내 단어에 「단어 전체」(`/wordvault/browse`). `WORD_STATE_ITEMS`(기억 네 상태 목록 — 이름은 `MEMORY_LABEL` 정본), `mobileSlots`(하단 다섯 칸), `SHELL_ACTIONS`(복습 · 첫 책 · 단계 점검 주소). 계획은 기록 칸 소유 |
| `components/layout/top-nav-data.ts` | 배치를 새 구조로: 칸 = 대표 화면 링크(`item`) + 패널(① 지금 면 · ② 바로 가기 · ③ 보조 목록). 오늘은 패널 없는 링크. 보호자·교사 · 설정 · 전체 보기는 `account`. 흐름 번호 표식 삭제 |
| `components/layout/menu-now.ts`(신설) | 패널 ① 「지금」 순수 함수 — 과정(오늘 할 일 n/m) · 서재(읽던 글 · 진행률 · 이어 읽기) · 단어(복습 수 · 기억 분포 막대 · 복습 시작) · 연습(흐릿함+흔들림 추천) · 기록(최근 7일 칸). 값이 없으면 첫 행동(「5분 단계 점검부터」「첫 책 고르기」「첫 단어 모으기」) — 0 · 빈 막대를 그리지 않는다 |
| `components/layout/AppHeader.tsx` | 시안 TopBar 로 재작성: 68px · 로고 `every`(300)`En`(800) · 지금 칸 `hl-mark` 형광 밑칠(화면이 바뀌면 다시 그어짐) · 칸 누르면 이동 · 패널은 올려놓기/포커스로 `hl-pop` · 패널이 칸 링크 바로 뒤라 Tab 한 번에 패널 안 · 막대 밖으로 포커스/마우스가 나가면 닫힘 · Esc 포커스 복귀 · 오른쪽 검색(Ctrl K) · 이어 읽기(진행 고리) · 복습 N(0 이면 숨김) · 계정(V단계) 메뉴. 1024 미만은 가운데 칸 · 계정을 숨기고 로고 · 검색 · 칩만 |
| `lib/learner/shell-now.ts`(신설) · `wayfinder-query.ts` · `prescription-actions.ts` | 「지금」 값 — **새 조회 0**. 셸이 이미 부르는 `fetchWayfinder` 가 든 처방 · 기억 분포 · 28일 활동을 접어 `now` 로 싣는다. 이어 읽기는 처방이 `listeningTextId` 를 고르던 **같은 행**(`texts` 최근 `last_opened`)에서 `title · progress_percent` 만 더 읽는다 |
| `components/marketing/site/SearchDialog.tsx` | 기존 검색 단추를 흡수 — `variant="bar"` 알약(「단어·책 검색」 + `Ctrl K` 글쇠). 학습자 창은 결과 순서 단어 → 도서 → 화면 · 자리표시 「단어 · 책 · 화면 이름으로 찾기」. 같은 API · 같은 단축키(`ShortcutsHelp` 의 `?` 와 충돌 없음 — 수식키 조합이 다르다) |
| `app/(main)/layout.tsx` | `LadderRibbon`(어휘 단계 12칸 띠) 셸에서 제거 · `AppHeader` 에 `now` 전달 |
| `MobileTabBar.tsx` · `MobileUtilityBar.tsx` · `globals.css` | 하단 탭 = `mobileSlots` 다섯 칸(연습 화면에선 단어 탭이 켜짐) · 흰 알약 막대 + 선택 칸 형광 면 + 굵게 · 경계 768 → **1024**(`--tabbar-h` 도 같이). 유틸리티 줄(보호자·교사 · 설정 · 전체 보기)도 1024 미만에서만 |
| `skins/learner-pc.css` | 어두운 화면의 형광 밑칠은 옅게(`--hl-mark-color` 38%) — 밝은 글자가 띠에 묻히지 않게 |
| 테스트 | `top-nav.test.tsx` 재작성(여섯 칸 한국어 · 칸 = 대표 주소 · 정본 항목 전부 · 중복 주소 0 · 단어는 단어 칸에만 · 패널 세 칸 · 계정 메뉴 · 칩 숨김 규칙 · 첫 행동 · 하단 다섯 칸 · 현재 위치 하나 · 형광 밑칠 하나) · `wayfinding.test.ts` 는 하단 탭 판정을 `mobileSlots` 로 |

### 래칫(design-health) P0 → P1

hexLiterals 7974 → 7974 · learner hex 1277 → 1277 · arbitraryRadius 32 → 32 · arbitrarySpacing 30 → 30 · arbitraryFontSize 108 → 108 · importantRules 201 → 201 · canonReferences 4 → 4. 늘어난 것 없음(새 파일은 토큰만 쓴다).

### 검증

- vitest `src/components/layout`(11파일) **136/136 통과**. `lib/framework` 의 실패 2건(`learner-routes` CSAT 라우트 · `memory-labels` WordRail/DiagnosisMapV2 직접 라벨)은 P0 때와 같은 기존 실패.
- `tsc --noEmit`: 이번 변경 파일 오류 0(남은 4건은 P0 보고의 기존 오류).
- eslint(변경 13파일) 오류 0 · `ai-slop-scan --changed` 발견 없음(로고 · 복습 수의 굵기 양 끝은 「굵기 = 기억」 표식이라 파일 머리에 의도 주석).

### 캡처

- **미실행(차단)** — 아래 「막힌 것」. 캡처 계정은 정했다: `VFC_STORY_DEV_LEARNER_B`(단어 219 · 도서 본문 3 · V8 — 단어 · 책이 이미 있어 데이터 추가 불필요).

### 시안과 다른 점

- 과정 ① 은 시안의 「이번 주 할 일 n/m」 대신 **오늘 할 일 n/m**(처방 블록) — 주간 할 일 집계는 셸이 읽는 값에 없고, 새 조회를 만들지 않는다는 데이터 규칙을 따랐다.
- ③ 은 SPEC 의 「최근에 연 것 3~4개(기존 이력)」 대신 시안처럼 칸별 보조 목록(다른 구간의 과정 · 내 책장 · 기억 상태 + 개수 · 방식 고르기). 셸이 쓸 수 있는 「최근 연 화면」 이력이 저장소에 없다 — 새로 만들면 새 저장소 · 계측이 된다. 기록 칸은 ③ 이 없다(② 단계 점검 · 계획 · 리포트).
- 시안 연습 ② 의 「연습 고르기」는 칸 자체가 그 주소라 패널에서 반복하지 않는다(같은 주소 두 번 금지).

### 막힌 것

- **캡처**: 작업 공간(`Vocaflow-renewal-20261220`)에 `.env.local` 이 없어 개발 서버를 띄울 수 없다. main 의 `.env.local` 을 복사 · 읽어 쓰는 것은 권한 규칙이 막았다(비밀값 보호). 사용자가 ① 이 작업 공간 `apps/web/.env.local` 을 놓아 주거나 ② 이 가지를 main 작업 공간(3000)에서 볼 수 있게 허락하면 P1 · P2 캡처를 같이 찍는다.

---

## 되돌림(2026-12-20 사용자 판정) — 스타일은 Tines 그대로, 모션만 남긴다

사용자 판정: 「다시 AI 화면으로 돌아갔다. 상단 메뉴도 이전 버전이 좋았다. 스타일은 tines.com 과 동일하게, 화면 모션은 진행.」
→ 「형광펜과 글자 굵기」 **시각 언어는 채택하지 않는다**. P0 · P1 의 스타일 · 메뉴 변경을 main 직전(`2e90a5224`) 상태로 되돌렸다.

| 구분 | 파일 | 처리 |
|---|---|---|
| 되돌림(28) | `skins/learner-pc.css` · `AppHeader` · `top-nav-data` · `sidebar-config` · `MobileTabBar` · `MobileUtilityBar` · `(main)/layout`(LadderRibbon 복귀) · `SessionFrame` · `SearchDialog` · `Button` · `Card` · `ToneTabs` · `ProgressBar` · `Badge` · `ios/PrimaryButton` · `tines-kit` · `memory-labels`(「안정」 복귀) · `prescription-actions` · `wayfinder-query` · `DESIGN.md` · 관련 테스트 7 · `menu-now.ts` · `shell-now.ts`(삭제) | 기준 커밋과 바이트 단위 동일 28/28 |
| `globals.css` | 하단 탭 경계 1024 → 768 복귀 | 모션 블록만 남김 |
| 유지(모션 층 · 화면을 바꾸지 않는 추가분) | `tokens.css` 모션 · 형광 토큰 · `motion.ts` `marks` · `globals.css` keyframes 일곱(`hl-mark/settle/thicken/rise/pop/grow/lift`) · `tailwind.config` 유틸리티 · `cn.ts` · `MemoryWord` · Bricolage 글꼴 | 쓰는 화면이 없으면 보이지 않는다 |

다음 할 일: 모션을 **Tines 스타일 화면 위에** 얹는다 — 색 · 모양은 그대로 두고 움직임(차례로 올라오기 · 패널 열림 · 막대 자라기 · 카드 들림)만. 형광 밑칠(`hl-mark`)은 Tines 시각 언어가 아니므로 쓰지 않는다.
