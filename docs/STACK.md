# Tech Stack

> Vocaflow 모노레포 기술 스택 + 버전. `package.json` 직접 verified. 작성 시점: 2026-06-08.

---

## 모노레포 (Turborepo)

| 항목 | 버전 | 비고 |
|---|---|---|
| Node | >=20 | engines |
| pnpm | 9.0.0 | packageManager |
| turbo | 2.9.6 | turbo.json |
| TypeScript | 5.x (web 5.9.3) | strict |
| Prettier | 3.8.3 | + prettier-plugin-tailwindcss 0.7.3 |

### 워크스페이스 구조

```
vocaflow/
├── apps/
│   ├── web/         ← Next.js 14 (실 구현)
│   └── mobile/      ← React Native / Expo (기획)
├── packages/
│   ├── design-tokens/       ← CSS Vars + RN tokens
│   ├── ui-shared/           ← 플랫폼 무관 로직
│   ├── types/               ← 공유 TS 타입
│   ├── library-pipeline/    ← LCP fetchers + normalize/segment/analyze
│   ├── vcb-core/            ← VCB 핵심 로직
│   ├── vcb-curate-core/     ← VCB curation
│   └── wlp/                 ← Word Learning Pipeline
├── supabase/
│   ├── migrations/          ← 57 SQL migrations
│   └── functions/           ← Edge Functions
├── docs/                    ← 본 문서들
└── scripts/                 ← 워크스페이스 유틸 (VCB · dict · seed)
```

---

## Web App (`apps/web`)

### Framework

| 패키지 | 버전 | 용도 |
|---|---|---|
| `next` | 14.2.35 | App Router |
| `react` | 18.x | |
| `react-dom` | 18.x | |
| `eslint-config-next` | 14.2.35 | |
| `typescript` | 5.x | |
| `vitest` | 1.6.0 | 단위 테스트 |
| `ajv` | 8.20.0 | 공장 연계 요청 · 응답 JSON Schema 시험(`factory-wire.test.ts`, 2020-12) |
| `@electric-sql/pglite` | 0.5.8 | 보류 마이그레이션 격리 실행 테스트(프로세스 안 WASM Postgres 17 · 개발 DB 무관, `*.pglite.test.ts`) |
| `@playwright/test` | 1.60.0 | E2E |
| `@axe-core/playwright` | 4.12.x | 접근성 자동 감사(WCAG 2.1 AA) — 14-learner-quality 게이트 |

### Supabase

| 패키지 | 버전 | 용도 |
|---|---|---|
| `@supabase/supabase-js` | 2.104.1 | Client |
| `@supabase/ssr` | 0.10.2 | SSR 쿠키 |
| `supabase` (CLI) | 2.98.1 | 마이그레이션 |

### UI / 스타일

| 패키지 | 버전 | 용도 |
|---|---|---|
| `tailwindcss` | 3.4.1 | |
| `tailwind-merge` | 3.5.0 | className 병합 |
| `clsx` | 2.1.1 | conditional class |
| `lucide-react` | 1.11.0 | 아이콘 |
| `qrcode-generator` | 2.0.4 | 인쇄 학습지의 QR (무의존성 · SVG 출력). 종이 → 웹 복귀 경로 — 외부 이미지 서비스를 쓰면 오프라인 인쇄가 깨진다 |
| `postcss` | 8.x | |

### State / Data

| 패키지 | 버전 | 용도 |
|---|---|---|
| `swr` | 2.4.1 | useTexts / useHubData 등 |
| `zustand` | 5.0.12 | Phase 3 wordVaultStore (예정) |
| `@tanstack/react-virtual` | 3.13.24 | 큰 리스트 가상화 |

### AI

| 패키지 | 버전 | 용도 |
|---|---|---|
| `@anthropic-ai/sdk` | 0.92.0 | Claude (analyzeBook · quiz 생성) |
| `openai` | 6.34.0 | OpenAI (fallback) |

### 계측 (2026-08-17 추가)

| 패키지 | 버전 | 용도 |
|---|---|---|
| `posthog-js` | 1.417.1 | **공개 퍼널 5단계만** (`/fit` 진입 → 분석 → 공유 → 공유링크 유입 → 가입 클릭) |

⚠️ **로그인 화면에는 붙이지 않았다.** 공개 화면은 식별 정보가 없어 위험이 낮지만,
로그인 뒤는 식별 가능한 학습 행동이라 별도 판단이 필요하다. 지금 범위는 `(marketing)` 뿐이다.

⚠️ **직접 import 금지** — `lib/analytics/client.ts` 만 `posthog-js` 를 안다.
화면은 `track()` 에 `lib/analytics/events.ts` 의 **닫힌 이벤트 목록**만 넘길 수 있다.
`/fit` 이 "붙여넣은 지문은 저장하지 않습니다" 를 약속하므로, 자유 문자열 속성을
타입에서 없애고 런타임(`isSafeProps`)에서도 막는다. e2e 가 실제 네트워크 요청에
지문어가 없는지 확인한다.

⚠️ `autocapture` · `session_recording` · `capture_pageview` 를 **모두 끈다**.
켜져 있으면 클릭한 요소의 DOM 텍스트나 화면 녹화로 지문이 그대로 나갈 수 있다.

🔴 **`.env.local` 의 `NEXT_PUBLIC_POSTHOG_KEY`·`_HOST` 가 빈 값이다**(2026-08-17 실측).
키가 없으면 코드는 조용히 무동작한다 — 즉 **지금은 아무것도 집계되지 않는다.**
PostHog 프로젝트를 만들고 값을 채워야 퍼널이 켜진다.
(클라이언트에서는 `process.env.NEXT_PUBLIC_X` **점 표기**여야 한다 — 대괄호 표기는 Next 가
빌드 때 치환하지 않아 브라우저에서 항상 `undefined` 이고, 화면은 멀쩡한데 계측만 0 이 된다.)

### 학습 도메인

| 패키지 | 버전 | 용도 |
|---|---|---|
| `ts-fsrs` | 5.2.3 | FSRS 알고리즘 (Anki 23.10+ 검증) |
| `@mintplex-labs/piper-tts-web` | 1.0.4 | Piper TTS (브라우저) |
| `pitchfinder` | 2.3.4 | YIN 알고리즘 (EchoMatch) |
| `dynamic-time-warping-ts` | 1.0.0 | DTW (EchoMatch 3축 비교) |

### 3D / 비주얼

| 패키지 | 버전 | 용도 |
|---|---|---|
| `three` | 0.184.0 | WebGL |
| `@react-three/fiber` | 8.17.10 | React Three |
| `@react-three/drei` | 9.122.0 | R3F helpers |
| `recharts` | 3.8.1 | Dashboard 차트 |

### 기타

| 패키지 | 버전 | 용도 |
|---|---|---|
| `react-error-boundary` | 6.1.1 | 에러 바운더리 |
| `server-only` | 0.0.1 | 서버 전용 모듈 마킹 |

---

## Mobile App (`apps/mobile`)

기획 단계 — 실 구현은 Phase 2+.

타깃 스택:
- Expo SDK
- React Native
- Expo Router (file-based)
- `@expo-google-fonts/*` (Plus Jakarta Sans · DM Sans · Lora · JetBrains Mono)
- `expo-speech` (TTS)
- `expo-av` (오디오)
- `expo-secure-store`
- AsyncStorage 어댑터 (Supabase)
- EAS Build/Submit

---

## Workspace Packages

### `@vocaflow/design-tokens`

CSS Variables + RN tokens 동시 export.
```ts
export const tokens = {
  p: '#3B82F6', pHover: '#2563EB', ...
  s: { 1: 4, 2: 8, ..., 12: 48 },
  r: { sm: 6, md: 8, ..., '2xl': 24 },
}
```

### `@vocaflow/library-pipeline`

LCP 파이프라인 코어 — `ingestFromGutenberg` / `ingestFromStandardEbooks` / `ingestFromWikibooks` / `ingestFromWikisource` / `ingestFromLibriVox` / `ingestFromOpenStax` / `ingestFromSimpleWikipedia` / `normalizeBook` / `segmentBook` / `analyzeBook`.
서브패스 `@vocaflow/library-pipeline/story`(= `packages/library-pipeline/src/story/server.ts`) — LCP Story S2 검증기 · plan · 검증 증명 어댑터를 관리자 서버 코드(서버 전용)가 쓴다. 작업 폴더 · CLI(`node:fs`)는 싣지 않으며 `canonical.ts` 가 `node:crypto` 를 써서 브라우저 번들 금지([LCP_STORY](./LCP_STORY.md)).

### `@vocaflow/vcb-core` + `vcb-curate-core`

VCB 핵심 + curation 로직.

### `@vocaflow/wlp`

Word Learning Pipeline.

### `@vocaflow/types`

공유 TS 타입 — `Tables<'texts'>`, `Tables<'shared_dictionary'>` 등.

### `@vocaflow/video-factory` (2026-09-12 신설)

플랫폼 구성요소 → 영상. 설계도 **62편** × 규격 3 = 컴포지션 **186개**가 **데이터에서 생성**된다.
(2026-09-13 실측 — 유형 설명 15종을 채우자 코드 수정 0줄로 47 → 62편이 됐다.)

| 패키지 | 버전 | 쓰임 |
|---|---|---|
| `remotion` + `@remotion/cli` · `bundler` · `renderer` | 4.0.524 | React 컴포넌트 → mp4. **4인 이상 법인은 유료** (좌석당 월 \$25 또는 렌더당 \$0.01) |
| `@andresaya/edge-tts` | 1.8.0 | 한국어 나레이션 + **낱말 경계 타임스탬프** (키 불필요·무료) |
| `@supabase/supabase-js` | 2.104.1 | 발행(공개 버킷 업로드) |

`@vocaflow/design-tokens` 를 그대로 import 한다 — 영상과 제품이 같은 색·서체를 쓴다.
상세: [VIDEO_FACTORY.md](./VIDEO_FACTORY.md)

### `@vocaflow/lineart` (2026-11-21 · 작업 L)

읽기 화면 「라인아트 보기」 무대 — 순수 TS + SVG, 이미지 · 영상 파일 없이 장면 스펙 JSON 으로 그린다.
`src/lib/*` 는 [line-art-animation](https://github.com/JDhruv14/line-art-animation)(MIT © JDhruv14) 이식 — `LICENSE` · `NOTICE` 유지.
입구 `.`(무대 · 계획 · 이름 목록, zod 없음 — 켬일 때만 동적 로드) · `./schema`(zod 검증 `validateSpec`, 서버 전용) · `./spec.schema.json`(JSON Schema 2020-12 계약).
의존성 `zod` ^3.23.8 하나. 시드 SQL 생성 `node packages/lineart/scripts/seed-sql.mjs <spec> <book> <chapter>`.

---

## 외부 인프라

| 영역 | 서비스 | 용도 |
|---|---|---|
| Hosting (Web) | Vercel | Next.js |
| Backend Worker | Railway | (예정 — pg_cron 대체) |
| DB | Supabase | PostgreSQL + RLS + Edge Functions |
| Auth | Supabase Auth | + Google OAuth |
| Storage | Supabase Storage | uploads/ bucket |
| LLM | Anthropic Claude | analyzeBook · 단어 분류 |
| LLM (fallback) | OpenAI | |
| TTS | Web Speech API | Dictation 기본 |
| TTS (브라우저 모델) | Piper | (Phase 2+) |
| 도서 소스 | Project Gutenberg | PD 전자책 |
| 도서 소스 | Standard Ebooks | 정제 EPUB |
| 도서 소스 | OpenStax | 교과서 |
| 도서 소스 | Wikibooks / Wikisource | 위키 |
| 도서 소스 | LibriVox | 오디오북 |
| Article 소스 | arXiv / NASA / NIH / VOA | |
| 분석 | (예정) | |

---

## 루트 개발 도구 (파이프라인 전용 · `package.json` devDependencies)

앱이 아니라 `scripts/` 가 쓰는 것들. 여기 적는 기준은 **없으면 파이프라인이 안 도는가** 다.

| 패키지 | 버전 | 쓰는 곳 | 왜 이것인가 |
|---|---|---|---|
| `tsx` | 4.x | `pnpm dlx tsx scripts/…` | TS 스크립트 실행 |
| `better-sqlite3` | — | 교재 코퍼스 | 시중 교재 SQLite 읽기 |
| `jimp` · `xlsx` · `franc` | — | 만화·교재·언어 판별 | |
| **`pdfjs-dist`** | **^6.3.289** | `scripts/csat/pdf-anchors.mjs` | **평가원 문제지에서 문항 번호·선지 기호의 좌표를 뽑는다.** 오버레이를 그리는 쪽도 브라우저의 PDF.js 라 **뽑는 쪽과 그리는 쪽이 같은 라이브러리여야** 좌표계가 어긋나지 않는다. Node 에서는 `pdfjs-dist/legacy/build/pdf.mjs` 를 쓴다(기본 빌드는 브라우저 전용 API 를 건드린다) |

⚠️ 좌표 추출에 Poppler·mupdf 를 쓰지 않는 이유가 위 칸의 「같은 라이브러리」다. 이 머신의
`pdftotext` 는 **Xpdf 4.00** 이라 `-bbox` 옵션이 아예 없다(실측 2026-09-13) — 텍스트 전용이다.

---

## 루트 스크립트 (package.json)

```bash
pnpm dev                    # turbo run dev
pnpm build                  # turbo run build
pnpm lint                   # turbo run lint
pnpm typecheck              # turbo run typecheck
pnpm test                   # turbo run test
pnpm test:wlp               # WLP 패키지 한정
pnpm format                 # prettier --write .

# DB
pnpm db:types               # supabase gen types → packages/types/src/database.ts
pnpm db:push                # supabase db push
pnpm db:diff                # supabase db diff --use-migra
pnpm db:new                 # supabase migration new

# Dictionary seed/fill
pnpm db:seed-dictionary     # scripts/seed-dictionary.mjs
pnpm db:seed-dictionary:dry # --dry-run
pnpm db:dict:fetch          # 50개 batch 추출
pnpm db:dict:update         # batch UPDATE (멱등)
pnpm db:dict:status         # CEFR별 진행률

# VCB 파이프라인
pnpm vcb:ingest             # 01
pnpm vcb:ingest-ai-seed     # 01b
pnpm vcb:validate-seed-list # 01c
pnpm vcb:normalize          # 02
pnpm vcb:extract            # 03
pnpm vcb:dict-lookup        # 04
pnpm vcb:export-job         # 05a
pnpm vcb:validate-output    # 05c
pnpm vcb:import-enriched    # 05d
pnpm vcb:qa                 # 06
pnpm vcb:curate             # 07
pnpm vcb:publish            # 08
pnpm vcb:publish-precheck   # 08b
```

---

## Web 스크립트 (apps/web/package.json)

```bash
pnpm --filter web dev           # next dev
pnpm --filter web build         # next build
pnpm --filter web start         # next start
pnpm --filter web lint          # next lint
pnpm --filter web typecheck     # tsc --noEmit
pnpm --filter web test          # vitest run
pnpm --filter web test:watch    # vitest
pnpm --filter web test:e2e      # playwright test
pnpm --filter web test:e2e:ui   # playwright test --ui
pnpm --filter web test:e2e:report
```

---

## Supabase 환경 변수

```
NEXT_PUBLIC_SUPABASE_URL          # 클라이언트 + 서버
NEXT_PUBLIC_SUPABASE_ANON_KEY     # 클라이언트
SUPABASE_SERVICE_ROLE_KEY         # 서버 전용 (절대 클라이언트 노출 금지)
LCP_INTERNAL_TOKEN                # /api/lcp/process 인증 (X-LCP-Token)
ANTHROPIC_API_KEY                 # Vault 권장
OPENAI_API_KEY                    # Vault 권장
```

### Supabase MCP

Claude Code 에서 Supabase MCP 사용 시 `project_id=jajenrevcbmrpaliomxv` (vocaflow-dev).

---

## 폰트 (자체 호스팅 · @fontsource 5.3.0 · OFL-1.1)

> 2026-10-15(v6.2 P-F7e)부터 `next/font/google` 을 쓰지 않는다 — 빌드가 Google 다운로드 실패로 간헐 실패했다.
> 같은 글꼴 · 굵기를 npm `@fontsource/*` · `@fontsource-variable/inter` 에서 읽고(정확한 버전 고정), 변수는 `app/fonts.css` 의 html 클래스가 정의한다.
> 한글은 굵기마다 unicode-range 조각 약 90개 — 쓰인 글자 조각만 받는다. preload 없음(`learning-tone.test.ts`).

```
# 기본 (v07 — apps/web/src/app/layout.tsx)
IBM Plex Sans KR   300–700   --font-display (UI · 본문, --font-body 별칭)
Hahmlet            300–800   --font-ko-display (한글 세리프)
Lora               400–700   --font-serif (영어 원문)
JetBrains Mono     400/500/700 --font-mono

# Tines 스킨 (DD-68 — <html data-skin="tines">)
Figtree            400–700   --font-tines-sans   (Roobert 대체 · 픽셀 비교 1위)
Petrona            300/400/700 --font-tines-serif (Reckless 대체)
Space Mono         400/700   --font-tines-mono   (Roobert Mono 대체)
Inter Variable     wght      --font-admin-sans  (Admin 3B 스킨 · DD-82) · 고정폭은 JetBrains Mono(--font-admin-mono)
Pretendard Variable (런타임 jsdelivr pretendard@1.3.9 동적 서브셋 CSS) — 스킨의 한글 산세리프
```

> 참조 사이트 서체(Roobert · Reckless)는 상용이라 쓰지 않는다. 대체 근거: `docs/design/refs/tines/font-lookalike.md`.

---

## VS Code 권장 확장 (참고)

- ESLint (eslint-plugin-react · plugin-tailwindcss)
- Prettier
- Tailwind CSS IntelliSense
- TypeScript Importer
- Error Lens

---

## 검증 방법

```bash
# Node 버전
node -v   # >=20

# pnpm 버전
pnpm -v   # 9.0.0

# Turbo 버전
pnpm turbo --version  # 2.9.6

# 패키지 인벤토리
cat package.json | jq '.devDependencies, .dependencies'
cat apps/web/package.json | jq '.dependencies, .devDependencies'
```
