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

## 판 14 반영 구현 계획(20차)

> 2026-12-24 · 계획만(코드·DB 변경 없음). 근거 = 계약 판 14 §33~36(`6616df16a:docs/vocaflow-2.0/PLAY_CONTRACT_HANDOFF.md`, 브랜치 `feat/play-method-admin`) + 같은 커밋의 `read-aloud-words.ts`·`band-stock.ts`·`band-stock-server.ts`·`listen-read-v14.test.ts` + 통합 가지 `4b1a0bf07` 코드. 위 §1~§8 의 권고 가운데 판 14 와 다른 것은 이 절이 우선이다.

### A. 합치기 선행

- 통합 가지(`4b1a0bf07`)와 `6616df16a` 의 공통 조상 = `a74dffb7b`(앞선 합침 `2686dd520`). 관리 가지 쪽 9커밋 · 143파일이고, 앱 코드는 `lib/play-factory/` 의 `band-stock.ts` · `band-stock-server.ts` · `read-aloud-words.ts` · `play-license.ts` · 시험 2(`listen-read-v14.test.ts` · `band-stock-server-rights.test.ts`)뿐이다. 나머지는 `scripts/play/**` · `docs/vocaflow-2.0/**`.
- 두 쪽이 다 고친 파일 = `apps/web/src/lib/play-factory/read-aloud-words.ts`(통합 쪽은 `knowledgeWords` 가져오기 몇 줄 · 관리 쪽은 끝에 `listenReadChoice` 31줄 — 다른 자리) · `scripts/play/own-stories/build-unit-fit.mts`. `git merge-tree --write-tree HEAD 6616df16a` 결과 **충돌 없음**(트리 id 만 나옴).
- **권장안 = 전체 병합** `git merge --no-ff 6616df16a`(메시지 예 `merge: feat/play-method-admin(6616df16a) — 계약 판 14 · listenReadChoice · nameWords`). 이유: ① 앞선 합침도 가지 통째였다(`2686dd520` · `78472b2f6`) ② 파일만 가져오면(`git checkout 6616df16a -- <path>`) 계약 문서(판 14)·`names-v14.json`·`play-license.ts`(`openBookRightsOk` 한 줄)가 빠지고, 다음 합침 때 같은 파일이 두 번 바뀐 꼴이 된다 ③ 충돌 0. 병합 직후 `pnpm --filter web test:play` 로 `listen-read-v14.test.ts` 와 통합 쪽 `word-tokens` 시험이 함께 통과하는지 먼저 본다.
- 주의: 통합 작업 공간에 다른 세션의 미커밋 파일(`output/claude-team/**` · `scripts/audit/*.result.json`)이 있다. 병합이 바꾸는 경로와 겹치지 않으나, 병합 전 `git status` 로 겹침 0 을 다시 확인하고 그 파일들은 건드리지 않는다.

### B. 판 14 가 답한 질문 ↔ §7 대조

| §7 | 판 14 의 답 | 상태 | 이 문서 권고와 다른 점 |
|---|---|---|---|
| Q1 묶기 규칙 | 앱 판정은 `listenReadChoice(lemmas: meaningLemmas …)` — 원형은 `lemmaOf` 규칙만(-s·-es·-ies·'s · 불규칙·-ed·-ing 없음) | 답함 | 15차 「기본형 묶기」는 앱에 넣지 않음 → 15차 표(다 46 · 라 38 …)는 앱에서 그대로 재현되지 않는다(차이는 걷기에서 기록) |
| Q2 300 시점 | 커리큘럼 판이 정함 · 그 전 꾸러미 칸 변경 없음(§36) | 답함 | 같음 |
| Q3 이름 칸 | 새 칸 없음 — 판 3 칸 `elements.premeet.names` 값 채우기(§34) · 칸 없거나 비면 이름 없음 · 판정 규칙 §33(사전 낱말이면 이름 아님 → Bear 는 낱말) | 답함 | `elements.names` 새 칸 · `guide.names`/연출표 인물 대체는 **쓰지 않음** |
| Q4 문턱·시작 섬·셈 | 0.95 / 0.98 / 섬 4 · 셈 = 뜻 낱말 원형(기능어 39 뺌 · 고유 낱말 기준) | 답함 | 「혼자 읽기 셈(기능어 42 분모 · 토큰)」이 아님 → 아래 N1 |
| Q5 낭독 있는 책 · 한 권 더 | 낭독 = `hasClear`(또렷한 벌이 모든 문장에) | 반만 | 한 권 더는 답 없음 → N4 |
| Q6 기록 way/mode | 답 없음 | 남음 | 권고 그대로(아래 D) |
| Q7 95~98% · clear 없음 | `mode: null` = 열지 않음(다른 구간 대체 금지) | 답함 | 「섬 기본 유지」가 아니라 열지 않는다 |
| Q8 혼자 읽기 중 누르면 | 답 없음 | 남음 | 지금 규칙(같이 읽기로 내림) 유지 |
| Q9 낱말 클립 자리 | 클립 이름 `word/<w>@<bookId>` · 없으면 **문장 클립**(§35) | 반만 | 자리(전역 색인 vs 꾸러미 해시)·만들 낱말 집합은 답 없음 · `word/<w>`·코스 소리 단계는 계약에 없어 쓰지 않음 |
| Q10 섬 범위 · 섬 4 기본 방식 | `solo` 는 섬 4부터 | 반만 | 섬 4 를 혼자 읽기 근거로 저장할지는 답 없음 → N3 |
| Q11 이끎 책장·바다 | 답 없음 | 남음 | 이번엔 오늘의 책·한 권 더만 |

**새로 생긴 남은 질문**(판 15 또는 사용자 결정 · 20차는 권고안으로 진행):

- **N1 비율 둘** — 판정 비율(`listenReadChoice.ratio`, 고유 뜻 낱말)과 기록 비율(`bookCoverage`, 토큰 · 기능어 42 분모 · `play_book_reads.coverage`)이 다르다. `isIndependentRead`(book-reads.ts 190–194)는 기록 비율 ≥ 0.98 을 본다 → 리본을 보인 책이 근거가 안 될 수 있다. 권고: 섬 4+ 에서 고른 책은 **기록 비율 자리에 판정 비율을 보낸다**(앱 `coverage` 값만 — RPC `p_coverage` 는 0~1 검사뿐이라 DB 변경 없음). 섬 1~3 은 `bookCoverage` 그대로. 계약 §33 「셈 모두 같다」에 따라 `bookCoverage` 에도 이름을 아는 낱말로 더한다.
- **N2 섬 4+ 에 맞는 책이 없을 때** — 지금은 가장 높은 책을 읽어 주기 + `levelShortage`(book-reads.ts 318–324). 판 14 §35 「그 밖 null(열지 않음)」. 권고: 섬 4+ 는 `solo`·`listen_read` 책만 내고 없으면 `null`(오늘의 책 자리 비움 — 구간 가·나와 같은 처리). 부족은 어드민 재고 패널이 보인다.
- **N3 섬 4 의 혼자 읽기 근거** — 서버 함수 `play_record_book_read`(최신 `scripts/db/play-method-round17/a-book-read-curly-apostrophe.up.sql` 103–105)가 섬 3~4 기본을 `together` 로 두고 그보다 어려운 방식을 내린다(앱 `clampWay` reading-amount.ts 115–118 · `storedBookMode` book-reads.ts 40–43 도 같은 규칙). 섬 4 `solo` 를 `alone` 근거로 저장하려면 **함수 본문 변경 = ⚠ DB 승인 필요**. 승인 전 20차: 섬 4 `solo` 는 혼자 읽기 화면으로 열되 기록은 `together`/`aloud`(근거 아님), `independentEligible` 거짓.
- **N4 한 권 더** — 섬 4+ 에서 `listen_read` 책을 「한 권 더」에 낼지. 권고: 20차는 `solo` 만(지금 98% 규칙과 같은 뜻) — 판정 함수만 `listenReadChoice` 로 바꾼다.

### C. 바뀔 함수와 화면(파일:줄은 `4b1a0bf07` 기준)

**셈 · 고르기(순수 함수 · 서버)**

| 파일:줄 | 지금 | 바뀜 |
|---|---|---|
| (병합) `lib/play-factory/read-aloud-words.ts` | `meaningLemmas` · `meaningKnownRatio` 만 | `listenReadChoice` · 상수 셋이 들어옴(고치지 않음 — 정본) |
| `lib/play-content/listen-read.ts`(새 · 순수) | — | `bookListenRead(book, learned, island)` = `listenReadChoice({ lemmas: meaningLemmas(쪽 글), known: learned 와 그 lemmaOf 원형, premeet: book.premeet, names: book.names, island, hasClear: book.clearComplete })` · `pressTokens(text, pressWords)` = 쪽 글 겉 낱말마다 `knowledgeWords`→`lemmaOf` 가 `pressWords` 에 드는지(줄임꼴 `don't` 의 `not` 이 들면 겉 낱말 하나를 단추로) |
| `lib/play-content/book-reads.ts` 61–92 `TodayBook` | 이름·문장 clear 정보 없음 | `names?: string[]`(소문자) · `clearComplete?: boolean` |
| `book-reads.ts` 241–257 `TodayBookPick` | `mode` · `independentEligible` · `aloudFit` · `meet` | `reading?: 'solo' / 'listen_read'` · `pressWords?: string[]`(정답 아님 — `withoutAnswers` 125 를 그대로 통과) |
| `book-reads.ts` 233–239 `bookCoverage` | 배운 낱말만 known | 인자 `names: readonly string[] = []` 를 known 에 더함(분모 그대로 · 기본값으로 호출 호환) |
| `book-reads.ts` 318–324 `pickTodayBook` 섬 4+ 갈래 | 95% 이상 최고 책을 섬 기본 방식 · 미달은 읽어 주기 + 부족 | 같은 구간(`stageOf`) 읽지 않은 책마다 `bookListenRead` → `solo` 먼저(비율 높은 순 → id), 없으면 `listen_read`(비율 순), 없으면 `null`(N2). `solo` → `mode: 'alone'`(섬 4 는 기록 때 서버가 내림 — N3) · `listen_read` → `mode: 'together'` + `reading: 'listen_read'` · `coverage` = 판정 비율(N1) · `independentEligible` = `solo` 이고 섬 ≥ 5(N3 승인 뒤 섬 4 포함) |
| `book-reads.ts` 27–29 `defaultModeForIsland` · 32–34 `easierModes` · 40–43 `storedBookMode` | 섬 3~4 together · 5~6 alone | **바꾸지 않음**(섬 1~3 · 서버 함수와 같은 규칙 유지) |
| `lib/play-content/today-book-shelf.ts` 89–90 · 101–118 `bundleToTodayBook` | `readPremeetSplit(e).words` 만 실음 | `names` = `premeetSplit.names`(`story-words.ts` `readPremeet` 163–180 이 이미 읽음)를 소문자·앞뒤 공백 뺌·중복 없이(`readAloudMaterial` 과 같은 규칙) · `clearComplete` = 모든 쪽에 `voice` 가 있고 모든 문장 `clear`(72–86 의 `clip()` 통과 값) |
| `lib/play-content/more-books.ts` 53–70 `pickMoreBooks` | 섬 3+ 는 `bookCoverage` ≥ 98% | 섬 4+ 는 `bookListenRead(...).mode === 'solo'` 만(N4) · `coverage`·`independentEligible` 은 `pickTodayBook` 와 같은 규칙 · 섬 1~3 그대로 |
| `app/kids/_data/today-book-actions.ts` 64–77 `recordTodayBookRead` | `coverage = bookCoverage(book, learned, now)` | 섬 4+ 책은 `bookListenRead(...).ratio`(N1) · 섬 1~3 은 `bookCoverage(book, learned, now, book.names)` · `way: mode` 그대로 |
| `lib/analytics/events.ts` 36 · 1029 | activity 닫힌 열거에 `listen-read` 없음 | `'listen-read'` 를 두 곳에 더함(D3) — 진입 `read_aloud_open` · 낱말 누름 `read_aloud_replay`(D2 같은 커밋) |

**화면**

| 파일:줄 | 지금 | 바뀜 |
|---|---|---|
| `components/kids/PlayTodayBook.tsx` 163–167(종이 입구) · 189–192(옛 입구) | 「Today’s book」 꼬리표 · `aria-label="오늘의 책 <제목> 읽기"` | `pick.reading === 'solo'` 이면 종이 리본 한 줄 — `BookOpen` 기호 + 「혼자 읽을 수 있어요」(`break-keep` · **숫자 없음** · 색만으로 뜻 전하지 않음) · 접근 이름 끝에 「 · 혼자 읽을 수 있어요」 · 다시 읽기에는 없음 |
| `PlayTodayBook.tsx` 177–179 | `mode === 'aloud'` 만 `PaperTodayReader` | `mode === 'aloud'` 또는 `reading === 'listen_read'` → `PaperTodayReader`(이어 읽기 + 불빛이 이미 있음) · `pressWords` 넘김 |
| `PlayTodayBook.tsx` 197 · `guide/TodayBookReader.tsx` 44–51 | `initial === 'aloud' ? 'listen' : initial` | `listen_read` 는 `todayMode: 'listen'`(처음 이어 듣기 · 글 보임 — `hideText` 466 은 그림 보기에서만) + 새 prop `pressWords` |
| `components/kids/papercut/PaperBook.tsx` 19 `PaperBookSentence` · 75–78 | 문장 하나 = 단추 하나(낱말은 `span`) | `tokens[]` 에 `press?: () => void` · 누를 낱말이 있는 문장은 단추로 감싸지 않고 `span` 으로 두고 ① 누를 낱말 = 단추(`pc-touch` · 높이·너비 44px 이상, 권장 64px · 점선 밑줄 + 작은 귀 기호 · `aria-label="<낱말> 들어 보기"`) ② 문장 끝 귀 단추 = 문장 다시 듣기(단추 안 단추 금지) · Tab 차례 = 글 순서 |
| `papercut/PaperTodayReader.tsx` 104–113 | `tokens: words(line.text)…` · 문장 누름 = clear 다시 듣기 | `pressTokens` 로 표시 · 낱말 누름 = `wordClipSrc('word/<w>@<bookId>')` 가 있으면 그 소리, 없으면 **그 문장 clear 클립**(`line.clear`)을 `run([{ url, index }])` 로 틀고 그 낱말에 불 · 이어 읽기 중 누르면 앞 소리 끊음(`ticket` 그대로) |
| `guide/GuideBookReader.tsx` 643–655 · 395–416 `tapText` | 혼자 읽기 = 낱말마다 단추(문장 clear) · 그 밖 = 문장 단추 | `pressWords` 가 오면 643–650 문장 단추를 `span` + 누를 낱말 단추 + 문장 귀 단추로 나눔 · 낱말 누름 = 위와 같은 소리 차례(`tapText` 에 낱말 클립 먼저) · 혼자 읽기 갈래(652–655)는 그대로(Q8) |
| `components/kids/PlayMoreBooks.tsx` 29 `labelOf` · 35–38 · 50–55 | 표지 · 제목 | `reading === 'solo'` 표지에 같은 리본 · 접근 이름 더함 |
| `papercut/paper-today-flow.css` · `paper-book.css` · `paper-meet.css` | — | 리본(토큰 색 · 붙는 순간 한 번 `--dur-*`, 줄인 움직임은 페이드만) · 누를 낱말 단추 모양 |

- 학습 화면 원칙: 들으며 읽기는 불 켜진 글을 따라가다 **모르는 낱말만 골라 누르는** 판단이 행동이다 — 설명 글 상자·안내 문단을 더하지 않는다(리본 한 줄이 유일한 새 글). 누름은 도움 기록뿐이고 숙달·채점에 넣지 않는다. 책 끝 질문 셋은 그대로.
- 바뀔 파일 수: 앱 **15** = 새 1(`listen-read.ts`) + lib·서버 5(`book-reads.ts` · `today-book-shelf.ts` · `more-books.ts` · `events.ts` · `today-book-actions.ts`) + 컴포넌트 6(`PlayTodayBook` · `PlayMoreBooks` · `TodayBookReader` · `GuideBookReader` · `PaperTodayReader` · `PaperBook`) + CSS 3. 시험은 E. 병합으로 들어오는 `lib/play-factory/*` 는 고치지 않는다.

### D. 저장 way/mode 매핑 — DB 변경 없음

| 읽기 | 앱 `mode`(보내는 `p_way`) | 서버가 저장하는 `way` | `mode` 칸 | 근거 |
|---|---|---|---|---|
| 섬 5~6 `solo` | `alone` | `alone` | `alone` | 섬 기본 alone → 내리지 않음(round17 103–105) |
| 섬 4 `solo` | `alone` | `together`(내림) | `aloud` | 섬 3~4 기본 together — 근거 아님(N3) |
| 섬 4~6 `listen_read` | `together` | `together` | `aloud` | CHECK `way IN ('alone','together','aloud','listen')`(`supabase/migrations/20261221100000_play_method_alignment.sql` 15) 안 · 낱말 수에 셈(`reading-amount.ts` 157) |
| 섬 1~3 | 지금 그대로 | | | |

- 새 way 값(`listen_read`)은 **쓰지 않는다** — 쓰려면 CHECK 와 함수의 `p_way` 검사(round17 42) 변경 = ⚠ 마이그레이션 승인. 지금 매핑으로 기록·읽은 양·보호자 네 칸이 모두 기존 의미 안에 든다(들으며 읽기 = 「도움 받아 함」).
- 기록 비율(`p_coverage`)만 N1 대로 바뀐다 — 함수는 0~1 검사(round17 45)만 하므로 DB 변경 없음.

### E. 시험 계획

**단위(vitest)**

- `lib/play-content/__tests__/listen-read.test.ts`(새): 이름은 아는 낱말(분모 유지 — `Pip` · `Pip's`) · 이름 목록 비었을 때 = 이름 없는 셈 · learned 복수꼴 원형 대조 · `hasClear` 거짓 95% → `null` · 98% 경계(0.9799 / 0.98) · 95% 경계 · 섬 3 → 늘 `null` · `pressTokens`(같은 낱말 여러 번 모두 · 줄임꼴 겉 낱말 하나 · 이름·기능어는 단추 아님 · 굽은 따옴표).
- `book-reads.test.ts`(늘림): 섬 4 에서 98% 책과 95% 책이 함께면 `solo` 먼저 · `listen_read` 의 `mode`='together' · `pressWords` · 맞는 책 없음 → `null`(N2) · 섬 3 결과 불변(회귀 고정값) · `bookCoverage` names 인자 · `independentEligible` 섬 4 거짓 / 섬 5 참 · `withoutAnswers` 가 `pressWords` 를 남김.
- `today-book-shelf.test.ts`(늘림): `premeet.names` → `names`(소문자·중복·공백) · 칸 없음 → 없음 · `clearComplete`(clear 하나 빠짐 → 거짓).
- `more-books.test.ts`(늘림): 섬 4+ 는 `solo` 만 · 섬 1~3 불변.
- `reading-amount.test.ts`(늘림): `clampWay('alone', 4)` = together · `clampWay('together', 5)` = together(매핑 표 고정).
- 병합으로 오는 `lib/play-factory/__tests__/listen-read-v14.test.ts` 는 그대로 통과.

**컴포넌트(vitest + Testing Library)**

- `components/kids/papercut/__tests__/paper-today-reader.test.tsx`: 누를 낱말만 단추 · `aria-label` · Tab 차례(글 순서 · 문장 귀 단추가 그 문장 뒤) · 단추 안 단추 없음 · 낱말 클립 없음 → 문장 clear 클립 · 있음 → 낱말 클립 · 이어 읽기 중 누름 → 앞 소리 끊김.
- `components/kids/guide/__tests__/guide-reader-words.test.tsx`: `pressWords` 있을 때 같은 사례 · 혼자 읽기 갈래 불변.
- `components/kids/__tests__/paper-today-steps.test.tsx`: `listen_read` → `PaperTodayReader` · `solo` 리본과 접근 이름 · 리본에 숫자 없음 · 다시 읽기에 리본 없음.
- `components/kids/__tests__/play-once-more.test.tsx`: 한 권 더 표지 리본.
- 이벤트: `read_aloud_open` + `listen-read` 가 닫힌 열거 검사(`events.ts` 1029)를 통과.

**묶음**: `pnpm --filter web test:play`(`vitest.play.config.ts` — kids · play-* · app/kids 포함) · `pnpm --filter web exec tsc --noEmit -p .` · `eslint <바뀐 파일>` · `node scripts/design/ai-slop-scan.mjs --changed`(리본·단추 CSS).

**실제 화면 걷기**

- 섬 4 이상 검사 아이가 없다(다 = 섬 1 · 가 = 유닛 1). 섬 4 아이를 만들거나 올리는 기록 쓰기는 **별도 DB 승인(SQL·되돌리기 먼저)** 이 필요하다 — 승인 전에는 들으며 읽기·리본을 단위·컴포넌트 시험으로만 본다.
- 승인 없이 걸을 수 있는 것: 다·가(섬 1)로 오늘의 책·한 권 더가 **바뀌지 않았는지**(섬 1~3 회귀) — 종이·옛 화면 둘 다 1180×820 가로.
- 승인 뒤: 섬 4 아이로 ① 입구 리본(98% 책) ② 95~98% + clear 책이 들으며 읽기로 열림 · 누를 낱말 Tab · 소리(클립 0개 → 문장 clear) ③ 질문 셋 뒤 `way`='together' · `mode`='aloud' · `coverage` 값 확인(읽기 조회).

### F. 위험 · 엣지

- **섬 1~3 은 바꾸지 않는다** — `listenReadChoice` 는 섬 3 이하에서 늘 `null` 이고, 앱도 섬 4+ 갈래(book-reads.ts 318–324 · more-books 섬 4+)만 바꾼다. `bookCoverage` 에 이름을 더하는 것만 섬 3 고르기에 닿는데, 이름 칸이 채워진 책에서만(§34 값 채우기는 어드민 발행 때) 결과가 바뀐다.
- **이름 목록이 비었을 때** — 칸 없음 · 빈 배열 · 문자열 아님 → 이름 없음(지금 셈과 같음). 꾸러미 값 채우기 전이라 첫 통합 때는 대부분 책이 비어 있다 → 리본·들으며 읽기 책 수가 15차 표보다 적다(정상 · 걷기 기록에 적는다).
- **hasClear 거짓** — 95~98% 책은 열지 않는다(Q7 답). 98% 이상은 `hasClear` 와 무관하게 `solo`. 클립 URL·초가 깨져 `clip()` 이 `null` 이면 `clearComplete` 거짓으로 떨어진다.
- **98% 와 95% 책이 함께** — `solo` 책 먼저(혼자 읽기 근거가 되는 쪽) · 같은 비율은 id 순. 같은 날 다시 고르면 같은 결과(고를 때 값만 씀 — 코스를 더 마쳐 비율이 올라도 그날 기록은 그날 방식).
- 원형 차이: 앱 `bookWordBases`(-s·-es·-ies)와 `lemmaOf`(+ `'s` · `NO_S_STRIP`)가 다르다 — 섬 4+ 는 `lemmaOf` 하나만 쓰고 known 쪽도 `lemmaOf` 를 거쳐 대조한다(`buses→buse` 같은 한계를 known 쪽 원형으로 맞춤).
- 기능어 목록이 둘(`play-content/read-aloud-fit.ts` · `play-factory/read-aloud-words.ts`, 같은 39)이다 — 새 코드는 `play-factory` 정본만 가져다 쓴다.
- 섬 4 `solo` 는 혼자 읽기로 열리지만 근거가 아니다(N3) — 리본 글은 「혼자 읽을 수 있어요」(가능 안내)라 약속과 어긋나지 않는다. 보호자 화면 근거 수는 섬 4 에서 늘지 않는다.

### G. 승인이 필요한 것

- ⚠ 섬 4 검사 아이 만들기/올리기(걷기용 기록 쓰기) — SQL·되돌리기 먼저.
- ⚠ 섬 4 `solo` 를 혼자 읽기 근거로 저장(N3) — `play_record_book_read` 본문 변경.
- ⚠ 새 way 값 `listen_read` 를 쓰기로 할 때만 — CHECK·함수 변경(권고는 쓰지 않음).
- 어드민 세션 몫(앱 20차 범위 밖 · 데이터 쓰기 승인 경로): 꾸러미 `premeet.names` 값 채우기 · 낱말 클립 `word/<w>@<bookId>` 만들기·올리기.
- 승인 없이 20차에서 끝나는 것: 병합 · 셈·고르기 · 들으며 읽기 화면 · 누를 낱말 단추(클립 없으면 문장 clear) · 리본 · 시험.

### H. 20차 결정 — 남은 질문(권고안 채택 · 2026-12-25)

| 질문 | 결정 | 까닭(한 줄) |
|---|---|---|
| Q6 기록 way/mode | 섬 4~6 `listen_read` = `way together` · `mode aloud`, `solo` = `alone`(섬 4 는 서버가 together 로 내림) | 기존 CHECK·함수 안에서 「도움 받아 함」 뜻 그대로라 DB 변경이 없다. |
| Q8 혼자 읽기 중 낱말 누르면 | 지금 규칙 유지(같이 읽기로 내림) | 혼자 읽기 근거(98%)는 도움 없이 읽은 기록이어야 하므로 누름은 도움으로 본다. |
| Q11 이끎 책장·바다 | 이번엔 오늘의 책·한 권 더만 | 이끎 책장·바다는 고르는 길이 달라 따로 대야 하고, 20차 수용 범위가 오늘의 책이다. |
| N1 비율 둘 | 섬 4+ 는 기록 `coverage` 에 판정 비율을 보낸다 · 섬 1~3 은 `bookCoverage`(+이름) | 리본을 보인 책과 기록 비율이 어긋나지 않게, 함수는 0~1 검사뿐이라 DB 변경 없음. |
| N2 섬 4+ 맞는 책 없음 | `null`(오늘의 책 자리 비움) | 판 14 §35 「그 밖 null」 — 맞지 않는 책을 읽어 주기로 내지 않는다(부족은 어드민 재고 패널). |
| N3 섬 4 혼자 읽기 근거 | 근거 아님(`independentEligible` 섬 5+ 만) · 함수 변경 안 함 | `play_record_book_read` 본문 변경은 DB 승인 사항이고 20차는 하지 않기로 했다. |
| N4 한 권 더 | 섬 4+ 는 `solo` 책만 | 한 권 더는 스스로 읽는 자유 독서라 98% 규칙과 뜻이 같다. |

- 이름 미리 만나기: 고른 책의 `premeet.names`(원래 글꼴)를 `pick.meetNames` 로 실어 책 앞에서 한 번 만난다 — 채점·기록 없음. 이름은 셈에서 아는 낱말이므로 책 앞에서 소리·글을 보여 준다.
- 리본 보이는 글: 사용자 지시(20차)대로 영어 「Read by myself」(lang="en") 한 줄 + BookOpen 기호 — 위 C 표의 「혼자 읽을 수 있어요」는 접근 이름 꼬리(「 · 혼자 읽을 수 있어요」)로 남긴다.
- 섬 4 검사 아이: 발행 목록(`colors-race-01-release` rev 1)에 섬이 소리 섬 하나(코스 155)뿐이라, 다를 섬 4 첫 유닛으로 옮기는 기록 SQL 은 쓸 수 없다(없는 코스 id 행은 앱이 기록 전체를 「확인 못 함」으로 돌린다). 대안 셋(섬 1 끝까지 · 글자 섬 꾸러미 발행 뒤 섬 2 · 섬 3·4 내용 제작)은 모두 별도 승인 — 진행 기록 참고.
