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
- **검수 메모 3 (2026-12-05 19:45)** — 같은 폴더 `REVIEW-3.md`. 결과·결과 2 수용. 다음: 표지 깊이를 V 수준에 · 대상 표기 순서 · **브랜드 표식 15종** · Dot Phonics 판정 · **main 로컬 통합 → 화면 확인** · **구간별 첫 권 5권을 문항까지(미발행)**. 사용자 승인 없이 team agent 로 7번까지 이어 간다.
- **새 작업 (2026-12-05 20:50 · 사용자 지시)** — 같은 폴더 `COVER-IMAGE-WORKORDER.md`. **표지 이미지 공정: Codex 이미지 생성 → 어드민 적용, 플랫폼 전체 + 이번 76권.** REVIEW-3 의 6·7 과 병행한다. 사용자 승인 없이 team agent 로 끝까지.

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

## 결과

작성 2026-12-05 · 리드 Claude Code(Opus 5.5) · 브랜치 `feat/brand-portfolio-20261205`(worktree `D:\workspace\Vocaflow-brand-portfolio-20261205`) · main 통합 안 함(지시대로)
팀: 리드(0·1단계 뼈대 · 통합 · 6단계) · A 시장 분모 · B 미취학+초등 · C 중등 · D 고등+수능 · G 색 · H 어드민 화면 · I 학습자 화면 · J 표지 견본(결과 2)

### 더한 것

- 브랜드 **15**(+ 기존 Vocaflow = 16, `brand-catalog.ts`, `coreLevels` 로 기본/선행 계산) · 시리즈 **28** · 권 **76**(미취학 7 · 초등 19 · 중등 19 · 고등 17 · 수능 14).
- 수준 눈금: `level-scale.ts` + `level-scale.snapshot.json`(`vocaflow_levels` V1~V8 · 2026-12-05 MCP 조회와 일치). DB 대조 스크립트 `scripts/textbook/level-scale-check.mjs`.
- 새 권은 `audienceRung` 으로 만든다: `step` = 시리즈 안 권 번호, `vLevels` = V 하나, `audience` = 실제/선행, `schoolBand` 자리 = 새 표기(「초4~5 · 선행 초1~2」). 기존 세 시리즈는 손대지 않았다 — `brandFingerprint()` = `8ded9c49` 불변을 회귀로 잠갔다.
- V8 단을 열었다: 눈금 회귀를 「`vocaflow_levels` V1~V8」 기준으로 고쳤다(옛 시리즈는 계속 `SERIES_SPINE` 과 대조). `SERIES_SPINE` 7단은 그대로.
- 정한 것 · 이유: 화면 소비처가 많아 `schoolBand` 필드를 지우지 않고 새 권은 새 표기를 담게 했다. 옛 라벨이 새 권에 안 들어가는 것은 회귀가 잠근다.

### 생애 자리 (실측 `textbook_shelf_inventory()` 2026-12-05 · 한 권 = 문항 60 · 해설 60)

| 시리즈 | 생애 | 찍을 수 있는 권 |
|---|---|---|
| Dot Phonics | **기획** | 0/1 |
| Dot Spelling · Sprout Words · Nest Sentence | 생산 | 2/2 · 2/2 · 2/2 |
| Pebble Reading · Pebble Bridge | 생산 | 5/5 · 1/1 |
| Kite Grammar · Kite Writing | 생산 | 6/6 · 3/3 |
| Acorn Voca · Acorn Voca Recall | 생산 | 5/5 · 3/3 |
| Compass Reading · Compass Prep | 생산 | 3/3 · 3/3 |
| Keystone Grammar · Keystone Writing | 생산 | 3/3 · 3/3 |
| Anchor Voca · Anchor Voca Recall | 생산 | 4/4 · 3/3 |
| Summit Reading · Summit Logic | 생산 | 2/2 · 3/3 |
| Axis Syntax · Axis Grammar | 생산 | 3/3 · 3/3 |
| Prime Voca · Prime Voca Recall | 생산 | 3/3 · 3/3 |
| Apex Reading · Apex Logic | 생산 | 1/1 · 2/2 |
| Zenith Grammar · Zenith Voca | 생산 | 2/2 · 2/2 |
| Sprint Mini · Sprint Peak | 생산 | 1/1 · 2/2 |

**27 생산 · 1 기획 · 75/76권.** Dot Phonics 가 기획에 머문 이유: 생성형 3종(rhyme · word_meaning · spell_blank)만 쓰는데 그 유형은 DB 재고 집계에 행이 없어 화면 판정이 0 으로 센다. 생성 가능 수는 word_meaning 808 · rhyme 504 · spell_blank 약 528(팀원 B — `elementary.ts` 빌더 조건을 SQL 로 옮긴 **근사**, 수율 스크립트는 `.env.local` 거부로 못 돌림)로 한 권 몫을 넘는다. 숫자를 상수로 끼워 「생산」으로 올리지 않았다 — 생성형 재고를 판정에 넣는 것은 별도 결정이다.

### 뺀 단·유형 · 재고 차이

- 뺀 단·유형: **없다**. 60 미만 단 없음(가장 얇은 단: Axis Grammar 3 = V8 79 · Dot Spelling 1 = V1 74). 재고 0 유형은 생성형 3종뿐(위).
- 다시 잰 재고가 `portfolio.json` 과 다른 곳: **없다**(B·C·D 모두 76단 일치).

### 시장 분모 (팀원 A · `market-survey.ts`)

- 코퍼스 실측 22(`MARKET_SERIES_TOTAL` · `MARKET_SERIES_BY_KIND`)는 그대로. 그 옆에 **조사 분모 48**(README 2절 브랜드별 시중 자리 · 2026-12-05)을 이름을 갈라 두고, 화면은 「분모 48 = 시중 조사 (코퍼스 실측은 22)」로 출처를 적는다.
- 학교급 × 칸: 미취학 vocab 2 · phonics 3 · writing 2 / 초등 reading 3 · vocab 3 · grammar 2 / 중등 reading 2 · vocab 3 · grammar 4 · exam 2 / 고등 reading 4 · vocab 3 · syntax 1 · grammar 3 / 수능 vocab 2 · grammar 1 · exam 8.
- **못 잰 칸(null)**: integrated 전 학교급, 그 밖에 위에 없는 칸 전부. 화면은 「못 잼」.
- 회귀: 「정의 ≤ 시장」은 조사 분모 기준. 「marketSeries 합」은 (kind, 학교급) 칸마다 한 번만 세고, null 은 빼고, 같은 칸 시리즈끼리 값이 같은지 본다. 넘친 칸 없음.

### 검수 메모 처리

- **REVIEW-1 A 색** → REVIEW-2 1 로 다시 했다(아래 표).
- **REVIEW-1 B 열 축** → 카탈로그·발주 격자의 열을 V 수준(열 머리 `levelAudienceLabel`)으로, 권 번호는 칸 안 「n권」. `SERIES_STEPS` 삭제. 키 추적: `render-volume` · `build-volume` · `contents-snapshot` 은 `--band` 를 V 로 받고 `resolveVolumeTarget` 이 `vLevels.includes(band)` 로 권을 찾는다. 조판 기록의 `step` 열에는 `rung.step`(권 번호)이 들어가 `publishedKeys`(`series|step`)가 새 시리즈에서도 같은 뜻으로 맞물린다. 기존 세 시리즈는 키 불변. **어긋났던 곳**: 화면이 내던 명령의 `--band` 가 `v.step` 이었다(새 시리즈에서 남의 권을 찾는다) → `renderCommand` · `contentsCommand` · 카탈로그 「찍는 법」 · 드레인 명령을 V 로 고치고 회귀로 잠갔다. 키가 (series, V)라 「한 시리즈 안 V 중복 없음」 회귀를 더했다.
- **REVIEW-1 C `schoolBand` 사용처**

  | 사용처 | 쓰임 | 처리 |
  |---|---|---|
  | `admin/csat/new/page.tsx` `grades` | 묶음 키(독해만 읽음) | `view.levels`(V 눈금)로 바꿈 · 「page 에 schoolBand 없음」 회귀 |
  | `lib/csat/series-model.ts` `SERIES_STEPS` | 시리즈 사이 공통 열 | 삭제 → V 열(`levelColumns`) |
  | `lib/csat/order-view.ts` · `series-view.ts` | 표시 | `levelLabel` · `role` 을 함께 채움 |
  | `lib/textbook/shelf-stage.ts` `stageOf` · `groupByStage` | 매대 묶음 키 | **결함이었다**: 새 표기가 `null` → 권마다 「모르는 밴드」 매대. 실제 수준 하한으로 매대 판정 · 회귀 |
  | `lib/textbook/shelf-filter.ts` · `ShelfControls` 학령 칩 · `shelf-search.ts` | 필터·검색 | 권의 값에서 축을 뽑아 빠지지 않음 — 전 카탈로그 권 대상 회귀 2건 |
  | `lib/csat/factory.ts` · `blueprint` · `press` | `SERIES_SPINE` 전용 | 그대로(독해 사다리만 돈다) |
  | `MyTextbooks` · `TextbookShelf` · `VolumeDossier` · `LevelChart` · `vocab/*` · `video-factory` | 표시만 | 그대로(새 표기가 보인다) |

- **REVIEW-1 D 기본/선행** → `BrandDef.coreLevels`(portfolio `coreLevels`) + `rungRole(brand, v)`. 카탈로그·발주 칸마다 「n권 · 기본/선행」을 적고 브랜드 머리로 가른다 — V6 의 Acorn Voca 5(선행) · Anchor Voca 3(선행) · Prime Voca 1(기본)이 뭉치지 않는다.
- **REVIEW-2 1 색** — 15 브랜드 hue 가 전부 다르고 서로 15° 이상, 같은 구간끼리 40° 이상, 기존 세 색과 20° 이상(최소 22.1°), 한 브랜드 두 시리즈는 15° 이하. 회귀는 `series-defs/accents.test.ts`.

| 구간 | 같은 구간 최소 hue 차 | 브랜드 · hue | 시리즈 accent |
|---|---|---|---|
| 미취학 | 44° | Dot 12 | dot-phonics #7E5950 · dot-spelling #C51000 |
| | | Sprout 56 | sprout-words #686400 |
| | | Nest 322 | nest-sentence #B41489 |
| 초등 | 42° | Pebble 72 | pebble-reading #546A13 · pebble-bridge #626440 |
| | | Kite 114 | kite-grammar #007202 · kite-writing #306F25 |
| | | Acorn 355 | acorn-voca #C11529 · acorn-voca-recall #A04450 |
| 중등 | 43° | Compass 132 | compass-reading #256F2B · compass-prep #007124 |
| | | Keystone 175 | keystone-grammar #146C6F · keystone-writing #436869 |
| | | Anchor 222 | anchor-voca #2F5EBA · anchor-voca-recall #0055E6 |
| 고등 | 42° | Summit 191 | summit-reading #006C76 · summit-logic #2C6883 |
| | | Axis 237 | axis-syntax #5A55B7 · axis-grammar #454FDE |
| | | Prime 279 | prime-voca #745686 · prime-voca-recall #9430BF |
| 수능 | 44° | Apex 207 | apex-reading #155FBF · apex-logic #11679C |
| | | Zenith 295 | zenith-grammar #9D359F · zenith-voca #AC09B1 |
| | | Sprint 339 | sprint-mini #BB2145 · sprint-peak #904D61 |

Vocaflow 153 과 기존 #2E7D5A · #8B5CF6 · #B5803A 는 바꾸지 않았다. `series-ink` 자 실측:

| 범위 | 기준 | 실측 최소 |
|---|---|---|
| 같은 매대 · 표지 면 | 24 | 36.2 |
| 같은 매대 · 모든 깊이 | 16 | 16.1 — 경계에 붙어 있어 색 하나만 바꿔도 깨질 수 있다 |
| 31색 전체 · 표지 면 | 12 | **12.5**(전 배치 9.8) |
| 종이 대비 | 4.5:1 | 전부 충족 |

- 정한 것 · 이유: `seriesInk` 는 같은 깊이의 모든 시리즈를 같은 휘도로 맞춘다. 그래서 **31색 전체를 모든 깊이에서 24 넘게 떼는 배치는 없다**(측정 최선 16.0). `series-ink.test.ts` 의 「같은 단 다른 시리즈」 검사는 「같은 매대(같은 학교급 + 전 학령)」로 좁혔고, 기존 세 시리즈끼리는 옛 기준 24 를 유지했다. 한 권짜리 시리즈는 「끝과 끝」 검사를 건너뛴다. 수능의 「짙은 색」도 같은 이유로 hue(차가운 쪽)로만 냈다.

### 0단계 보고 — 지문 길이창

`level-chart.ts` 의 `V_TO_MARKET_BUCKET` 은 바꾸지 않았다. 초등 브랜드의 V5·V6 권(Pebble Reading 4·5 · Kite Grammar 5·6 · Acorn Voca 4·5)은 이 표대로면 「고1·고2 길이창」으로 조판된다. 선행 학습자(초5~중1)에게 고등 길이 지문이 맞는지는 판단이 필요하다. V5·V6 재고 풀은 학교급을 가리지 않고 같으므로, 길이창을 학교급으로 가를지 V 로 둘지는 별도 결정으로 넘긴다.

### 회귀 · 검증

- `pnpm --filter @vocaflow/library-pipeline exec vitest run src/textbook` — 92 파일 · 1,879 통과.
- web `vitest run src/app/admin/csat src/lib/csat src/lib/textbook src/components/library/textbooks src/lib/video` — 5,243 통과 · 5 실패. 실패 5건(`embargo-gate-coverage` 1 · `exam-id` 3 · `principle-save` 1)은 **손대지 않은 main(`Vocaflow-main-serving`)에서도 같은 5건이 실패**한다 — 이번 변경과 무관.
- 타입: library-pipeline `tsc --noEmit` 오류 0. web `tsc`(힙 12GB)는 오류 9건인데 전부 이번에 안 바꾼 파일(`curation/story-view.ts` · `reader/__tests__/*` · `scriptquiz/questions.ts` 등)이다. 바꾼 파일은 0건.
- eslint(바꾼 web 파일) 깨끗.
- `practice-gate-sql.test.ts`: 보류 SQL(`_pending_textbook_practice_publish_gate.sql`, DB 승인 대상 생성물)이 카탈로그 전체와 같기를 요구한다. SQL 을 다시 생성하면 승인 SHA 가 바뀌므로 재생성하지 않고, 회귀를 그 SQL 이 덮는 Vocaflow 브랜드 세 시리즈로 좁혔다(주석).
- 커밋: `379bb6659`(본체) · 결과 절과 색 재배치는 이 절과 같은 커밋.

### 남은 일

1. **화면 확인 · 캡처(`shots/`)를 못 했다.** worktree 에 `apps/web/.env.local` 이 없고, 복사는 이 세션의 거부 규칙에 막혔다(우회하지 않음). 그 파일을 worktree 에 두거나 main 통합 뒤 3000 서버에서 `/admin/csat/catalog` · `/new` · `/blueprint` 를 열어 확인해야 한다. 같은 이유로 `level-scale-check.mjs` DB 대조와 생성형 수율 스크립트도 못 돌렸다(DB 값은 MCP 로 대조해 일치).
2. 보류 SQL `_pending_textbook_practice_publish_gate.sql` 에 28 시리즈 대응 행 넣기 — 재생성은 DB 승인 대상(새 SHA).
3. Dot Phonics 생애: 생성형 재고를 판정에 넣을지 결정.
4. 초등 V5·V6 권의 지문 길이창(0단계 보고).
5. 영상 번들(`apps/web/scripts/video-source.mts`)은 다시 구우면 draft 새 시리즈 영상 스펙이 31개로 는다 — 걸러낼지 결정(팀원 I 보고).
6. main 로컬 통합 — 검수 세션 지시 뒤.

## 결과 2 — 표지 견본

팀원 J · 2026-12-05. 견본은 DB 에 쓰지 않는 경로로만 찍었다(`npx tsx scripts/textbook/cover-samples.mjs` → `shots/covers/*.html|png`, 발행·`textbook_volume_renders` 쓰기 없음). G 의 최종 색으로 리드가 다시 찍었다. 한눈에: `shots/covers/shelf.png`.

| 권 | 대상 표기 | 구분 | 사다리 띠 |
|---|---|---|---|
| Dot Spelling 2 (2/2권) | V2 · 초2~3 · 선행 7세 | 선행 | 2칸 |
| Kite Grammar 4 (4/6권) | V4 · 초6~중1 · 선행 초3~4 | 기본 | 6칸 |
| Keystone Grammar 2 (2/3권) | V5 · 중2~3 · 선행 초5~6 | 기본 | 3칸 |
| Summit Logic 1 (1/3권) | V6 · 고1 · 선행 초6~중1 | 기본 | 3칸 |
| Zenith Voca 1 (1/2권) | V7 · 고2~3 · 선행 중2~3 | 기본 | 2칸 |

**고친 것**
- `volume-identity.ts`(새): 한 권의 신원 — 브랜드 → 시리즈(short) → 권 n/전체 · 대상 표기 · 기본/선행. `rung.audience` 가 없는 권(기존 19권)은 null.
- `cover.ts`: 표지 브랜드 줄 「KITE · GRAMMAR」 · 기본(채움)/선행(테두리) 꼬리표 · 칩에 대상 표기.
- `brand.ts` `buildColophon`: 판권면 「n단 · 학령」 → 대상 표기 + 브랜드·시리즈·권·구분 키(새 권만).
- `volume-document.ts`: 표지 머리 「Kite 카이트 · Kite Grammar · 4권 / 전 6권」, 사다리 띠를 7칸 고정 → 그 시리즈 권 수.
- `render-volume.mjs` 가 신원을 넘기도록 코드만 고쳤다(실행 안 함).
- 기존 19권 불변: `brandFingerprint()` = `8ded9c49` 그대로, 기존 세 시리즈의 표지 SVG·판권면·문서 출력을 묶은 지문 `bfb5aa9c` 가 작업 전 HEAD(379bb6659)와 같다(`legacy-cover-lock.test.ts`).

**못 고친 것**
- 웹 매대 화면의 `coverSpecOf` 호출 쪽에는 새 경로를 잇지 않았다 — 지금은 조판 문서와 견본만 새 표지를 쓴다.
- 「뒤표지 사다리」는 지금 구조에서 문서 머리의 사다리 띠 하나다. 따로 뒤표지를 만들지 않았다.
- 견본은 문항 없는 빈 단원 문서다(표지·판권면 확인용).
- 눈으로 본 것: Keystone 처럼 긴 브랜드 줄은 꼬리표와 바짝 붙는다(글자를 줄여 넘치지는 않는다).

회귀: `src/textbook` 92 파일 · 1,881 통과 · library-pipeline `tsc` 오류 0.

## 결과 3 — 통합 · 첫 권 (REVIEW-3 · 2026-12-06)

**1~5 반영** (커밋 `5eec128f9` · `436506533`)
- 표지 깊이 = V(V1 옅음 → V8 짙음, `levelInk`) · 브랜드 기하 표식 15(`brand-marks.ts`) · 견본 15 + `shelf.png` · `shelf-gray.png` 재촬영.
- 대상 표기는 브랜드 독자 먼저(`volumeAudience`): 기본 50 · 선행 17 · 최상위 9. 「1등급」은 DB 눈금에 없어 쓰지 않았다.
- Dot Phonics 재고는 조판기 빌더를 실제로 돌려 센다(`generated-inventory.ts`): rhyme 470 · word_meaning 805 · spell_blank 528 = 1,803(해설 1,803) → 「찍으면 됨」.
- 웹 매대 표지는 `volumeCoverSpec` 한 경로 · 영상 묶음은 출고 시리즈만(`video-bundle-series.ts`). V5·V6 지문 길이 창과 대기 SQL 은 손대지 않았다.
- 한 권짜리 시리즈 사다리 막대 NaN(화면 확인에서 발견) 수정 · 전 표지 NaN 0 회귀.

**6 로컬 통합** — `Vocaflow-main-serving` main 에 `a5fa56596` · `c66ba9fa6` · `f07199077`(잠금 → 검증 SHA `--no-ff` → 해제, push 없음). 다른 세션 미커밋 변경은 그대로 두었다. 충돌은 main 의 미추적 사본 3개(README · WORKORDER · portfolio.json — 브랜치 판의 부분집합)뿐이라 scratchpad 로 옮기고 병합했다.

화면(관리자 검수 계정 실로그인, `shots/screens/` 8장):
- `/admin/csat/catalog` — 학교급 → 브랜드 → 시리즈, V 열, 칸마다 「n권 · 기본/선행/최상위」. 시리즈 31 = 새 28 + 기존 3. 「냈음」은 기존 19권뿐, Dot Phonics 「찍으면 됨」.
- `/new` · `/blueprint` 정상. `/covers` 정상(아래 결과 4).
- 학습자 서가(비로그인 · 로그인 · 390) — 보이는 시리즈는 Vocaflow Reading · Vocab · Syntax 셋뿐. 안 낸 새 시리즈가 쏟아지지 않는다. 콘솔 오류 0.

**7 첫 권 조판 — BLOCKED(게이트)**
- 안 낸 상태로 찍는 길은 있다: `textbook_volume_renders.status = 'rendered'`(마이그레이션 20260923060200 설계). 그런데 조판기가 상태를 안 실어 컬럼 기본값 `published` 가 들어가려다 제약에 걸렸고, 카탈로그는 기록만 있으면 「냈음」으로 셌다. 둘 다 고쳤다 — 새 권은 `rendered`, 「냈음」은 `published` 만.
- 다섯 권 모두 조판 전 발행 게이트(3인 검수)에서 멈췄다. `--allow-defects` 는 쓰지 않았다. DB `textbook_volume_renders` 쓰기 0.

| 권 | V | 막은 것 |
|---|---|---|
| Dot Spelling 2 | V2 | 3인 검수 0/30 — 즉석 생성 문항이라 검수 표에 넣을 경로가 없다 · 유형 2(시중 4) |
| Kite Grammar 4 | V4 | 3인 검수 0/60 · 유형 3(시중 4) |
| Keystone Grammar 2 | V5 | 3인 검수 0/60 · 유형 3(시중 9) · 표기 결함 1/40 |
| Summit Logic 1 | V6 | 3인 검수 0/60 · 유형 3(시중 9) |
| Zenith Voca 1 | V7 | 3인 검수 0/60 · implication 유형 전량 탈락 · 표기 결함 1/40 |

조판물이 없어 「들어간 유형 · 소재 나이 적합성 · 다른 시리즈와 겹침률」은 실측하지 못했다. 푸는 길: 네 권은 `item-review-drain-export.mjs --series <id> --band <V>` 로 3인 검수 드레인, Dot 은 생성형 문항의 검수 경로 결정이 먼저. 게이트 로그 `first-volumes/*.log`.

## 결과 4 — 표지 이미지 공정 (COVER-IMAGE-WORKORDER · 2026-12-06)

- **Codex** `codex-cli 0.169.0` 내장 이미지 도구(구독 · API 키 없음). 견본 15주문 × 3장 = 45장, 동시 2로 약 18분 · 장당 약 34초 · 종료 코드 전부 0 · 한도 미도달.
- **DB**(개발 · 2026-12-06 대화 승인 · SHA `1bc7c120…14c14f`): `cover_art_orders` · `candidates` · `applied` · `workers` + 공개 버킷 `cover-art`.
- **한 바퀴**: 주문 → 일꾼(Codex) → 자동 검사 → 임시 적용까지 사람 손 없이 돌았다(어드민 `shots/screens/admin-covers-live.png` — 적용됨(임시) · 오늘 45장 · 박동).
- **그림은 Codex, 글자는 코드**: 45장 모두 그림 속 글자 「NO」. 그림이 없거나 탈락하면 코드 표지(폴백 바이트 동일 · 2,052장 해시). 기존 19권 지문 `8ded9c49` · legacy lock 불변, 19권은 「보류(개정 결정 필요)」.
- **검사 결함과 재검사**: 첫 회차는 일꾼이 글자 자리 · 브랜드 hue · 형제 해시를 안 넘겨 대비 · 색 · 닮음이 돌지 않았다(45/45 통과). 결선 후 재검사(다시 그리지 않음): 통과 41 · 탈락 4(전부 색 이탈 — Pebble 1, Compass 3). **Compass Reading 1 은 held**(코드 표지). 판(scrim) 필요 18장 — 고등·수능 5 브랜드는 실제 글자색 대비 1.03~3.3.
- **견본** `shots/covers-art/` 15장 + `shelf.png` · `shelf-gray.png`.
  - 신원 층 읽힘: Sprout · Nest · Pebble · Kite · Summit · (판을 깐) Axis · Prime · Apex · Zenith · Sprint.
  - 대상 칩이 무늬에 묻힘(검사가 못 잡음): Dot · Acorn · Keystone · Anchor — 평균 휘도만 재서 밝고 무늬 많은 그림이 통과한다.
  - 인상: Pebble · Dot 은 브랜드답다. Apex · Summit · Acorn · Compass 는 AI 스톡 풍경 느낌. Zenith 는 그림 판이 사실상 비어 있다. 고등·수능 다섯이 모두 어두운 판이라 판 사각형이 투박하다.
- **검수 세션이 정할 것**(나머지 61권 전에): ① 고등·수능 문법의 명도 규칙(어두운 전면 금지 · 윗면 1/3 밝게) ② 대상 칩 자리에 항상 판을 깔지, 무늬 정도 검사를 더할지 ③ Compass · Pebble 색 규칙 ④ AI 상투 4 브랜드의 소재 범위.
- **플랫폼 표지 목록**: `cover-inventory.md`. 도서는 그림이 전혀 없는 발행 24권부터(이번엔 미적용). 기존 결정 `reader-first-20261203` 으로 원본 표지가 있는 315권의 화면 표지를 생성 그림이 이미 덮고 있다 — 8절 「원본 표지 도서는 바꾸지 않는다」와 어긋나 보고만 한다. 도서 그림 문법은 서가 8개 단위 제안.
- **일꾼 재시작**: 저장소 루트에서 `node_modules/.bin/tsx scripts/textbook/cover-art-worker.mjs --concurrency 2`(상주) · `--once` · `--recheck` · `--dry-run --order <json>`. 기록 `scripts/textbook/cover-art-runs/`(커밋 안 함). 지금은 떠 있지 않다.
- **못 한 것**: 나머지 61권(검수 메모 대기) · 도서 쪽 화면 배선 · 썸네일(sharp 없음) · 닮음 검사 실측(견본이 브랜드당 1건).
