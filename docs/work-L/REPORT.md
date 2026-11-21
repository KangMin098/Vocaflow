# 작업 L — 「라인아트 보기」 보고서

> 작업 지시: [WORK-L.md](./WORK-L.md) · 프로토타입: [proto/](./proto) · 브랜치 `design/replica-first`(워크트리 `Vocaflow-lineart-reader`) · 2026-11-21

## 0. 요약

| 완료 기준 | 상태 | 근거 |
|---|---|---|
| 옵션 꺼짐 화면·동작이 기존과 동일 | 통과 | e2e ① 스크린샷 4장(작업 전 기준 이미지와 픽셀 비교) + e2e ④ 끔/켬 재생 흐름 비교 |
| 켬 — 시드 챕터에서 문장마다 장면·동작 동기화, 탐색 정확 | 통과 | 단위(director 15 · resolve 17) + e2e ③(문장 클릭 8회 · 이전/다음 · 패널 ◀▶) |
| 브라우저 음성 · 원어민 성우 양쪽 | 통과(성우는 단위 테스트) | 그림은 문장 id 만 따른다. 브라우저 음성은 e2e ③④, 성우(문장 id 없음)는 `panel-cursor` 단위 6 — §5-3 |
| 모바일 · reduced-motion · 비가시 정지 | 통과 | e2e ⑤-a/b/c |
| 스펙 스키마·검증, 개발 DB 테이블·시드 1건 | 통과 | `packages/lineart/src/schema.ts` · `spec.schema.json` · `book_lineart_specs` 적용 · 시드 1행(파일과 deep-equal 확인) |
| 번들 | 통과 | §6 — 실빌드: 그림 청크 22.9 KB gzip(≤60) · 꺼짐 초기 번들의 라인아트 모듈 0 B(붙일 자리 · 런타임 표 +388 B, +0.13%) |

## 1. L-0 현황 파악 (코드 수정 전 조사)

### 1-1. 읽기 화면 트리
- 라우트 `/text/[id]` = `apps/web/src/app/(main)/text/[id]/`
  - `layout.tsx`(RSC) — `v_text_content` 한 번 + `library_book_id` 면 책 문맥(`library_books`, `library_chapters_master`) · LibriVox 장 매핑 · 삽화. 결과를 `TextContentProvider`(`text-content-context.tsx`)로 내린다.
  - `page.tsx`(`'use client'`) — `?mode=` 에 따라 화면을 고른다. `read` 는 `ReadingUniverse`(본문) + `FloatingAudioPlayer`(하단 dock) + `KeyboardHints` 등.
- 본문 렌더러 `components/workspace/ReadingUniverse.tsx` — 문단 → 문장 `<button aria-label="문장 N 듣기">`(점 + 문장), 재생 중 문장 하이라이트, 어휘 밑줄.
- 문장 분할: 화면은 `content` 를 문단(`\n\n`)으로 나누고 문단 안을 문장 경계 정규식으로 쪼갠다 → **화면 문장 id = 장 전체 누적 순번(0부터)**. 문단별 시작 오프셋도 함께 들고 있다.
- 하단 플레이어 `components/workspace/FloatingAudioPlayer.tsx` — `fixed inset-x-0 bottom-0`, 모드 탭(문장/단락/전체/따라하기) · 이전/재생/다음 · 속도 · 음성 · 소스(브라우저 음성/원어민 성우, LibriVox 가 있을 때만 줄이 나온다).

### 1-2. 플레이어 상태의 소스
- 브라우저 음성: `useSpeechSynthesis` 계열 싱글턴 TTS — `tts.state.state`(idle/playing/paused), `tts.state.sentenceId`(현재 문장 id), 모드는 page 의 state. 문장 전환은 utterance `onend` → 다음 문장 id.
- 따라하기: 별도 shadow 훅 — `shadow.state.sentenceIdx`(현재 문장), 「다음 문장」 이 `stepAdvance`.
- 원어민 성우(LibriVox): `<audio>` 장 단위 재생 — **문장 id 가 없다**(시간 → 문장 대응 표가 없음).
- 결론: 그림이 구독할 값은 page 가 이미 들고 있는 「지금 문장 id · 재생 중 여부」 두 개면 충분하다 → store 신설 없이 page 에서 props 로 넘긴다.

### 1-3. 문장 데이터 출처 · DB 오프셋 대응
- `library_chapters_master.sentence_offsets` / `paragraph_offsets`(jsonb 정수 배열) — 장 본문 안 문장 시작 문자 오프셋. A Study in Scarlet 1장: 본문 15,553자 · 문단 70 · DB 문장 133.
- **화면 문장 id ≠ DB 문장 순번.** 화면 분할기와 DB 분할기가 따옴표 · 약어(`Dr.`)에서 다르게 끊는다(1장에서 DB 133 대 화면 183). → 스펙은 지시대로 **DB 문장 순번 기준**으로 쓰고, 서버가 줄마다 화면 문장 id 를 계산한다(§3-4).

### 1-4. `library_books.illustrations`
- jsonb `[{idx, url, alt}]` — StoryWeaver 그림책의 **문단 idx 정합 삽화 이미지 URL**. 20권만 채워져 있고 A Study in Scarlet 은 null. layout → `ReadingUniverse` 가 문단 사이에 `<img>` 로 꽂는다. 관리자 `BookIllustrationsPanel` 이 편집.
- 라인아트 스펙을 여기에 넣지 않은 이유: ① 책 단위 하나라 장 · 버전 · 상태(draft/published)를 못 담는다 ② 이미 「문단 이미지 URL 배열」 계약으로 쓰이고 있어 형태를 섞으면 기존 화면이 깨진다 ③ 장 본문 해시 · 발행 상태 기반 RLS 가 필요하다. → 권장안대로 새 테이블.

### 1-5. LCP Story(셜록 홈스 단편) 발행본
- 스키마 `story`: `story.releases`(176행, 그중 홈스/도일 128 · 철회 안 된 것 174) · `story.release_units`(1,256). 식별자 `release_key = lsr_<32hex>`.
- 학습자 화면은 `/library/stories/[releaseKey]` 의 `StoryReader`(RPC `story_read_unit` 등) — **`/text/[id]` 읽기 · 듣기 화면이 아니다**(문장 플레이어 · 문장 오프셋 · `library_books` 장 개념이 없다).
- 그래서 시드는 지시의 대안 `A Study in Scarlet`(`b7706416-107f-4758-9402-f90603c7310c`) 1장으로 했다. Story 리더 연결은 §8 제안.

## 2. 구조

```
packages/lineart/                      @vocaflow/lineart — 순수 TS + SVG (이미지 · 영상 없음)
  LICENSE · NOTICE                     MIT © JDhruv14 원문 유지 + 이식 범위 고지
  src/lib/{ink,gait,motion,daynight}.ts   원 라이브러리(파일 머리 저작권 표기 유지)
  src/assets/{figures,sets}.ts         인물 리그 · 배경 세트(프로토타입 이전 + 추가)
  src/registry.ts                      배우 · 세트 · 동사 · 자세 이름 목록(스키마와 무대가 함께 쓴다)
  src/director.ts                      순수 계획: setLine(i) → reenter · fade · replay 결정
  src/stage.ts                         createLineArtStage(container, spec, {aspect:'4:3'}) → setLine · pause · resume · destroy
  src/schema.ts                        zod lineArtSpecSchema + validateSpec (서버 전용 입구 ./schema)
  src/json-schema.ts → spec.schema.json   JSON Schema 2020-12 (스냅숏 테스트로 생성 · 동기 유지)
  specs/a-study-in-scarlet.ch1.json    시드 원본(10장면 · 30줄)
  scripts/seed-sql.mjs                 스펙 → upsert SQL
apps/web
  app/(main)/text/[id]/layout.tsx      + 깃발 lineArt (발행 스펙 && content_hash == sha256(본문))
  app/(main)/text/[id]/page.tsx        + 깃발이 있을 때만 React.lazy 로 LineArtControls
  app/api/lineart/spec/route.ts        GET ?text= → {ok, spec, lineStarts}
  lib/lineart/server.ts · resolve.ts   검증 · 해시 대조 · DB 문장 → 화면 문장 id
  components/lineart/
    LineArtControls.tsx                펼침(Spread) · 본문 위 스위치 · 플레이어 칩 (작은 청크)
    LineArtPanel.tsx                   next/dynamic ssr:false — 무대 생성 · IO · visibilitychange · reduced-motion
    lineart-pref.ts                    localStorage 'vocaflow:lineart:on' (try/catch, useSyncExternalStore)
    panel-cursor.ts                    지금 줄 결정(문장 id → 줄, 멈춤 시 유지, ◀▶ 수동)
  components/workspace/FloatingAudioPlayer.tsx   + optionSlot?(없으면 종전과 동일)
supabase/migrations/20261121160000_book_lineart_specs.sql (+ _rollback_)
```

데이터 흐름: layout(깃발) → page(지금 문장 id · 재생 중) → `LineArtSpread` → `LineArtPanel` → `/api/lineart/spec`(스펙 + `lineStarts`) → `lineForSentence(lineStarts, id)` → `stage.setLine(line, {playing, instant})`.

## 3. 결정

### 3-1. 기존 학습 환경 불변 — 바꾼 기존 코드는 4곳뿐
| 파일 | 변경 | 끔일 때 |
|---|---|---|
| `page.tsx` | 본문 요소를 `universe` 상수로 빼고, 깃발이 있을 때만 `<Suspense fallback={universe}><LineArtSpread>{universe}</LineArtSpread></Suspense>` | 깃발 없는 글은 JSX 동일 |
| `FloatingAudioPlayer.tsx` | `optionSlot?: ReactNode` — 음성 소스 줄 옆(LibriVox 있음) 또는 플레이어 위 오른쪽(없음)에 칩 자리 | prop 없으면 렌더 동일 |
| `layout.tsx` | 기존 `Promise.all` 에 `lineArtAvailable` 한 항목 | 실패 · 없음이면 false |
| `text-content-context.tsx` | `lineArt?: boolean` | — |
재생 · 하이라이트 · 문장 클릭 · 모드 로직은 한 줄도 안 바꿨다. 그림은 page 가 이미 가진 값을 props 로 받기만 한다(구독 전용).

### 3-2. 끔 = 비용 0
- 깃발 없는 글: 라인아트 코드 요청 0(e2e ⑥ 이 청크 · API 요청 0 을 확인).
- 깃발 있는 글 · 끔: 작은 `LineArtControls` 청크만(토글 둘). 무대 · 리그 · 세트(`LineArtPanel` + `@vocaflow/lineart`)는 켤 때만 받는다. 끔이면 rAF · SVG DOM 0.
- 청크가 도착하는 순간 Suspense 가 본문을 한 번 다시 마운트한다(fallback 이 같은 `universe` 라 화면은 그대로 · 재생 전이라 상태 손실 없음). 재생 중 마운트를 피하려고 청크는 페이지 진입 직후(깃발 확인 즉시) 요청된다.

### 3-3. 토글 위치 · 저장
- 본문 위 스위치 「라인아트 보기」(role=switch) + 플레이어 옵션 칩 「라인아트」(aria-pressed). 둘 다 absolute 라 자리를 차지하지 않는다 → 끔 화면 비교 때 이 두 요소만 `visibility:hidden` 으로 가리면 기준 이미지와 같다.
- LibriVox 가 없는 책(시드 책 포함)은 플레이어에 「브라우저 음성/원어민 성우」 줄 자체가 없다 → 칩은 플레이어 위 오른쪽(좁은 화면은 왼쪽 — 오른쪽의 기존 떠 있는 단추와 겹침 방지)에 붙는다.
- 저장: localStorage `vocaflow:lineart:on`('1'/'0'), 읽기 · 쓰기 모두 try/catch. 서버 스냅숏은 false(하이드레이션 불일치 없음).

### 3-4. 스펙의 문장 기준 = DB 문장 순번, 화면 id 는 서버가 계산
- `lines[k].sentence` = DB `sentence_offsets` 순번, `lines[k].anchor` = 그 문장 첫 몇 낱말.
- 서버(`resolveLineStarts`): DB 오프셋을 품는 화면 문장(없으면 [off_k, off_k+1) 안에서 시작하는 첫 문장) → anchor 앞부분 대조(따옴표 · 공백 · 대소문자 정규화) → 화면 id 가 엄격히 증가해야 통과. 하나라도 어긋나면 409 `unresolved`(그림을 틀리게 맞추느니 안 보인다).
- 본문이 바뀌면(sha256 ≠ `content_hash`) layout 이 토글을 숨기고 API 는 409 `content_changed`.

### 3-5. 무대 규칙(프로토타입 `gotoLine` 유지)
- `reenter` = force 이거나 「같은 장면의 바로 다음 줄」이 아닐 때 → 장면을 다시 세우고 같은 장면의 앞선 줄 동작을 **즉시** 적용(replay) 한 뒤 이번 줄 동작을 재생.
- `fade`(0.6초) = 재생 중 · 순차 진행 · 장면이 바뀔 때만. 클릭 · 뒤로 · 건너뛰기는 즉시.
- 순차 진행 때 앞 줄의 남은 지연 동작은 즉시 마무리(줄이 빨리 넘어가도 상태가 어긋나지 않음).
- 무대 시계는 주입(`now`/`requestFrame`) — 로직이 시계를 직접 읽지 않는다. 정지 모드는 rAF 없이 동기 90프레임으로 최종 자세만 그린다.

### 3-6. 레이아웃
- PC(≥1024): 두 단 펼친 책 — 왼쪽 4:3 그림(최대 640px, 고정 머리 아래 sticky), 오른쪽 기존 본문(680px). 본문 스크롤 · 현재 문장 자동 스크롤은 **기존 페이지 스크롤 그대로** 쓴다(본문을 독립 스크롤 상자로 바꾸면 기존 자동 스크롤 · 키보드 단축키 · 하단 dock 의 기준이 바뀌어 「불변」 원칙을 깬다 — 그림이 sticky 라 같은 효과).
- 좁은 화면: 그림이 고정 머리 아래 위쪽에 붙는다(높이 36dvh 이하), 본문은 아래로 흐른다.
- 제품 정책상 디자인 대상은 PC 웹이지만, 작업 지시의 모바일 기준을 지키려고 좁은 화면 배치를 넣고 e2e 로만 확인했다(모바일 전용 메뉴 · 화면은 추가하지 않았다).

### 3-7. 의존성
- 무대 입구(`.`)는 외부 의존성 0. 지시의 「zod + JSON Schema」 검증만 `./schema` 입구에서 `zod` ^3.23.8(`library-pipeline` · `vcb-core` 와 같은 판)을 쓰며 서버(API)에서만 import 한다 — 클라이언트 청크에 zod 가 들어가지 않는다.

## 4. 데이터

- 테이블 `public.book_lineart_specs`(id · book_id → library_books · chapter_idx ≥1 · version ≥1 · status draft/published/archived · spec jsonb · created_at), UNIQUE(book, chapter, version), 장마다 발행본 하나(부분 고유 인덱스), RLS: anon/authenticated 는 published 만 SELECT, 쓰기는 service_role 만.
- 마이그레이션 `20261121160000_book_lineart_specs.sql` sha256 `3415441d382cd60299ab394768f68ea4765c6e126cb9fb52042313cf6c737637` — 개발 DB(`jajenrevcbmrpaliomxv`)에 MCP `apply_migration` 으로 적용. 되돌리기 `_rollback_…sql`.
- 시드: A Study in Scarlet 1장 v1 published, id `e527e021-86ec-482b-9918-791501d5eb80` — 10장면(런던 1878 · 봄베이 · 칸다하르 · 마이완드 · 페샤와르 · 포츠머스 · 스트랜드 · 크라이테리언 바 · 마차 · 홀번) · 30줄(DB 문장 2–31). 30줄 모두 실제 본문에 anchor 일치로 풀린다(단위 테스트가 실제 본문 사본으로 확인). DB 행과 `specs/a-study-in-scarlet.ch1.json` 은 deep-equal.
- 크기: 스펙 JSON 약 9KB(책 장 하나당 데이터는 이것뿐).

## 5. 테스트

### 5-1. 단위 (vitest)
| 묶음 | 수 | 내용 |
|---|---|---|
| `packages/lineart` schema | 21 | 알 수 없는 배우 · 세트 · 동사 · 자세 거부, 장면에 없는 배우, 줄 순번 증가, 범위(x · 지연), 시드 스펙 통과 |
| `packages/lineart` director | 15 | 앞으로 · 뒤로 · 건너뛰기 · 장면 경계 · 같은 장면 replay · fade 조건 · force |
| `packages/lineart` json-schema | 1 | `spec.schema.json` 이 zod 와 동기(스냅숏) |
| `apps/web` resolve | 17 | 실제 1장 본문 사본으로 30줄 해석 · anchor 불일치 · 증가 위반 · `lineForSentence` 이분 탐색 |
| `apps/web` panel-cursor | 6 | 문장 id → 줄, 멈춤(null) 때 유지, ◀▶ 수동, 새 문장이 수동을 해제 |
| `apps/web` route-guards | 기존 + 1 | `/api/lineart/spec` 공개 목록 등록 사유 |
타입 검사(`tsc --noEmit`) EXIT 0 · 변경 파일 eslint 0.

### 5-2. e2e (Playwright, `playwright.lineart.config.ts`, 새 테스트 계정)
| # | 내용 | 결과 |
|---|---|---|
| ① 끔 | 작업 전 커밋에서 찍은 기준 이미지 4장(PC 첫 화면 · 본문 · 플레이어, 좁은 화면 첫 화면)과 픽셀 비교 | 통과 |
| ② 켬 | 스위치 · 칩 둘 다 켬/끔, 그림 렌더(`data-lineart-panel=ready`), 콘솔 오류 0, PC 두 단 배치(그림이 본문 왼쪽 · 4:3), localStorage 저장값 확인 | 통과 |
| ③ 동기화 | 문장 클릭 [4,12,2,20,9,28,24,0](앞 · 뒤 · 장면 경계) · 플레이어 이전/다음 · 패널 ◀▶ — 줄 번호와 장면 이름이 서버 표와 일치 | 통과 |
| ④ 모드 | 문장/단락/전체/따라하기 각각 재생 · 문장 끝 · 이전/다음의 흐름(하이라이트 · 눌린 문장 · 단추 상태)을 끔과 켬에서 기록해 같음을 비교 | 통과 |
| ⑤-a | 390 폭 — 그림 폭 ≤390 · 높이 ≤ 화면 37%, 스크롤해도 위에 붙어 있고 아래는 본문 | 통과 |
| ⑤-b | reduced-motion — 정지 그림(`data-still`), rAF 0, 줄은 그대로 따라감 | 통과 |
| ⑤-c | 탭 숨김(visibilitychange) · 화면 밖(IntersectionObserver)이면 rAF 0, 돌아오면 다시 돈다 | 통과 |
| ⑥ 스펙 없는 책 | 토글 0 · 라인아트 청크 요청 0 · `/api/lineart` 요청 0 | 통과 |
| ⑦ 장면 표본 | 장면마다 첫 줄로 이동해 배우가 1명 이상 그려짐 + 캡처(보고용) | 통과 |
- 브라우저 음성은 결정적 가짜 `speechSynthesis`(`fake-tts.ts`)로 돌렸다 — 헤드리스의 실제 음성은 목소리 유무 · 길이가 환경마다 달라 비교가 흔들린다. 끔/켬이 같은 가짜를 쓰므로 비교는 공정하다.
- 끔 비교 보정 1건: 기존 `KeyboardHints` 가 마운트 8초 뒤 inline opacity 1→0.4 로 흐려진다(시간 의존 · 라인아트와 무관). 기준 이미지는 8초 전에 찍혔으므로 비교 때만 1 로 고정(`hide-lineart-toggles.css`).

### 5-3. 원어민 성우(LibriVox)
- 시드 책에는 LibriVox 장 오디오가 없다. 성우 재생은 문장 id 를 내지 않으므로(1-2) 그림은 마지막 문장을 붙들고, 학습자는 그림 아래 ◀ ▶ 로 넘긴다. 이 규칙은 `panel-cursor` 단위 테스트로 확인했다. 「성우 음성에 맞춰 자동으로 넘기기」 는 문장 타임스탬프가 필요하다(§8).

## 6. 번들

측정: Next 14.2.35 프로덕션 컴파일(`next build --no-lint --experimental-build-mode compile`, `NEXT_DIST_DIR` 분리) 두 번 — **작업 후**(현재 코드)와 **기준선**(같은 트리에서 기존 4파일 `page.tsx` · `layout.tsx` · `text-content-context.tsx` · `FloatingAudioPlayer.tsx` 만 작업 전 `fa6d150f2` 판으로 잠시 되돌림 → 측정 뒤 git 으로 복원). 크기는 `app-build-manifest.json` 의 `/(main)/text/[id]/page` JS 와 `static/chunks` 를 gzip -9 로 잰 값. lint · 타입 검사는 따로 통과시켰으므로(§5-1) 빌드에서는 껐다 — 첫 시도(전체 빌드)는 메모리 부족으로 중단돼 메모리를 덜 쓰는 컴파일 모드로 다시 돌렸다.

| 청크 | 언제 받나 | raw | gzip | 목표 |
|---|---|---|---|---|
| 그림 청크 `LineArtPanel` + `@vocaflow/lineart`(무대 · 리그 · 세트 · lib) | 켤 때만(next/dynamic ssr:false) | 74,394 B | **23,418 B (22.9 KB)** | ≤ 60 KB gzip — **통과** |
| 붙이개 청크 `LineArtControls`(펼침 · 스위치 · 칩) | 스펙 있는 장에서만(React.lazy) | 6,948 B | 2,809 B | — |
| zod | 클라이언트 청크에 없음(서버 API 만) | — | 0 | — |

옵션 꺼짐 — `/text/[id]` 초기 JS(25파일):

| | raw | gzip |
|---|---|---|
| 기준선(작업 전) | 1,031,443 B | 293,367 B |
| 작업 후 | 1,032,667 B | 293,755 B |
| 차이 | +1,224 B | **+388 B (+0.13%)** |

- **라인아트 모듈 코드는 초기 번들에 0 B** — 그림 · 붙이개 청크 둘 다 초기 목록에 없다(`initial:false`). 스펙 없는 책은 두 청크 모두 요청하지 않는다(e2e ⑥).
- +388 B 의 내역: page 청크 +271 B(`lazy(() => import())` 두 개 · Suspense 분기 · `optionSlot` 분기) · webpack 런타임 +95 B(지연 청크 두 개의 URL 표 — 지연 로드면 피할 수 없는 항목) · 나머지 22개 공유 청크 각 +0~2 B(새 모듈이 생겨 모듈 id 자릿수가 늘어난 번호 재배열 — 코드 변화 없음).
- 지시의 「옵션 꺼짐일 때 초기 번들 증가 0」 은 **라인아트 모듈 기준으로 충족**한다. 붙일 자리(지연 import 지점)와 런타임 청크 표 0.38 KB 는 어떤 지연 로드 방식으로도 0 이 될 수 없어 수치로 남긴다.
- 참고(교차 확인): esbuild 단독 추정은 그림 22.1 KB · 붙이개 1.7 KB 로 실빌드와 같은 범위였다.

## 7. 화면

- PC 켬: 왼쪽 런던 1878 거리(약국 · 가스등) 그림, 오른쪽 기존 본문, 본문 위 스위치 켬, 하단 플레이어 위 「라인아트」 칩.
- 장면 표본 10장(e2e ⑦): 런던 거리 · 봄베이 부두(왓슨 · 장교) · 칸다하르 요새 · 마이완드 막사(왓슨 · 머리) · 페샤와르 병상 · 포츠머스 부두 · 스트랜드 · 크라이테리언 바(왓슨 · 스탬퍼드) · 마차(말) · 홀번. 캡처는 `apps/web/test-results/lineart/scene-*.png`(커밋하지 않는 테스트 산출물).
- 표본 확인 중 고친 것: 칸다하르 · 페샤와르 장면에서 배우가 화면 밖(x<0)에서 시작해 정지 그림에 사람이 없던 문제 → 시작 위치를 무대 안으로 옮김(파일 · DB 함께).

## 8. 남은 과제 · 제안(범위 밖)

1. **스펙 자동 생성 공정** — LCP 파이프라인에 「장면 스펙 드레인」 추가: export(장 본문 + DB 문장 오프셋 + 배우/세트/동사 목록 = `registry.ts`) → 에이전트가 `lines[]`(sentence · anchor · do · cam) 작성 → `validateSpec` + `resolveLineStarts` 를 import 게이트로(불일치 0 일 때만 draft 적재) → 관리자 화면에서 미리보기 후 published. 스펙은 장당 약 9KB.
2. **에셋 확장** — 장르별 세트(교실 · 숲 · 바다 · 실내 주방), 인물 리그의 표정(눈썹 · 입 3종) · 체형 · 의상 색 파라미터, 동물 리그 일반화(현재 말 1종).
3. **오디오 동기화** — 사전 생성 오디오(Edge/Gemini TTS)의 낱말 타임스탬프로 문장 경계 시각을 얻으면 원어민 성우 · 사전 생성 음성에서도 그림이 자동으로 넘어간다(`panel-cursor` 에 시각 → 문장 id 입력만 더하면 됨).
4. **LCP Story 리더 연결** — `story.release_units` 는 `/text/[id]` 와 다른 리더라 이번에는 붙이지 않았다. Story 단위에 스펙 키(release_key + unit)를 두고 같은 `LineArtSpread` 를 StoryReader 에 감싸면 된다.
5. **관리자 화면** — `book_lineart_specs` 편집 · 미리보기 · 발행(현재는 MCP 시드만). 화면을 만들면 `lib/admin/help/<pipeline>.ts` 도움말을 같은 커밋에.
6. 실제 학습 효과(이해 · 유지)는 측정하지 않았다 — 학습자 검증 전에는 주장하지 않는다.
