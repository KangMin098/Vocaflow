# WORKORDER v2 — 미취학~수능 브랜드 15개 · 시리즈 28개 · 76권을 교재 공장에 세운다

> v2(2026-12-05 저녁): 수준 기준을 한국 학습자 실제 수준(`kr_reality_line` · `kr_advanced_line`)으로 바꾸고 미취학 구간을 더했다. v1 지시를 대체한다. **0단계가 새로 생겼다 — 먼저 읽는다.**

작성 2026-12-05 · 설계·검수: Claude chat 세션 · 구현: 이 저장소의 Claude Code 세션
정본: 같은 폴더 `README.md`(설계·근거) · `portfolio.json`(브랜드·시리즈·단·유형·재고)

## 목표 (끝났다고 말할 조건)

1. `/admin/csat/catalog` 과 `/admin/csat/new` 에 **새 시리즈 28줄**이 뜨고, 줄마다 **어느 브랜드·어느 학교급**인지 읽힌다.
2. 28 시리즈 전부 생애가 **「생산」**(찍을 수 있는 권이 있다)이다 — 「발의」·「기획」에 머문 줄이 있으면 왜인지 보고한다.
3. 권 조판·발행은 **이번 범위가 아니다.** 브랜드·시리즈 등록, 학년 계단, 표지 브랜딩(이름·짧은 이름·색)까지다.
4. 관련 회귀 통과 · 커밋(`git commit --only`).

## 운영 방식 — 사용자 승인 없이 · team agent 로

**사용자 승인 없이 끝까지 간다.**

- 개발 단계 · 자동 승인이다. 계획 승인, 「진행할까요?」, 선택지 제시, 중간 확인 요청을 하지 않는다. 결정이 필요하면 이 문서의 권고안으로, 권고가 없으면 스스로 정하고 `## 결과` 에 「정한 것 · 이유」로 적는다.
- 단계가 끝날 때마다 멈춰 다음 지시를 기다리지 않는다. 0단계부터 6단계 · `## 결과` 작성 · 커밋까지 한 번에 이어 간다.
- 파일 편집 · 테스트 · 타입체크 · 로컬 서버 기동 · 화면 확인 · 테스트 계정 생성 · `git add` / `git commit --only` · Supabase MCP 읽기는 묻지 않고 한다. 사용자에게 「직접 해 달라」고 넘기는 일(서버 띄우기 · 화면 눌러 보기 · 명령 실행)을 만들지 않는다 — 자동화 도구로 직접 한다.
- 막히면 멈추지 말고 다른 방법을 찾아 진행하고, 끝내 못 한 것만 `## 결과` 의 「남은 일」에 원인과 함께 적는다.
- 이 작업에 **DB 쓰기 · 마이그레이션 · `git push` · main 통합은 없다.** 그것이 필요해지는 일은 하지 않고 「남은 일」로 넘긴다(승인을 요청하며 서 있지 않는다).

**team agent 를 최대 인원으로 쓴다.**

- 리드(이 세션)는 0·1단계의 뼈대(수준 눈금 · `BrandDef` · `SeriesDef.brandId` · `audience` 타입)를 **먼저 혼자** 확정해 커밋한다 — 여러 팀원이 같은 타입을 동시에 고치면 충돌한다.
- 그다음 아래 묶음을 **동시에** 팀원에게 나눈다. 파일이 겹치지 않게 묶었다.
  - 팀원 A · 시장 분모(2단계) — `series-lifecycle.ts` 분모 · 관련 회귀
  - 팀원 B~F · 구간별 시리즈 발의 + 계단 설계(3·4단계) — 미취학 / 초등 / 중등 / 고등 / 수능 한 구간씩. 각자 `brand-catalog` 아래 **구간별 파일**(예: `series-defs/preschool.ts`)에만 쓰고, 리드가 `SERIES_CATALOG` 로 모은다. 재고 재측정(DB 읽기)도 각자 한다.
  - 팀원 G · 색(3단계) — 31 시리즈 accent 를 `series-ink` 자로 재서 한 표로 확정. B~F 는 그 표를 읽기만 한다.
  - 팀원 H · 어드민 화면(5단계) — `SeriesShelf` · `OrderWizard` · `MakeGuide` · `make-guide.ts`
  - 팀원 I · 학습자 화면 영향 점검(5단계 셋째 항목) + 웹 쪽 회귀
- 리드는 직접 구현하지 말고 **배정 · 통합 · 충돌 해소 · 6단계 확인**을 맡는다. 팀원이 먼저 끝나면 기다리게 두지 말고 남은 묶음을 바로 준다.
- 팀원에게도 위 「사용자 승인 없이」가 그대로 적용된다 — 배정문에 그 문단을 붙여 보낸다.
- 리드 세션의 context 가 35% 를 넘으면 `## 결과` 에 진행 상황을 적고 새 세션으로 넘겨 이어 간다.

권장 모델: 리드와 0·1·2단계(판단형)는 Fable 5.2, 구간별 발의·계단·색·화면(실행형)은 Opus 5.5.

DB 는 **읽기만** 한다.

## 절차 — 공장의 C 갈래(`lib/csat/make-guide.ts`)를 28번 도는 일이다

### 0단계 · 수준 눈금을 실제 수준으로 바꾼다 (v2 의 핵심)

지금 계단 라벨은 `SERIES_SPINE[].schoolBand`(= `vocaflow_levels.korean_school` 사본: V3 「중학 1-2학년」 · V5 「고1」…)이고, `docs/V_LEVEL_KR_BASELINES.md` 표 #7·#8 이 이미 **어긋남**으로 적어 둔 값이다. 새 브랜드는 그 라벨로 찍으면 안 된다.

- 권(rung)마다 **대상 표기 둘**을 갖게 한다: `audience.reality`(= `kr_reality_line`) · `audience.advanced`(= `kr_advanced_line`). 값은 상수로 베끼지 말고 `vocaflow_levels` 에서 온 정본 한 곳(생성 스냅샷 + 회귀로 DB 와 대조)을 읽는다. `portfolio.json` 의 `audience` 는 2026-12-05 값이다.
- 새 28 시리즈의 표지·판권면·화면은 **이 대상 표기**를 쓴다(예: 「V3 · 초4~5 · 선행 초1~2」). 옛 `schoolBand` 문자열을 학습자에게 내지 않는다.
- **기존 세 시리즈(이미 낸 19권)는 건드리지 않는다** — `schoolBand`·`brandFingerprint()` 가 바뀌면 전부 「개정」으로 넘어간다. 옛 라벨을 새 줄로 옮기는 일은 별도 결정이다(BASELINES 문서의 S1 범위 결정 유지). 다만 화면이 한 목록에 옛 라벨과 새 라벨을 섞어 보여 주면 혼란이니, 카탈로그에서는 수준을 **V 숫자 + 새 대상 표기**로 통일해 보여 주고 옛 라벨은 기존 권의 조판 기록에만 남긴다.
- **V8 단을 연다.** `SERIES_SPINE` 은 7단(V1~V7)이라 V8 권(고등·수능 9개 시리즈)이 설 자리가 없다. 정본 눈금을 「`vocaflow_levels` 의 V1~V8」로 넓히고, `series-catalog.test.ts` 의 「모든 단이 `series.ts` 정본과 같다」를 그 눈금 기준으로 고친다(검사를 지우지 않는다 — 눈금이 둘이 되지 않게 하는 뜻은 그대로다). `SERIES_SPINE` 자체(Vocaflow Reading 7단)는 그대로 둔다.
- `level-chart.ts` 의 `V_TO_MARKET_BUCKET`(지문 길이창)은 이번에 안 바꾼다. 다만 초등 대상 V5~V6 권이 「고1·고2 길이창」으로 조판되는 것이 맞는지 **보고만** 한다.

### 1단계 · 브랜드 층을 만든다 (지금 구조에 없다)

지금 `SeriesDef.brand` 는 사실상 **시리즈 이름**이다(`Vocaflow Reading`). 사용자가 원하는 것은 **브랜드 → 시리즈 → 권** 세 층이다.

- `packages/library-pipeline/src/textbook/` 에 브랜드 정본을 둔다(새 파일 `brand-catalog.ts` 권고).
  `BrandDef { id, name, nameKo, schoolLevel: '미취학'|'초등'|'중등'|'고등'|'수능'|'전 학령', promise, marketExamples, hue }`
- `SeriesDef` 에 `brandId` 를 더한다. **`brand` 필드의 뜻(표지·판권면에 찍히는 시리즈 이름)은 바꾸지 않는다** — 조판·지문(`brand_fingerprint`)·이미 낸 19권이 그 값에 묶여 있다. 기존 세 시리즈는 브랜드 `vocaflow`(전 학령 사다리)에 넣는다. 이미 낸 권이 「개정」으로 넘어가면 안 된다 — `brandFingerprint()` 가 안 바뀌는지 확인한다.
- 회귀: 모든 시리즈가 실재하는 `brandId` 를 갖는다 · 시리즈 이름이 브랜드 이름으로 시작한다. **학교급으로 단을 가두는 회귀는 만들지 않는다** — 구간에 상한이 없다(0단계).

### 2단계 · 시장 분모를 넓힌다 (안 하면 회귀가 뒤집힌다)

`series-catalog.test.ts` 의 「정의한 시리즈 ≤ 시장」·「marketSeries 합 ≤ 총수」가 31종에서 깨진다. **회귀를 지우지 말고 분모를 다시 잰다.**

- 코퍼스 실측 22(출판사 6곳)는 **그대로 둔다** — 그것은 「코퍼스에서 센 수」다.
- 그 옆에 **조사 분모**를 둔다: `README.md` 1절 표의 시중 시리즈를 학교급 × 칸으로 센 값. 출처는 이 문서와 날짜(2026-12-05). 코퍼스 분모와 조사 분모를 **이름을 갈라** 두고 화면도 어느 쪽인지 적는다.
- 새 칸(`phonics` · `grammar` · `writing` · `integrated` · `exam`)을 `MARKET_SERIES_BY_KIND` 계열에 더한다. `marketSeries` 합 검사는 **칸마다 한 번만** 세도록 고친다(같은 칸의 두 시리즈가 분모를 두 번 쓰면 안 된다는 원래 뜻을 지킨다).
- 조사로 못 센 칸은 지어내지 말고 `null`(못 잼)로 둔다.

### 3단계 · 시리즈 28개를 발의한다 (`defineSeries`)

`portfolio.json` 의 순서대로. 시리즈마다:

- `id` · `brand`(= `name`) · `kind` · `question`(= `q`) · `marketExamples`(브랜드의 `market`) · `intent: 'active'`
- `origin`: 계기는 **`competition`**(시중이 학교급 전용 브랜드로 차지한 자리), 근거는 「`docs/proposals/brand-portfolio-20261205/README.md` 1절 + 그 단의 재고 수」, 날짜 `2026-12-05`
- 표지 짧은 이름 `short` — 지금 구조에 자리가 없으면 만든다(MakeGuide 폼에는 이미 있다).
- **색**: 브랜드가 색상(hue)을 갖고 시리즈는 그 근방에서 갈린다. 31 시리즈가 서로, 그리고 기존 `#2E7D5A` · `#8B5CF6` · `#B5803A` 와 눈으로 갈려야 한다. `series-ink.test.ts` 의 거리·대비 자로 재서 정한다 — 눈대중 금지. 못 가르면 멈추지 말고 브랜드 hue 를 다시 배치한다.

### 4단계 · 학년 계단을 설계한다 (`designLadder`)

- **넣기 전에 재고를 다시 잰다**(`textbook_shelf_inventory()`). `portfolio.json` 의 수는 2026-12-05 실측이고, 다르면 지금 수가 맞다.
- 단마다 유형은 `portfolio.json` 의 `rungs` 그대로. 재고 0 인 유형이 생겼으면 그 유형을 빼고 보고한다. 한 권 몫(60) 미만인 단은 **넣지 않고** 보고한다.
- 생성형 3종(`rhyme`·`word_meaning`·`spell_blank`)은 DB 에 없다 — `elementary.ts` 의 생성 가능 수로 재고, 그 수를 주석에 적는다(`Sprout Phonics` V1 · `Sprout Words` V1–V2).
- 권 이름: `{시리즈 이름} {n}` — n 은 그 시리즈 안에서 낮은 수준부터 1, 2, 3…(`portfolio.json` 의 `rungs` 순서). 한 권뿐인 시리즈도 `1` 을 붙인다. 권 이름에 학년을 넣지 않는다(대상은 `audience` 가 말한다).
- `rationale` 은 README 1·3절의 이유를 단마다 적는다(20자 넘게 — 회귀가 잰다).
- `SeriesItemType` 에 없는 유형은 쓰지 않았다. 생성형만 쓰는 `Dot Phonics` 는 `elementary.ts` 생성 가능 수가 60 을 넘는지 재서 적는다.

### 5단계 · 화면이 브랜드를 말하게 한다

- `/admin/csat/catalog`(SeriesShelf) · `/admin/csat/new`(OrderWizard 「한 권 고르기」) — 31줄을 **구간(미취학·초등·중등·고등·수능·전 학령) → 브랜드 → 시리즈**로 묶어 보여 준다. 평평한 31줄은 못 읽는다.
- `MakeGuide` 의 C 갈래 폼에 「브랜드」 고르기(있는 브랜드 / 새 브랜드)를 더하고 `buildPrompt` 지시문도 브랜드를 받게 고친다. D 갈래 설명(「브랜드는 시리즈의 이름이에요」)은 이제 틀린 말이다 — 고친다.
- 학습자 화면의 시리즈 목록(`SeriesTabs` 등)이 `SERIES_CATALOG` 를 그대로 돈다면, **아직 한 권도 안 낸 28 시리즈가 학습자에게 「준비 중」으로 쏟아지지 않는지** 확인하고, 그러면 낸 권이 있는 시리즈만 보이게 한다.
- UI 는 `apps/web/CLAUDE.md` · `DESIGN.md` 를 읽고 한다.

### 6단계 · 확인 · 커밋

- `pnpm --filter @vocaflow/library-pipeline exec vitest run src/textbook` 와 `pnpm --filter web exec vitest run src/app/admin/csat src/lib/csat` · 타입체크.
- 로컬 서버(`localhost:3000`)에서 `/admin/csat/catalog` · `/admin/csat/new` · `/admin/csat/blueprint` 를 열어 28줄 · 끊긴 계단 0 · 생애 「생산」을 확인한다. 테스트 계정이 필요하면 새로 만든다.
- 커밋은 `git commit --only` 로 이 변경 파일만. `docs/CHANGELOG.md` 한 줄.

## 검수 메모 (결과를 쓰기 전에 반드시 읽고 반영한다)

- **검수 메모 1 (2026-12-05 18:45)** — 같은 폴더 `REVIEW-1.md`. 색(같은 구간 브랜드 hue 분리) · 권 번호와 화면 열 · `schoolBand` 사용처 · 기본/선행 표기. 사용자 승인 없이, team agent 로 바로 반영한다.
- **검수 메모 2 (2026-12-05 19:00)** — 같은 폴더 `REVIEW-2.md`. 색을 다시(15 브랜드가 세 색을 돌려 쓴다 — 기존 세 색과의 40° 규칙을 20° 로 푼다) · 마무리(결과 절 · 화면 캡처) · **다음 단계: 구간별 첫 권 표지 견본 5권**. 결과를 쓴 뒤 멈추지 말고 3번까지 이어 간다.

## 끝나면 이 파일 아래에 적는다 (`## 결과` 절을 덧붙인다)

- 더한 브랜드·시리즈 수, 시리즈별 생애 자리, 뺀 단·유형과 이유
- 다시 잰 재고가 `portfolio.json` 과 달랐던 곳
- 정한 색 표(브랜드 hue · 시리즈 accent)
- 넓힌 시장 분모와 못 잰 칸
- 회귀 결과 · 커밋 SHA · 남은 일

## 하지 않는 것

- 권 조판(`build-volume.mjs`) · 발행 승인 · DB 쓰기 · 마이그레이션
- `SERIES_SPINE` 의 기존 7단 · `ITEMS_PER_VOLUME` · 기존 세 시리즈의 이름·색·계단 변경
- 기존 19권의 라벨·지문 변경, `korean_school` 컬럼 변경, V0 전용 유형 신설(README 3절) — 별도 설계다.
- 시중 상표를 우리 이름·표지에 쓰는 것(`marketExamples` 는 근거 칸이고 표지에 안 찍힌다)
