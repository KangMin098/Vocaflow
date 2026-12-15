# Play 계약 넘김 — 어드민 세션 → 앱 세션

> 정본 경계: [PLAY_ADMIN_MASTER_DESIGN §5](./PLAY_ADMIN_MASTER_DESIGN.md). 이 문서는 **판 번호를 올리며 더하기만** 한다.
> 판 사이에 칸 이름·뜻을 바꾸거나 지우지 않는다. 꼭 바꿔야 하면 옛 칸을 한 판 동안 함께 둔다.
> 앱 세션은 계약 파일을 직접 고치지 않고 아래 「요청」 표에 적는다. 어드민 세션은 작업 시작과 물결 전환 때 그 표를 읽는다.

현재 판: **1** (2026-12-15)

## 판 1

### 1. 꾸러미 모양

DB `play_book_bundles` 한 행 = 책 한 권 × revision. 앱이 쓰는 것은 `elements`(jsonb)다. 타입 정본:

- `apps/web/src/lib/play-factory/book-bundle.ts` — `PlayBookBundleElements`(`schema: 'vocaflow/play-book-bundle@1'`)
- `apps/web/src/lib/play-factory/guide-pack.ts` — `PlayGuidePack`(`elements.guide`), `GuideLoop`, `PageNotes`, `GuideMoment`, `GuideVoice`

```
elements
├─ schema · opening{illustration,word} · story{source} · words[] · level(섬 1~6)
├─ questions[] · try · home_mission_ko · talk_card        (1판 재료 — 없는 책도 있다)
├─ narration · page_words · motto_questions · retell …     (네 기능 재료, 선택 — 판 2에서 자세히)
├─ release?: 'dev' | 'prod'                               (아래 4절, 없으면 prod)
└─ guide: PlayGuidePack
   ├─ version:1 · grade 'A'|'B'|'C' · island · learnKo · linkKind · abilities[] · hasFacts
   ├─ loop: GuideLoop
   │  ├─ kind: find_count | sort_pattern | compare_order | why | compare_explain | investigate
   │  ├─ question_en · options[](어림 보기 2~3) · evidence_page(근거 쪽)
   │  ├─ check{ method, answer }   method = CHECK_METHODS 8종, LOOP_RULES[kind].methods 안
   │  └─ estimate_scored: false    (어림은 채점하지 않는다)
   ├─ page_notes: PageNotes
   │  ├─ page(= loop.evidence_page) · items[{label,x,y,group?}] (x·y = 그림 %, 0~100)
   │  ├─ count? · pairs? · order?
   │  └─ confirmed_by · confirmed_at · confirmed_kind 'human'|'ai_review'
   ├─ moments{ open, point, link }: GuideMoment
   │  └─ parentKo · parentTipKo · en · pipKo · answer?(link 는 did_it) · laterLineKo · replies[3]
   ├─ voice?: GuideVoice { open, point, link, pipOpen, pipPoint, pipLink, misconception } — 클립 id
   └─ reviews[] · contentRevision · producer/editors (어드민 전용 — 앱은 읽지 않는다)
```

- 고리 유형 → 확인 방법 허용 표는 `LOOP_RULES`(guide-pack.ts). 앱은 `loop.check.method` 로 확인 화면을 고른다.
- 아이 화면에 정답(`check.answer`, `page_notes`)이 있으므로 꾸러미는 **서버 전용 관리 클라이언트로만** 읽는다(today-book-server.ts 원칙 유지).
- 수업안·교사 안내 문장은 꾸러미에 없다. 앱도 넣지 않는다.

### 2. 확인 방법 판정 함수

위치: `apps/web/src/lib/play-factory/loop-check.ts` (순수 함수, 어드민 미리보기와 앱이 **같은 함수**를 쓴다). 결과는 `CheckVerdict { ok, detail }`.

| 확인 방법 | 함수 |
| --- | --- |
| 공통 | `sameValue`, `toggleIndex` |
| `tap_count` 눌러 세기 | `judgeTapCount(answer, tapped)` |
| `tap_find` 눌러 찾기 | `judgeTapFind(answer, items, pick)` |
| `drag_group` 끌어 모으기 | `dragGroupTargets(items, answer)`, `judgeDragGroup(items, answer, bin)` |
| `page_turn` 넘겨 찾기 | `pageTurnLabels(items)`, `judgePick(answer, pick)` |
| `side_by_side` 나란히 대기 | `sideBySidePair(items, notes)`, `judgePick(answer, pick)` |
| `order_scenes` 차례 맞추기 | `orderScenesBase(items, notes)`, `orderScenesStart(base)`, `swapOrder(order, i, j)`, `judgeOrderScenes(answer, order)` |
| `rechoose` 다시 고르기 | `judgeRechoose(answer, first, second)` |
| `table_place` 표에 놓기 | `tablePlaceGroups(items)`, `judgeTablePlace(items, put)` |

### 3. 이끎 소리 id 규칙

- id: `guide/<bookId>-<순간>`. 순간 = `open` · `point` · `link` · `pip-open` · `pip-point` · `pip-link`(필요 시 `misconception`).
  - `en`(영어 한 문장)은 `open|point|link`, 핍 한국어 대사(`pipKo`)는 `pip-*`.
- 파일: `/kids/media/voice-g1/guide/<bookId>-<순간>.wav` (`apps/web/public/` 아래).
- 색인: `apps/web/src/lib/play-content/voice-g1.json` 의 `guide` 맵 — 키 = id, 값 = 파일 주소. 앱은 **색인에 있는 id 만** 재생하고, 없으면 글자만 보인다(소리 실패로 진행을 막지 않는다).
- 생성: `scripts/kids/voice/book-guide-lines.json`(대사 목록) → `scripts/kids/voice/gemini-tts.mjs`. 어드민 세션 소유.
- `guide.voice` 칸은 판 1부터 채운다(검증 통과 클립만). 비어 있으면 위 규칙으로 id 를 만들어 색인에서 찾는다.

### 4. 개발 발행 표시

- `elements.release: 'dev' | 'prod'` — 없거나 모르는 값은 `'prod'`. DB 스키마 변경 없음.
- 함수: `apps/web/src/lib/play-factory/dev-release.ts`
  - `bundleRelease(elements)` → `'dev'|'prod'`
  - `isReadableRelease(release, env)` — `'dev'` 는 `env === 'development'` 일 때만 읽힌다
  - `releaseEnvFromProcess()` — 서버 읽기 경로에서 `NODE_ENV` 로 env 판정
- **앱 세션 할 일(요청-to-app)**: 운영 읽기 경로 `apps/web/src/app/kids/_data/today-book-server.ts:34`(`loadTodayBookShelf`)에 `isReadableRelease(bundleRelease(row.elements), releaseEnvFromProcess())` 거르기를 넣는다. 이 경로는 앱 세션 소유라 어드민 세션은 고치지 않는다. 넣기 전에는 `release:'dev'` 꾸러미를 `approved` 로 올리지 않는다.

### 5. 견본 꾸러미

`apps/web/src/lib/play-factory/__fixtures__/handoff/` — 개발 DB `play_book_bundles` revision 2(draft)에서 뽑았다. 회귀: `__tests__/handoff-fixtures.test.ts`.

| 파일 | 책 | bookId | 고리 · 확인 |
| --- | --- | --- | --- |
| `find-count.json` | How Many? | 5a487be3-9e43-4535-9898-d63e8ad68a01 | find_count · tap_count (정답 5) |
| `sort-pattern.json` | Cube Cat, Cone Cat | 370bacbe-e4b2-4ba4-8bf7-844ca0b72a94 | sort_pattern · drag_group (정답 group `point`) |
| `compare-order.json` | Sleepy Mr Sloth | 0793464b-8211-455e-963f-045fc98ce301 | compare_order · side_by_side (정답 `tree`) |

- 최상위 `_handoff` 는 견본 설명(실제 꾸러미에는 없다). `editors`·`producer` 계정 id 는 뺐다.
- `guide.voice` 는 wav 가 실제 있는 것만 넣었다. How Many? 는 `pipOpen` 소리가 없어 빠졌다(`_handoff.voiceMissing`).
- 견본 `page_notes` 는 AI 확정(`confirmed_kind: 'ai_review'`)이라 운영 관문은 통과하지 못한다 — 개발 발행 전용.

## 요청 (앱 세션이 적는다)

| 날짜 | 요청 | 이유 | 상태 |
| --- | --- | --- | --- |
| 2026-12-15 | 이끎 소리 — 색인(id 규칙) 기준 Gappu Can't Dance 1·Let's Count Legs 2·Angry Akku 2·The Mango Tree 3·Hugs in the City 3클립 없음. 그리고 `guide.voice` 칸이 11권 모두 비어 있음 | 앱은 판 1 §3 id 규칙으로 색인에서 찾아 쓰는 중 — 없는 순간은 글자만 | |
| 2026-12-15 | 이끎 책 낭독(`narration`)·쪽 글(`page_words`) — 11권 0 | 운영에서 섬 1~2 아이에게 열리지 않음(개발 발행은 「소리 없음」·삽화 alt 를 쪽 글로) | |
| 2026-12-15 | 수 낱말 클립 one~ten | 눌러 세기에서 누를 때마다 수 소리(지금은 화면 수만) | |
| 2026-12-15 | 낭독·이끎 소리 항목에 `sha256`(파일 바이트) 칸 | 앱이 받은 클립을 해시로 대조해 어긋나면 「소리 없음」으로 다룸(B5·독립 검토 5) — 지금 계약에 칸이 없어 대조 불가 | |
| 2026-12-15 | (완료 알림) 요청-to-app `today-book-server` 개발 발행 거르기 | `readableBundleRows` 로 넣음 — 운영·테스트에서 release:'dev' 제외(테스트 포함) | 앱 완료 |
| | | | |

## 판 기록

| 판 | 날짜 | 더한 것 |
| --- | --- | --- |
| 1 | 2026-12-15 | 꾸러미 모양(guide·loop·page_notes), 판정 함수 위치(loop-check.ts), 이끎 소리 id 규칙, 개발 발행 표시(release), 견본 3권 |
