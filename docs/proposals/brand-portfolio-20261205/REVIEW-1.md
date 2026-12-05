# 검수 메모 1 — 2026-12-05 18:45 KST (작업 중간 확인)

검수: Claude chat 세션 · 대상: worktree `Vocaflow-brand-portfolio-20261205` 의 0~4단계 산출물
(`level-scale.ts` · `brand-catalog.ts` · `series-defs/*` · `series-catalog.ts` · `series-lifecycle.ts`)

## 수용한 것

- 0단계 수준 눈금: DB 스냅샷 + 대조 스크립트(`level-scale-check.mjs`) 방식 — 그대로 간다.
- 1단계 브랜드 층(`BrandDef` · `brandId` · `short`) — 그대로 간다.
- 2단계 분모: 코퍼스 22 를 남기고 조사 분모를 따로 둔 것, 못 잰 칸 `null` — 그대로 간다.
- 3·4단계 구간별 파일 분리, 재고 재측정 주석, 생성형 3종 생성 가능 수 측정(`Dot Phonics` 808 · 504 · 약 528) — 그대로 간다.

## 고칠 것 (결과 절을 쓰기 전에 · 사용자 승인 없이 · team agent 로 동시에)

### A. 색 — 같은 구간의 브랜드끼리 색상이 붙어 있다 [필수]

`accents.ts` 의 `BRAND_HUE` 가 두 무리로 몰렸다.

- 분홍·빨강: Dot 343 · Sprout 346 · Compass 349 · Apex 326 · Pebble 20
- 초록: Nest 129 · Kite 120 · Zenith 117 · Keystone 93 · (기존 Vocaflow 153)

**미취학의 Dot(343)과 Sprout(346)은 3° 차이**다. 낱권 RGB 거리 검사는 통과해도, 한 매대에서 두 브랜드가 한 브랜드로 읽힌다 — 브랜드가 색상을 갖는다는 규칙(`series-ink.ts` 머리말)이 깨진다.

- 규칙을 회귀로 더한다: **같은 구간의 브랜드끼리 hue 차 ≥ 40°**, 다른 구간이라도 **이웃 구간(미취학↔초등 · 초등↔중등 …)끼리 ≥ 25°**. 기존 세 시리즈(153° · 258° · 34° 근방)와도 같은 자로 잰다.
- 노랑·주황이 종이색 대비(5.4:1)에 못 닿아 hue 가 몰린 것이라면, 채도·명도를 내려(갈색·올리브·황토) 그 색상대를 살린다. 그래도 16 브랜드를 못 가르면 **구간이 색상대를 나눠 갖고 브랜드가 그 안에서 갈리는 배치**로 바꾼다(예: 미취학 따뜻한 색 · 초등 초록~청록 · 중등 파랑 · 고등 남색~보라 · 수능 자주~적색 — 값은 자로 재서 정한다).
- 한 브랜드의 두 시리즈는 hue 차 ≤ 15° 로 묶는다(지금 Dot Phonics `#A6376C` 과 Dot Spelling `#B52D44` 는 한 브랜드로 읽히는지 다시 잰다).

### B. 권 번호(`step`)가 화면 열과 엇갈리는지 확인 [필수 · 5단계 담당]

`audienceRung` 은 `step` 을 **시리즈 안의 권 번호**(1부터)로 쓴다. 그런데 웹은 `SERIES_STEPS`(series-model.ts)로 **step = 사다리 열**을 가정한다 — `Compass Reading 1`(V4)이 「1단」 열에, `Apex Reading 1`(V7)도 「1단」 열에 앉으면 격자가 거짓말을 한다.

- 카탈로그·발주 격자의 열 축을 **V 수준**으로 바꾼다(열 머리 = `V3 · 초4~5 · 선행 초1~2`). 권 번호는 칸 안에 적는다.
- `textbook_volume_renders` 의 `(series, step)` 키, `resolveVolumeTarget`(V 로 찾는다), `build-volume.mjs --band`, `series-view.ts` 의 `publishedKeys`(`series|step`) 가 새 시리즈에서 같은 뜻으로 맞물리는지 한 번 따라가 확인하고, 어긋나는 곳은 고친다. 기존 19권의 키는 바뀌면 안 된다.

### C. `schoolBand` 에 새 대상 표기를 넣은 것 [확인]

새 권의 `schoolBand` 에 「초4~5 · 선행 초1~2」를 넣었다. 옛 라벨을 학습자에게 안 내려는 뜻은 맞다. 다만 `schoolBand` 를 **묶음 키·필터**로 쓰는 곳(예: `new/page.tsx` 의 `grades` — 독해 시리즈 것만 읽는다 · `order-view` · 학습자 서가 필터)이 있으면 새 문자열이 옛 값 목록에 없어 조용히 빠진다. 쓰는 곳을 전부 찾아 `audience` 로 읽게 하거나, 빠지는 곳이 없음을 회귀로 잠근다.

### D. 같은 수준을 쓰는 다른 구간 시리즈가 화면에서 갈리는지 [5단계 담당]

V6 에 `Acorn Voca 5`(초등 선행) · `Anchor Voca 3`(중등 선행) · `Prime Voca 1`(고등 기본)이 함께 선다. 카탈로그에서 세 권이 「V6 어휘」로 뭉쳐 보이지 않게, 칸마다 **이 브랜드에서 이 권이 누구 책인지**를 적는다 — 구간 기본 범위 안이면 「기본」, 밖이면 「선행」(예: 초등 브랜드의 V5·V6 권 = 선행). `BrandDef` 에 기본 범위(`coreLevels`)를 두면 계산된다(`portfolio.json` 의 `coreLevels` 참고).

## 끝나면

`WORKORDER.md` 의 `## 결과` 에 위 A~D 를 항목별로 「어떻게 했나」와 함께 적는다. A 는 최종 hue 표(구간 · 브랜드 · hue · 시리즈 accent · 같은 구간 최소 hue 차)를 싣는다.
