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
