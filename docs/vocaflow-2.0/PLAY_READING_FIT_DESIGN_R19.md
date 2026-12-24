# 19차 읽기 적합도 설계 — 이름 제외 · 들으며 읽기 · 낱말 눌러 듣기 · 혼자 읽을 수 있어요

> 읽기 전용으로 준비한 설계 결정 문서다(코드 변경 없음 · 2026-12-24 · 브랜치 `feat/play-integration`). 구현은 **계약 판 14**(`PLAY_CONTRACT_HANDOFF.md`) 발행 뒤에 한다.
> 판 14 가 이 문서와 다르게 정하면 판 14 가 우선이고, 이 문서는 고친다.

## 0. 판 14 확인 결과와 근거

| 확인한 곳 | 결과 |
|---|---|
| `git log --all -- docs/vocaflow-2.0/PLAY_CONTRACT_HANDOFF.md` | 마지막 = `ade7870f8`(15차, `feat/play-method-admin`). 판 14 커밋 없음 |
| `git grep "판 14"`(모든 `refs/heads` · `refs/remotes`, `docs/vocaflow-2.0`) | 0건 |
| worktree `Vocaflow-play-{integration,method,method-admin,papercut}` 작업 파일(커밋 안 한 것 포함) | 0건(`play-method-admin` 미커밋 = `PLAY_FREQUENT_WORDS_PLAN.md` 수정 · `PLAY_KOREAN_SCREENS_TRIAGE.md` 새 파일뿐) |

**판 14 는 아직 없다.** 근거는 지금 코드(`feat/play-integration` HEAD) + 판 13 + 15차 어드민 기록(`ade7870f8` — `PLAY_ADMIN_PROGRESS.md` 15차 · `scripts/play/open-books/names-listen.mts` · `reviews/r15/names.md` · `reviews/r15/listen-threshold.md`, `git show` 로 읽음)이다.

15차의 사용자 결정 셋 — ① 이름은 모르는 낱말로 세지 않는다 ② 자주 쓰는 낱말 300 을 섬 3~5 에 넣는다 ③ 섬 4부터 낭독 있는 책은 「들으며 읽기」로 더 낮은 문턱에서 연다(권고 95%). 이 문서의 기능 1·2 는 ①·③을 앱에 옮기는 것이고, ②(코스 바꾸기)는 범위 밖이다. 다만 ②는 15차 문턱 셈의 전제다(§1).

## 1. 먼저 맞춰야 할 것 — 앱 셈과 15차 셈이 다르다

15차 표(들으며 읽기 95% 권고 · 다 46/라 38/바다 70 등)는 **앱 셈이 아닌 어드민 셈**으로 나왔다. 앱이 같은 문턱을 써도 같은 책이 열리지 않는다.

| 항목 | 앱 지금(`book-reads.ts` `bookCoverage` 233–239) | 15차 셈(`names-listen.mts`) |
|---|---|---|
| 낱말 나누기 | `knowledgeWords`(줄임꼴 풀기 · 굽은 따옴표) | 같음 |
| 기능어 | `FUNCTION_WORDS` 42개(209) — 분모에 두고 아는 것으로 | 같은 42개(FW42 사본) |
| 원형 | `-s`·`-es`·`-ies` 만(`bookWordBases` 224–230) | + 불규칙 표(said→say 등 120여) · `-ed` · `-ing` · `-ied` 「기본형 묶기」 |
| 이름 | 모르는 낱말로 셈 | 이름 1,298꼴을 아는 것으로(분모에는 남김) |
| 배운 낱말 | 마친 코스 낱말(`learnedWordsOf`) | 코스 차례 + 300(섬 3~5) |

→ 판 14 가 **묶기 규칙과 300 을 앱 셈에 넣는지** 정해야 한다(질문 Q1·Q2). 넣지 않으면 15차 표는 앱에서 재현되지 않는다(열리는 책이 더 적다). 묶기를 넣으면 `bookCoverage`·`readAloudFit`·`known-ratio.mjs` 세 곳을 함께 바꾸고 `read-aloud-ratio.test.mjs`·`read-aloud-fit.test.ts`의 일치 시험을 늘린다.

## 2. 기능 1 — 인물 이름을 모르는 낱말로 세지 않기

### 이름이 어디에 있나(지금 데이터)

| 출처 | 칸 | 계약 | 성격 |
|---|---|---|---|
| 미리 만나기 | `elements.premeet.names[]` | 판 3 §6 · `story-words.ts` `readPremeet` 163–180 | 「따로 소개하고 낱말 수에 넣지 않는다」 — 일부 책만 |
| 이끎 꾸러미 | `elements.guide.names` | 판 3 §9 | 섬 1~3 영어 검사에서만 뺌 · 「대문자 추측은 하지 않는다」 · 「앱은 읽지 않아도 된다」 |
| 낭독 연출표 | `elements.narration_v2.direction.characters[].name` | 판 2 §10 | 인물 셋까지 · 목소리 배정용(이름 = 연출 라벨일 수 있음) |
| 15차 판정 | `reviews/r15/names.json`(책 575권 전체 꼴 목록) | 계약 아님 | 대문자 + `shared_dictionary` 50,762꼴 + 코스·기능어 · 거르기 표 · 오분류 표본 30 중 2 |
| 앱 표시용 | `today-book-shelf.ts` `meetDisplayWord` 129–142 | — | 문장 가운데 대문자면 Pip 꼴로 **보이기만** |

15차 규칙은 사전(DB)이 있어야 돌아서 앱(아이 화면)에서 다시 계산할 수 없다. 또 15차는 Jack·Tom·Bear 처럼 **사전 철자와 같은 이름은 낱말로 남긴다**(`names.md` 「반대 한계」).

### 설계(권고)

- **정본 = 어드민이 책마다 정한 이름 목록**을 꾸러미에 싣고 앱은 읽기만 한다. 새 선택 칸 예: `elements.names = { schema: 'vocaflow/play-names@1', words: string[](소문자 앎 낱말), rule: 'r15' }`(이름·꼴은 판 14 가 정함 — Q3). 칸이 없으면 `premeet.names ∪ guide.names ∪ narration_v2.direction.characters[].name`(각각 `knowledgeWords` 로 나눔)을 쓴다. 앱은 대문자 추측을 하지 않는다(판 3 §9 와 같은 원칙 — 어드민·앱 비율이 갈리지 않게).
- 이름은 **분모에 남기고 아는 것으로** 센다(15차 「분모에는 남김」). `Pip's` 는 `knowledgeWords` 가 이미 `pip` 로 만든다.

| 바꿀 곳 | 지금 줄 | 바꿈 |
|---|---|---|
| `lib/play-content/book-names.ts`(새 · 순수) | — | `readBookNames(elements): string[]` — 위 순서로 읽고 소문자·중복 제거 |
| `lib/play-content/book-reads.ts` | `TodayBook` 61–92 · `bookCoverage` 233–239 · `rankAloud` 338–344 | `TodayBook.names?: string[]` 추가 · `bookCoverage` 가 `book.names` 를 known 에 더함(시그니처 유지) · `rankAloud` 가 names 전달 |
| `lib/play-content/read-aloud-fit.ts` | `readAloudFit` 46–57 · `readAloudChoice` 82–105 | `names` 인자(기본 빈 집합) — known 과 같게 셈 |
| `scripts/play/own-stories/known-ratio.mjs` | `knownRatio` 70–80 · `readAloudRatio` 91–98 | 같은 `names` 인자(한 글자도 같게 — 주석 25–29 의 약속) |
| `lib/play-content/today-book-shelf.ts` | `bundleToTodayBook` 101–118 · `meetDisplayWord` 129–142 | `names: readBookNames(e)` 싣기 · 표시 꼴은 names 에 있으면 대문자 시작 |
| `lib/play-content/more-books.ts` | `pickMoreBooks` 59–65 | `readAloudChoice(..., names)` |
| `lib/play-content/guide-shelf-fit.ts` | `GuideShelfBook` 15–21 · 43 | `names?` 추가 · 전달 |
| `lib/play-factory/book-ladder.ts` | `BookLadderOptions.ignore` 49–55 | 이미 있음 — 부르는 쪽이 names 를 넘김(사다리는 「새 낱말 수」라 빼는 것이 맞음) |
| `lib/play-factory/guide-words.ts` · `story-words.ts` | 27 · 59/94 | 이미 `guide.names` 로 뺌 — 바꾸지 않음(섬 1~3 범위 검사) |
| `lib/play-factory/band-stock-server.ts`·`read-aloud-words.ts` | 32–37 · 46–50 | 어드민 쪽 셈 — 판 14 가 이 셈도 names 를 쓰라 하면 `meaningLemmas` 앞에서 뺀다(어드민 세션 몫) |

- 화면 변화: 없음(고르기 결과만 바뀜 — 더 많은 책이 95%·98%에 듦). 미리 만나기의 이름 꼴 표시만 정본 목록을 따름.
- **DB/꾸러미**: 앱은 jsonb 칸 읽기만 — 마이그레이션 없음. `elements.names` 를 꾸러미에 **쓰는 것은 DB 데이터 쓰기**라 어드민 세션의 승인 경로(쓰기 전 사용자 승인)가 필요하다. ⚠ 승인 필요.
- 엣지: 이름이 기능어와 같은 철자(`May`·`Will`) — 기능어/낱말로 둔다(Q3에서 확정) · 이름 겸 사전 낱말(`Bear` 라는 곰) — 15차는 낱말로 남김 · 하이픈 이름 `Ghum-Ghum` → `ghum` 두 토큰 · 나라·언어 이름(India)은 15차가 이름으로 둠 · 칸이 깨졌으면 빈 목록(지금과 같은 셈).
- 시험: `book-names.test.ts`(새 — 칸 우선순위·깨진 칸·소유격) · `book-reads.test.ts`(이름 있는 책이 98%를 넘는 경계 · 분모 유지) · `read-aloud-fit.test.ts` + `scripts/play/own-stories/__tests__/read-aloud-ratio.test.mjs`(같은 입력 같은 비율 — names 포함) · `today-book-shelf.test.ts`(names 싣기 · `meetDisplayWord`) · `more-books.test.ts`·`guide-shelf-fit.test.ts`(names 전달) · `book-ladder.test.ts`(ignore 회귀).

## 3. 기능 2 — 섬 4부터 낭독 있는 책은 95%에서 「들으며 읽기」로 연다

### 지금

- `pickTodayBook`(290–325) 섬 4~6 은 아는 낱말 95%(`COVERAGE.today`, `motto.ts` 50) 이상 가장 높은 책을 `defaultModeForIsland`(27–29: 섬 3~4 같이 읽기 · 5~6 혼자 읽기)로 낸다. 95% 미만이면 가장 높은 책을 읽어 주기 + `levelShortage`.
- 오늘의 책 선반(`bundleToTodayBook` 72–86)은 **쪽마다 소리가 있어야만** 후보가 된다 — 즉 앱의 모든 오늘의 책은 이미 「낭독 있는 책」이다. 갈리는 것은 문장 단위 또렷한 벌(`page.voice` 가 쪽 글을 다 덮고 모든 문장에 `clear`)이 있는지다. 15차 「낭독 있는 책」 = `band-stock.ts` `narrationComplete`(70–72, 모든 문장 clear).
- 「한 권 더」(`more-books.ts` 63)는 섬 3 이상 98% 책만.

### 설계(권고 — 판 14 확정 전 출발값)

| 섬 | 아는 비율(§1 셈 · 이름 앎) | 낭독 조건 | 방식 | 표시 |
|---|---|---|---|---|
| 4~6 | ≥ 98% | — | 섬 기본(4 같이 · 5~6 혼자) | 기능 4 「혼자 읽을 수 있어요」 |
| 4~6 | 95% ≤ x < 98% | 모든 문장 clear | **들으며 읽기**(새) | 모르는 낱말 눌러 듣기(기능 3) |
| 4~6 | 95% ≤ x < 98% | 문장 clear 없음 | 지금처럼 섬 기본 | — |
| 4~6 | < 95% | — | 지금처럼 읽어 주기 + 부족 표시 | — |
| 1~3 | 지금 그대로 | | | |

- 문턱 정본: `motto.ts` `COVERAGE` 에 `listenRead: 0.95`, 시작 섬 `LISTEN_READ_FROM_ISLAND = 4` 를 둔다(15차 권고 95% · 바다 여유 3 으로 빠듯 — 판 14 값으로 교체). 하드코딩 숫자를 화면에 보이지 않는다(I5).
- 「들으며 읽기」 = 이야기/또렷한 벌을 문장마다 이어 들으며 불 켜진 글을 따라 보는 방식. 글을 숨기지 않는다(듣기 `listen` 의 그림만 보기와 다름). 모르는 낱말만 따로 눌러 들을 수 있다(기능 3).

| 바꿀 곳 | 지금 줄 | 바꿈 |
|---|---|---|
| `book-reads.ts` | `TodayBookMode` 17 · `MODE_RANK` 24 · `easierModes` 32–34 · `storedBookMode` 40–43 · `pickTodayBook` 318–324 · `TodayBookPick` 241–257 | 방식 `'listenRead'` 추가(쉬운 순 aloud < listenRead < together < alone) · 섬 ≥4 고르기를 표대로 · `TodayBook.clearComplete?: boolean`(문장 clear 다 있음) · 저장은 `aloud`(도움 받아 함 — DB CHECK 그대로) |
| `today-book-shelf.ts` | 72–86 | `clearComplete` 계산(쪽마다 `voice` 완전 + 모든 문장 `clear`) |
| `reading-amount.ts` | `ReadWay` 14 · `clampWay` 115–118 · `wayOf` 121 | listenRead 의 `way` — 권고 `'together'`(낱말로 셈 · 혼자 근거 아님 · DB CHECK 안의 값). 새 값 `'listen_read'` 는 CHECK 변경 = ⚠ 마이그레이션 승인 필요(Q6) |
| `more-books.ts` | 59–70 | 섬 ≥4 에서 95~98% + clearComplete 책도 「한 권 더」 후보로 할지(Q5) |
| `components/kids/guide/TodayBookReader.tsx` | 41–63(47: aloud→listen 매핑) | listenRead → 읽기 화면 새 방식 전달 |
| `components/kids/guide/GuideBookReader.tsx` | 방식 표 81–84 · 고르기 135–139 · 글 그리기 643–655 | 「들으며 읽기」 방식: 처음 듣기 = 문장 이어 듣기(`clips(false)`) · 글은 늘 보임 · 불빛 = 지금 `lit` |
| `components/kids/PlayTodayBook.tsx` | 177–180(종이) · 197(옛) | 종이: listenRead 는 `PaperTodayReader`(이미 문장 이어 읽기 + 불빛)로, 옛: `TodayBookReader` |
| `components/kids/papercut/PaperTodayReader.tsx` | 104–113 | 문장 단추 안 낱말을 기능 3 단추로 쪼갬(§4) |
| `lib/analytics/events.ts` | 36 | 진입 이벤트(D2) — `kids_action` `read_aloud_open` + activity `read-alone` 를 그대로 쓰거나 activity `listen-read` 를 닫힌 열거에 추가(D3) |

- 학습 상호작용 원칙: 들으며 읽기는 「듣기만」이 아니라 불 켜진 글을 따라가며 모르는 낱말을 골라 누르는 판단이 있다. 숙달 산입·채점 없음(누름은 도움 기록만). 책 끝 질문 셋은 그대로(정해 둔 정답만).
- 엣지: 섬 4 에서 98% 책과 95~98% 책이 함께 있으면 98% 먼저(혼자 근거가 되는 책) · 오늘 고른 책이 다음 날 98%가 되면 다시 고를 때 방식이 바뀜(기록은 그날 방식) · 이야기 벌 없음 → clear 로 이어 듣기(§25 한 책 한 목소리) · 클립 해시 실패 문장 → 그 문장만 소리 없음, 이어 듣기는 쪽 소리로 대신(`pageClips` 41–47 규칙) · 섬 4 에서 같이 읽기(쉬운 쪽)로 바꾸기 허용 범위(`easierModes`).
- 시험: `book-reads.test.ts`(섬 3/4 경계 · 97.9%/98% · 95% 경계 · clear 없음 → 섬 기본 · 저장 방식 aloud) · `today-book-shelf.test.ts`(clearComplete) · `reading-amount` 시험(way) · `more-books.test.ts` · `guide-reader.test.tsx`/`guide-reader-two-voice.test.tsx`(새 방식: 글 보임 · 이어 듣기 클립 차례) · `paper-today-steps.test.tsx`(listenRead → PaperTodayReader).

## 4. 기능 3 — 모르는 낱말을 눌러 들어 보기

### 지금

- 옛 읽기 화면은 혼자 읽기에서만 낱말이 단추(`GuideBookReader` 652–655). 누르면 `tapText`(395–416) — 낱말 소리가 아니라 **그 문장의 clear 클립**을 다시 듣고, 혼자 읽기면 `onHelp` → 같이 읽기로 내림(`TodayBookReader` 49–53).
- 같이 읽기·듣기에서는 문장 전체가 한 단추(644–650) — 낱말을 따로 누를 수 없다. 종이 읽기(`PaperTodayReader` 104–113, `PaperBook` 19·76–77)도 문장 단추뿐.
- 낱말 클립 자리: 판 3 §7 `word/<w>` · `word/<w>@<bookId>`, 앱 `voice.ts` `wordClipSrc` 25–27(색인 `word` 맵). **지금 색인에 `word` 맵이 없다** — integration 의 `voice-g1.json` 키 = revision·provider·model·swap·cheers·clips, main 작업 사본도 `clips` 164개가 expansion 88·guide 76 뿐. 미리 만나기 Pip 등이 「낱말 클립 없어 point_only」(진행 기록 228·298)인 것과 같은 상태.
- 코스 낱말 소리: `KidsWord.audio`(`contracts.ts` 7) — 이미 배운 낱말이라 「모르는 낱말」에는 대부분 없다(섬 4~5 코스에서 나중에 배울 낱말만 해당).

### 설계(권고)

- 고를 때 서버가 **이 아이에게 모르는 낱말**을 셈해 `TodayBookPick.unknownWords: string[]`(앎 낱말 소문자 · 이름·기능어 42 제외 · 같은 셈)으로 보낸다. 정답 정보가 아니라 노출 문제 없음. 15차 실측: 지금 낭독 69권 · 95% 에서 한 권에 중앙 3 · p90 4 · 최대 5 낱말(575권 가정이면 6·20·38).
- 읽기 화면은 그 낱말만 따로 단추로 그린다(점선 밑줄 + 작은 귀 기호 — 색만으로 표시하지 않음 · 단추 높이 44px 이상, 아이 조작 64px 권장 · `aria-label="<낱말> 들어 보기"` · 키보드 Tab 차례 = 글 순서). 문장 다시 듣기는 따로 둔 귀 단추로(단추 안 단추 금지 — 지금 644–650 구조를 쪼갬).
- 소리 고르기 차례: ① `word/<w>@<bookId>` ② `word/<w>` ③ 그 낱말의 코스 `KidsWord.audio` ④ 없으면 **그 문장 clear 클립**을 틀고 낱말에 불(지금 동작 — 소리 실패로 막지 않음). 기기 내장 음성(TTS)으로 대신하지 않는다(판 2 §12 원칙).
- 기록: 들으며 읽기·같이 읽기에서 누름은 도움 기록만(숙달·「스스로」 근거에 넣지 않음). 혼자 읽기(98% 책)에서 누르면 지금처럼 같이 읽기로 내릴지 — Q8.

| 바꿀 곳 | 지금 줄 | 바꿈 |
|---|---|---|
| `book-reads.ts` | `TodayBookPick` 241–257 · `bookCoverage` 233–239 | `unknownBookWords(book, learned)`(순수 · 셈 공유) · pick 에 `unknownWords` |
| `lib/play-content/voice.ts` | 25–27 | `bookWordClip(word, bookId, courseAudio?)` — 위 ①~③ 차례 |
| `GuideBookReader.tsx` | 208(`wordClips`) · 395–416 · 643–655 | 모르는 낱말 단추 · 낱말 클립 재생(지금 `sequence(..., 'word')` 236–264 재사용) |
| `PaperTodayReader.tsx` · `PaperBook.tsx` | 104–113 · 19·76–77 | `PaperBookSentence.tokens[]` 에 `onPress?` 추가(낱말 단추) |
| `lib/analytics/events.ts` | 36 | 상호작용 이벤트 — 기존 `read_aloud_replay` 재사용 또는 `word_listen` 추가(닫힌 열거) |

- **꾸러미/소리**: 낱말 클립을 만들려면 어드민 음성 요청(TTS 하루 몫)과 publish 가 필요하다. 클립을 `voice-g1.json` `word` 맵(전역)에 둘지 꾸러미(`elements.word_clips`, 해시 포함 — narration 과 같은 방식)에 둘지가 Q9. 꾸러미 쓰기·Storage 올리기 = ⚠ 승인 경로. 앱 코드는 클립 0개에서도 ④로 동작하므로 **클립 없이 먼저 통합 가능**.
- 다른 선택지: `scripts/kids/voice/align/align.mjs`(낱말 시각 맞춤, 두 방법 일치 줄만)로 clear 클립 안의 낱말 구간을 꾸러미에 실으면 새 TTS 없이 그 구간만 틀 수 있다(`sentences[].clear.words?[{start,end}]` 같은 칸 — Q9).
- 엣지: 같은 낱말 여러 번 → 모두 단추(첫 자리만 아님) · 줄임꼴 `don't` 의 `not` 이 모를 때 겉 낱말 단추 하나로 · 이름은 단추 아님 · 소리 재생 중 다른 낱말 누름 → 앞 소리 끊고 새 소리(`interrupt` 218–234) · 클립 해시 불일치 → 없는 것으로(④).
- 시험: `book-reads.test.ts`(`unknownBookWords` — 이름·기능어·원형) · `voice` 시험(①~④ 차례) · `guide-reader-words.test.tsx`(모르는 낱말만 단추 · aria-label · Tab 차례 · 문장 귀 단추 분리) · `paper-today-reader.test.tsx`(낱말 단추 → 낱말 클립, 없으면 문장 clear) · `guide-clips.test.ts`.

## 5. 기능 4 — 98% 책에 「혼자 읽을 수 있어요」

### 지금

- `TodayBookPick.independentEligible`(247 · 312·324 · more-books 69)은 계산만 되고 **아이 화면 어디에도 안 보인다**. 조건이 `mode === 'alone'`(섬 5~6)이라 섬 4(기본 같이 읽기)는 98%여도 거짓.
- 혼자 읽은 책 근거 = `isIndependentRead`(190–194): 혼자 읽기로 끝 + 고를 때 98% + 첫 응답 3개 중 2.

### 설계(권고)

- 표시 조건 = 「이 책을 혼자 읽기로 끝내면 근거가 될 수 있다」: 섬 ≥ 4(판 14 Q10) · `coverage ≥ COVERAGE.independent`(0.98 · `motto.ts` 50 정본) · §1 셈(이름 앎). 섬 4 의 98% 책은 기본 방식을 혼자 읽기로 올릴지(Q10 — 구간 다 「같이 읽기에서 혼자 읽기로」 `stages.ts` 35).
- 표시 자리(아이 화면): 종이 오늘의 책 입구(`PlayTodayBook.tsx` 163–167 `pt-entry` — 지금 「Today's book」 꼬리표 옆) · 한 권 더 표지(`PlayMoreBooks.tsx` 35–38 종이 · 50–55 옛) · 읽기 첫 쪽 위 한 번. 이끎 책장(`GuideHomeShelf`)은 이끎 책에 같은 셈이 없어 제외(Q11).
- 모양(PLAY_VISUAL_STYLE §3·§5): 종이 스티커 리본 한 줄 — `BookOpen` 기호 + 한국어 「혼자 읽을 수 있어요」(굵게 · `break-keep`) — 색만으로 뜻을 전하지 않음. 단추 안 장식이므로 접근 이름에 더함(`aria-label="오늘의 책 <제목> 읽기 · 혼자 읽을 수 있어요"`). 숫자(98%)는 아이에게 보이지 않는다(I5 — 수치 상수 노출 금지). 움직임은 붙는 순간 한 번(줄인 움직임에서는 페이드만).
- 기록·근거는 바꾸지 않음 — 표시는 약속이 아니라 안내다(혼자 읽기 중 도움 받으면 근거 아님 — 지금 규칙).

| 바꿀 곳 | 지금 줄 | 바꿈 |
|---|---|---|
| `book-reads.ts` | 312 · 324 | `independentEligible` 조건을 Q10 결정대로(섬 4 포함 여부) |
| `more-books.ts` | 69 | 같은 조건 |
| `components/kids/PlayTodayBook.tsx` | 163–167 · 189–192 | 리본 표시 · 접근 이름 |
| `components/kids/PlayMoreBooks.tsx` | 35–38 · 50–55 · `labelOf` | 리본 · 접근 이름 |
| papercut CSS(`components/kids/papercut/*.css`) | — | 리본 스타일(토큰 색 · 모션 토큰 `--dur-*`) |

- 엣지: 오늘 이미 읽은 책(다시 읽기)에는 표시 안 함 · 고른 뒤 같은 날 코스를 더 마쳐 98%가 되어도 그날 표시는 고를 때 값 · 이름 목록이 늦게 들어오면 같은 책이 97%→98%로 바뀔 수 있음(고르는 때 값만 씀).
- 시험: `book-reads.test.ts`·`more-books.test.ts`(섬 3/4 경계 · 97.99%/98%) · `paper-today-steps.test.tsx`·`play-once-more.test.tsx`(리본 · aria-label · 98% 미만 없음) · AI 스타일 점검 `node scripts/design/ai-slop-scan.mjs --changed`.

## 6. 실제 앱 걷기(검증 계획)

- 아이: 섬 4 이상 검사 아이(지금 없음 — 다 `eae65f0b…` 는 섬 1, 가 `5146a57f…` 는 유닛 1). 기능 2·4는 섬 4 아이가 있어야 실제 화면으로 볼 수 있으므로, 검사 아이를 섬 4로 올리는 기록 쓰기를 판 14 확인 뒤 따로 승인받는다(SQL·되돌리기 먼저). 기능 1·3은 다·가로도 걷는다. 하루 당기기는 `scripts/play/walk-days/` 의 기존 승인 범위에서만 · 도구 `walk-book.mjs`·`walk-day.mjs`.
- 걷기 순서: ① 홈 오늘의 책 입구 — 98% 책이면 리본, 95~98% + clear 책이면 「들으며 읽기」로 열림 ② 들으며 읽기 — 문장 이어 듣기·불빛 · 모르는 낱말만 단추(Tab 으로 닿음) · 눌러 소리(클립 0개면 문장 clear) ③ 질문 셋 → 저장 방식 aloud · way 값 확인 ④ 한 권 더 표지 리본 ⑤ 이름 많은 책(예: 15차 상위 Anansi·Thabi 책)이 이름 제외 뒤 고르기에 드는지 — 고를 때 `coverage` 를 서버 로그가 아닌 시험 고정값으로 대조.
- 종이(papercut)와 옛 화면 둘 다 1180×820 가로(PLAY 대상 화면)에서.

## 7. 판 14 가 답해야 할 질문

| # | 질문 | 이 문서의 권고 |
|---|---|---|
| Q1 | 앱 적합도 셈에 15차 「기본형 묶기」(불규칙·-ed·-ing)를 넣나? 넣으면 어드민 `known-ratio.mjs` 와 같은 표를 계약에 둘 것 | 넣음 — 안 넣으면 15차 문턱 표가 앱에서 재현 안 됨 |
| Q2 | 자주 쓰는 낱말 300 이 코스(섬 3~5)에 들어가는 판·시점 — 그 전 앱 문턱은 무엇 기준인가 | 300 반영 전엔 문턱 그대로 두고 열린 책 수 차이를 기록 |
| Q3 | 책마다 이름 목록 칸(이름·schema·소문자 여부·rule 버전) · 없을 때 premeet.names/guide.names/연출표 인물 대체 허용 여부 · 이름=사전 낱말(Bear)·기능어 철자(May) 처리 | 새 칸 `elements.names` · 대체 허용 · 사전 철자 이름은 낱말 |
| Q4 | 들으며 읽기 문턱 값(95%?)과 시작 섬(4?) · 셈 = 혼자 읽기 셈(기능어 42 분모)인가 | 95% · 섬 4 · 혼자 읽기 셈 |
| Q5 | 「낭독 있는 책」 = 모든 문장 clear(`narrationComplete`)인가, 쪽 소리(옛 narration)도 되나 · 한 권 더에도 들으며 읽기 책을 내나 | 모든 문장 clear · 한 권 더는 98% 그대로 |
| Q6 | 들으며 읽기의 기록: `mode`(aloud) · `way`(together? 새 값?) · 읽은 낱말 셈 포함 여부 | aloud + way together(DB 변경 없음) |
| Q7 | 섬 4~6 95~98% 책 중 clear 없는 책의 방식(지금 섬 기본 유지?) | 유지 |
| Q8 | 혼자 읽기(98%)에서 모르는 낱말을 누르면 근거를 잃나(지금은 같이 읽기로 내림) | 지금 규칙 유지 |
| Q9 | 낱말 클립 자리 — 전역 `voice-g1.json` `word` 맵인가 꾸러미 칸(해시 포함)인가 · 어떤 낱말 집합을 만드나(책의 코스 밖 낱말 전부?) · 낱말 시각 맞춤 구간 칸을 둘 것인가 | 꾸러미 칸(`@bookId` 클립 · sha256) · 들으며 읽기 책의 코스 밖 낱말 |
| Q10 | 「혼자 읽을 수 있어요」 섬 범위 · 섬 4 98% 책의 기본 방식을 혼자 읽기로 올리나 | 섬 4~6 · 올림 |
| Q11 | 이끎 책장·열린 바다 선반에도 표시·이름 제외를 거나 | 이번엔 오늘의 책·한 권 더만 |

## 8. 승인·차례 요약

- 앱 코드만으로 끝나는 것: 이름 칸 읽기(칸 없을 때 대체 출처) · 들으며 읽기 고르기·화면 · 낱말 단추(클립 없으면 문장 clear) · 리본. **DB 마이그레이션 없음**(way 새 값을 고르면 예외 — ⚠ CHECK 변경 승인).
- 어드민 세션 몫(⚠ 데이터 쓰기 승인 경로): 꾸러미 `elements.names` 채우기 · 낱말 클립 음성 요청·publish · (Q1) `known-ratio.mjs` 묶기.
- 권하는 구현 차례(판 14 뒤): 기능 1(셈 공유 기반) → 기능 4(표시만) → 기능 2(고르기+화면) → 기능 3(단추 · 클립 들어오면 자동으로 낱말 소리).
