# Play 계약 넘김 — 어드민 세션 → 앱 세션

> 정본 경계: [PLAY_ADMIN_MASTER_DESIGN §5](./PLAY_ADMIN_MASTER_DESIGN.md). 이 문서는 **판 번호를 올리며 더하기만** 한다.
> 판 사이에 칸 이름·뜻을 바꾸거나 지우지 않는다. 꼭 바꿔야 하면 옛 칸을 한 판 동안 함께 둔다.
> 앱 세션은 계약 파일을 직접 고치지 않고 아래 「요청」 표에 적는다. 어드민 세션은 작업 시작과 물결 전환 때 그 표를 읽는다.

현재 판: **7** (판 7 = 2026-12-17 글 없는 그림책 `elements.wordless` · 판 1~6 칸은 그대로)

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

## 판 2 (2026-12-16 · 차례 3 책 낭독 두 벌)

판 1·3 칸은 하나도 바꾸지 않았다. 옛 `elements.narration`(쪽 단위 `{page,audio}`)도 그대로 둔다 — 아래 `elements.narration_v2` 는 **선택 칸**이고, 없으면 앱은 판 1 그대로 읽는다(회귀: `handoff-fixtures.test.ts` 「판 2」).

### 10. 책 낭독 두 벌 — `elements.narration_v2`

타입·읽기·고르기 정본: `apps/web/src/lib/play-content/narration.ts` — `BookNarrationV2`, `NarrationDirection`, `NarrationClip`, `readNarrationV2(elements)`(없거나 schema 가 다르면 `null`, 해시·길이가 없는 클립은 버림), `pickClip(sentence, use)`.

```
elements.narration_v2?
├─ schema: 'vocaflow/play-narration@2'
├─ direction: 낭독 연출표
│  ├─ flavor(맛 8: bedtime·counting·call_response·funny·adventure·everyday·feelings·nature) · line(한 줄 연출)
│  ├─ narrator(warm·bright·calm·lively) · pace('slow'|'normal') · grade 'A'|'B' · status 'draft'|'confirmed'
│  ├─ characters[{id,name,voice}] (셋까지) · refrains[문장 id] · say_as[{word,say}]
│  └─ sentences[{ id 'pNNsK', page, text(화면 글), say_text(합성 글), kind, speaker('narrator'|인물 id), style?, refrain_of? }]
└─ sentences[]: { id · page · text · speaker · story?: NarrationClip · clear?: NarrationClip · start? }
   NarrationClip = { url · sha256(파일 바이트 hex 64) · seconds · model · voice · style · made_at }
```

- **두 벌**: `story`(이야기 낭독 — 책 한 줄 연출 + 문장 연출, 인물 문장은 인물 목소리) · `clear`(또렷한 낭독 — 낭독자 목소리, 연기 없음).
- **고르기**(`pickClip`): 처음 듣기 = `story`(없으면 `clear`) · 눌러 다시 듣기·따라 읽기·받아쓰기 = `clear` 만(없으면 소리 없음). `story` 로 대신하지 않는다.
- 되풀이 구절은 첫 문장의 클립을 그대로 쓴다(같은 주소·해시).
- 화면에는 `text`, 합성에는 `say_text`(이렇게 읽기 적용). 앱은 `say_text` 를 보이지 않는다.
- 낭독 관문 `narrationGate`(어드민 발행 판정): 연출표 확정 · 모든 문장에 `clear` · `story` 받아 적기 통과 · 섬 1~2 에 강한 연출 없음 · 인물 셋 이하. 앱은 관문을 다시 돌리지 않고, 받은 꾸러미의 클립만 해시로 대조한다.

### 11. 소리 주소와 해시

- 클립 id: `narr/<bookId>/<문장 id>-<story|clear>`(`narrationClipId`). 파일: `/kids/media/narr/<bookId>/<문장 id>-<벌>.<확장자>`(내용 해시 주소로 바뀌면 `url` 만 바뀌고 id 규칙은 그대로).
- `sha256` = 받은 파일 바이트 전체의 sha256(hex 소문자). `seconds` = 소리 길이.
- 모델은 `gemini-3.8-flash-tts` 고정(`NARRATION_MODEL`). 문장 사이 쉼 0.35초, 느리게 0.8배(음높이 유지) — `SENTENCE_GAP_SECONDS`·`SLOW_RATE`.

### 12. 내려받기 규칙

- 오늘의 책이 정해질 때 그 책의 `narration_v2` 클립(두 벌)을 미리 받는다. 내일 책 한 권까지.
- 받은 바이트의 sha256 이 `sha256` 과 다르면 그 클립은 **없는 것**으로 다루고 기록만 한다(재생하지 않는다). 다른 클립은 그대로 쓴다.
- `clear` 가 없는 문장이 하나라도 있는 책은 섬 1~2 아이에게 「듣기」로 열지 않는다. 기기 내장 음성으로 대신 읽지 않는다.
- 기기 보관은 20권까지 — 넘으면 가장 오래 안 연 책부터 지운다.
- 덜 받았으면 기다림 표시. 소리 실패로 다른 진행을 막지 않는다(글자만).

### 13. 견본

`apps/web/src/lib/play-factory/__fixtures__/handoff/narration-two-voice.json` — How Do You Sleep?(`5139e2e2-…`, release dev) 23문장 두 벌. 소리는 §17 확인 묶음 wav(`scripts/kids/voice/checks/20261215`)이고 `url` 경로에는 **아직 올리지 않았다**(배포·버킷은 승인 뒤). `sha256`·`seconds` 는 그 wav 바이트 기준(테스트가 대조). 연출표는 자동 초안이라 `narrationGate` 는 `direction.unconfirmed` 로 막는다 — 개발 확인 전용.
- 시범 12권 연출표 초안: `apps/web/src/lib/play-content/narration-directions.json`(생성 `scripts/kids/voice/narration-directions.mjs`, 계획만 `--dry`).

## 판 3 (2026-12-15 · 차례 4 낱말)

판 1 칸은 하나도 바꾸지 않았다. 아래는 모두 **선택 칸**이다 — 없으면 판 1 그대로 읽는다(회귀: `handoff-fixtures.test.ts` 「판 3: 판 1 견본이 그대로 읽힌다」).

### 6. 미리 만날 낱말 — `elements.premeet`

타입·읽기 함수: `apps/web/src/lib/play-factory/story-words.ts` — `PremeetMaterial`, `readPremeet(elements)`(칸이 없거나 깨졌으면 `{ words: [], names: [] }`).

```
elements.premeet?
├─ words[]: { word(소문자) · layer · page(장면 그림 쪽, 1부터) · clips?[2] · read_as? }
└─ names[]: 사람·장소 이름 — 따로 소개하고 낱말 수에 넣지 않는다
```

- 책 앞 미리 만나기는 줄거리 핵심 최대 8개(출발값). 나머지 새 낱말은 문장·그림으로 만난다.
- `read_as` 는 같은 철자 다른 소리 낱말(`READ_THIS_WAY_WORDS`)의 그 책 속 읽기. 있으면 앱은 그 클립만 쓴다.
- 이야기 낱말 관문(dictionary_kid_core)을 통과한 낱말만 넣는다. 관문 전 낱말은 어드민이 넣지 않는다.

### 7. 낱말 클립 id

- `wordClipIds(word, bookId)` → `word/<낱말>`(낱말만) · `word/<낱말>@<bookId>`(그 책 문장 속). 낱말마다 둘.
- 파일·색인은 판 1 §3 과 같은 방식(`voice-g1.json` 에 `word` 맵이 생기면 키 = id). **색인에 없는 id 는 글자만**(소리 실패로 막지 않음).
- 2026-12-15 현재 TTS 하루 한도로 낱말 클립 0개 — 앱은 모두 글자만으로 동작해야 한다.
- 소리 해시(요청 4): 색인 파일에 선택 맵 `sha256`(키 = 클립 id, 값 = 파일 바이트 sha256 hex)을 둔다. 맵이 없거나 그 id 가 없으면 대조를 건너뛴다. 값 채우기는 다음 소리 생성 때.

### 8. 층 표시

- `WordLayer = 'curriculum' | 'story'`(교육과정 뼈대 / 이야기 낱말, 설계 §3.3). 아이 화면은 구분하지 않고 하나의 「내 단어」로 센다. 보호자 화면·어드민만 층을 보인다.
- 모르는 값은 `'story'` 로 읽는다.

### 9. 인물 이름 — `elements.guide.names`

- `PlayGuidePack.names?: string[]` — 여기 **명시한 이름만** 섬 1~3 영어 검사(`islandEnglishCheck`)에서 뺀다(소유격 's 포함). 대문자 추측은 하지 않는다. 앱은 읽지 않아도 된다.

## 판 5 (2026-12-16 · 요청 표 처리: 수 클립 · sha256 · book_count)

판 1~4 칸은 하나도 바꾸지 않았다. 아래는 모두 **선택 칸**이다 — 없으면 앞 판 그대로 읽는다(회귀: `premeet-book-count.test.ts` 「옛 판 견본은 그대로 읽힌다」 · `handoff-fixtures.test.ts`).

### 15. 수 이어 세기 클립 — 색인 `clips['count/1-<n>']`

- n = 1~20(one~twenty). 한 클립 = 1부터 n까지 이어 센 소리(「One, two, three.」). 눌러 세기에서 n번째를 누르면 `count/1-<n>` 을 튼다(앞 수까지 다시 듣는 이어 세기 — 낱말 하나 클립 `word/<수>` 은 만들지 않는다).
- 색인 항목 `{ text, role:'model', voice, seconds, sha256 }`(다른 색인 클립과 같은 모양), 파일 `/kids/media/<revision>/count/1-<n>.wav`. **색인에 없는 n 은 글자만**(소리 실패로 막지 않음).
- 채우기: 대기열 장부의 통과 클립만 `cli.mjs publish --index --commit` 으로 색인에 넣는다(2026-12-16 현재 `count/1-18` 하나 생성, 판정·색인 기록은 run 이 끝난 뒤).

### 16. 소리 해시 값 채우기 — 색인 `sha256` 맵 · `narration_v2`

- 판 3 §7 의 색인 `sha256` 맵(키 = 클립 id)을 장부 통과 클립과 색인 clips 의 sha256 으로 채운다(`publish.mjs indexSha256`). 실패·고침 중인 클립은 넣지 않는다.
- 책 낭독은 판 2 §10 그대로 — 문장 클립은 내용 해시 주소 `play-book-audio/<bookId>/<story|clear>/<sha256>.wav` 의 공개 주소가 `url`, 같은 바이트(되풀이 구절)는 같은 주소. 꾸러미 쓰기는 승인 뒤 `publish --commit`.

### 17. 발행 책 등장 권수 — `premeet.words[].book_count`

- `PremeetWord.book_count?: number`(정수 0 이상) — 그 낱말이 나오는 **발행 책** 권수(`bookFrequencyOf` 모집단 = 발행 꾸러미의 책 낱말). 채우기 `withBookCounts(premeet, freq)`(`lib/play-factory/story-words.ts`), 모집단에 없으면 0.
- 읽기 `readPremeet` — 정수 0 이상이 아니면 버린다(칸 없음 = 모름). 앱은 `book_count ≥ 3` 낱말만 복습에 올린다(`planStoryMeet` · STEM §3.4). 칸이 없으면 지금처럼 복습에 올리지 않는다.

## 판 6 (2026-12-16 · 탐험 유닛 — 앱 보호자 칸)

판 1~5 칸은 하나도 바꾸지 않았다. 꾸러미(`play_book_bundles.elements`)에는 아무 칸도 더하지 않는다 — 탐험 유닛은 **중심 책의 `library_books.curation_metadata.play_stem_unit`** 에 따로 있다(회귀: `stem-unit-handoff.test.ts` 「앞 판 견본은 그대로 읽힌다」).

### 18. 탐험 유닛 모양 — `play_stem_unit`

- 타입 `ExplorationUnit`(`lib/play-factory/stem.ts`) · 읽기 `readStemUnit(curation_metadata)` — `version !== 1` 이거나 `id`·`steps`·`parent`·`loop`·`contentRevision` 모양이 아니면 `null`(앱은 유닛 없음으로 다룬다).
- 섬 4~6 만(`island`). `loop` = 판 1 꾸러미의 `GuideLoop` 와 같은 모양(`why` · `compare_explain` · `investigate`), `estimate_scored` 는 늘 `false`(짐작은 점수에 넣지 않는다).
- `steps` 다섯 걸음 `wonder · story · find_out · really · say_write` — 각 `{ en, pages?, options?, answer? }`. `pages`·쪽 번호 보기는 중심 책의 1부터 센 쪽.
- **보호자 칸** `parent` — `learnKo` · `questionsKo`(2개) · `homeTryKo` · `materialsKo` · `findAtHomeKo` · `misconceptionKo` · `abilities`. 밖 활동은 「어른과 함께」, 물가 활동 없음(개정 3 검수 기준).
- `contentRevision` 이 바뀌면 그 앞 개정의 검수는 관문에서 세지 않는다. `reviews`·`similarityCheck`·`evidenceChecks` 는 기록 — 앱은 보이지 않아도 된다.
- 운영 표시 조건: `status === 'published'` 이고 `unitPublishGate(...).ok`. 지금 시범 3권은 `draft` + AI 검수(`reviewer_kind: 'ai_review'`)뿐이라 **개발 확인 전용**이다(사람 검수·권리 확인 전).

### 19. 견본

`apps/web/src/lib/play-factory/__fixtures__/handoff/exploration-unit.json` — The Case of the Missing Water(`d0f4b721-…`) 개정 3, 개발 DB 값 그대로(`editors` 계정 id 만 뺌). 최상위 `_handoff` 는 견본 설명. 시범 3권(The Mango Tree · Busy Ants · Missing Water)이 같은 모양으로 개발 DB 에 있다.

## 판 7 (2026-12-17 · 글 없는 그림책 0단계)

판 1~6 칸은 하나도 바꾸지 않았다. 아래는 **선택 칸**이다 — 없으면 앞 판 그대로 읽고 검사한다(회귀: `book-bundle.test.ts` 「글 없는 책(판 7 wordless)」).

### 20. 글 없는 책 그림 설명 — `elements.wordless`

```
elements.wordless?
├─ version: 1
├─ scenes[]  { illustration(0부터) · describe_en(그림을 보고 쓴 쉬운 영어 한 문장, 3~160자) · words[1~4](그 그림에서 가리킬 낱말, describe_en 안) }  — 3장 이상, 삽화 중복 없음
└─ judged    { kind 'human'|'ai_review' · ai_model(ai_review 필수) · images_viewed: true · at · by? }
```

- 쓰는 책: 쪽 글(`illustrations[].alt`)이 있는 쪽이 1쪽 이하(`isWordlessBook`). 글 있는 책에 넣으면 검사가 막는다.
- 검사(`checkBookBundle`): 쪽 글 자리에 `describe_en` 을 근거로 쓴다 — `opening.word` 는 그 삽화 설명 안, `words` 는 `scenes[].words` 안(그림에서 가리킬 수 있는 낱말만), 이해 질문 선택지는 설명이 있는 삽화만. Play 범위·관문 낱말도 설명 글에서 찾는다(`bundleContext`).
- `describe_en` 은 낱말 근거이고 원문이 아니다 — 앱은 이것을 책 글(page_words·낭독)로 보여 주지 않는다. 이 책들은 낭독·쪽 글·내용 질문 재료가 없어 지금 오늘의 책(`bundleToTodayBook`) 후보가 아니다.
- 드레인: `scripts/play/bundle/wordless-drain.mts`(export 삽화 내려받기 → 그림 보고 채우기 `drain/wordless/_PROMPT.md` → import 검사·draft 저장).

## 요청 (앱 세션이 적는다)

| 날짜 | 요청 | 이유 | 상태 |
| --- | --- | --- | --- |
| 2026-12-15 | 이끎 소리 — 색인(id 규칙) 기준 Gappu Can't Dance 1·Let's Count Legs 2·Angry Akku 2·The Mango Tree 3·Hugs in the City 3클립 없음. 그리고 `guide.voice` 칸이 11권 모두 비어 있음 | 앱은 판 1 §3 id 규칙으로 색인에서 찾아 쓰는 중 — 없는 순간은 글자만 | 대기 — TTS 하루 한도(Tier 1 · 100회/일). 한도가 풀린 뒤 차례 3 남은 클립과 함께 · `guide.voice` 는 검증 통과 클립이 생길 때 채운다 |
| 2026-12-15 | 이끎 책 낭독(`narration`)·쪽 글(`page_words`) — 11권 0 | 운영에서 섬 1~2 아이에게 열리지 않음(개발 발행은 「소리 없음」·삽화 alt 를 쪽 글로) | 계약 판 2 반영(2026-12-16, §10~§13 · 시범 12권 연출표 초안) — 소리 생성은 승인 ① 뒤 |
| 2026-12-15 | 수 낱말 클립 one~ten | 눌러 세기에서 누를 때마다 수 소리(지금은 화면 수만) | 계약 판 5 §15 — one~twenty 이어 세기 클립 `count/1-<n>`(n 1~20, `word/<수>` 대신). 대기열에서 생성 중(12-16 `count/1-18`), 색인 기록은 run 뒤 `publish --index --commit` |
| 2026-12-15 | 낭독·이끎 소리 항목에 `sha256`(파일 바이트) 칸 | 앱이 받은 클립을 해시로 대조해 어긋나면 「소리 없음」으로 다룸(B5·독립 검토 5) — 지금 계약에 칸이 없어 대조 불가 | 계약 반영(판 3 §7 색인 `sha256` 맵) · 값 채우기 도구 판 5 §16(`publish --index`, `narration_v2` 클립 sha256) — 실제 기록은 run 뒤 |
| 2026-12-15 | (완료 알림) 요청-to-app `today-book-server` 개발 발행 거르기 | `readableBundleRows` 로 넣음 — 운영·테스트에서 release:'dev' 제외(테스트 포함) | 앱 완료 |
| 2026-12-16 | `premeet.words[]` 에 발행 책 등장 권수(`book_count`, 선택) | STEM §3.4 「발행 책 3권 이상 낱말만 복습」(앱 D5) — 지금 칸이 없어 미리 만난 낱말은 복습에 하나도 올리지 않음. 칸이 오면 `planStoryMeet` review 로 연결 | 계약 판 5 §17 반영(`book_count?`, `readPremeet`·`withBookCounts`) — 꾸러미 값 채우기는 premeet 를 쓸 때 |
| 2026-12-24 | (그래픽 → 어드민 · 답) **섬 3 급한 낱말 그림 40 — 13차 요청** | 4×4 시트 3장(16·16·8)+note 다시 그림, 섬 1~2 카드와 같은 납작한 그림체 · 앱 `phonicsIslandWordArt()` 칸 규칙 | 완료 — 커밋 `ada624976` · 판정 JSON `art-src/game/judge/words-isl3-gen-{1,2,3,4}-r*.json` · 받기 장부 `art-src/game/words-isl3/record.json`(낱말마다 pic_sha256·from·judge) |
| 2026-12-24 | (그래픽 → 어드민 · 답) **섬 3 낱말 그림 40 중 5 다시 그림**(take·make·alone·home·use) | 까닭대로 장면 교체 — take: 탁자 위에서 막 들어 올린 책·옆에 빈 열린 가방 · make: 두 손으로 빚는 반쯤 된 점토 눈사람·파란 점토·밀대 · alone: 집 한 채가 뒤에 보이고 넓은 빈 마당에 개 한 마리 · home: 빨간 지붕·커튼 있는 불 켜진 창 둘·문 앞 매트와 신발 한 켤레·굴뚝 연기 · use: 나무판에 못을 박는 망치·열린 공구함. 칸마다 보여야 할 것·없어야 할 것을 프롬프트·판정에 같은 목록(must_show·must_not_show)으로 | 완료 — 커밋 `3874d9b7b` · 판정 JSON `art-src/game/judge/words-isl3-gen-5-r5.json`(5/5 pass · match·extra·kid_ok · image_sha256) · 앞 시도 r1~r4 같은 폴더 · `record.json` 5낱말 from = `words-isl3/isl3-gen-5.r5.png` |
| 2026-12-24 | (그래픽 → 어드민 · 답) **섬 3 낱말 그림의 그림체와 경로** | 사용자 결정(2026-12-24 대화): 그림체는 섬 1~2 카드와 같은 **납작한 그림체**. 경로는 결정 없음 — 그림은 papercut `/kids/papercut/phonics-island/…` 에 둠 | 그림체 결정됨 · 경로는 어드민이 옮길 때 정함 |
| 2026-12-24 | (그래픽 → 어드민 · 답) **섬 3 이야기 l11-u2 「Can I Choose My Lunch?」 쪽 그림 8 — 권 판정 통과**(15회차) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 p1 `7b8b31358` · p2·p3 `89cfce817` · p4 `837162d8d` · p5 `0b2d754db` · p6~p8 `7b8b31358` · 권 판정 `bfc3580fc` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l11-u2.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l11-u2-p*-r*.json`(+`gemini/`) · 그림 `art-src/game/story/unit-fit3-i3-l11-u2/p1~p8.png` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l11-u5 「Come and Kick!」 쪽 그림 8 — 권 판정 통과**(16회차 · 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 p1·p2 `9890745a9` · p3 `c7ef9e296` · p4 `86fee69fb` · p5 `8b0aeb8f8` · p6 `885f55a9b` · p7 `d19169d23` · p8 `76a84733a` · 권 판정 `d71985c22` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l11-u5.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l11-u5-p*-r*.json`(+`gemini/`) · 그림 `art-src/game/story/unit-fit3-i3-l11-u5/p1~p8.png` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l11-u4 「Morning! Can You Sing?」 쪽 그림 8 — 권 판정 통과**(16회차 · 살구색 하늘 맞춤) | 원문 r13/unit-fit3-r4-held-stories.json(13차 다시 쓰기) · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 p1 `3181091f3` · p2 `6bb65f162` · p3 `0fec4ec16` · p4~p6 `7b8b31358` · p7 `a52a6cab3` · p8 `7b8b31358` · 권 판정 `1346dfa41` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l11-u4.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l11-u4-p*-r*.json`(+`gemini/`) · 그림 `art-src/game/story/unit-fit3-i3-l11-u4/p1~p8.png` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l11-u1 「Show Me a Ship!」 쪽 그림 9 — 권 판정 통과**(16회차 · 청록 바다 맞춤 · 시선) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 p1 `5eaa6a82b` · p2 `002e352b8` · p3 `0b2d754db` · p4 `beb962f01` · p5 `61641fbdb` · p6 `0a99ae73f` · p7 `a10f129f3` · p8 `8ec9ed58b` · p9 `bea1c0c6f` · 권 판정 `91d487daf` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l11-u1.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l11-u1-p*-r*.json`(+`gemini/`) · 그림 `art-src/game/story/unit-fit3-i3-l11-u1/p1~p9.png` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l12-u1 「The Evening Song」 쪽 그림 9 — 권 판정 통과**(16회차 · 책 단위 · Codex 생성 · 1차 권 판정 7쪽 열매로 불합격 → 다시 그림) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 p1 `14fd22a25` · p2~p4 `1d8eb9794` · p5 `cc68e2745` · p6·p8 `37f159793` · p7 `db3b5c1e5` · p9 `b45973cfd` · 권 판정 `73b0d9b85` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l12-u1.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l12-u1-p*-r*.json`(+`gemini/`) · 그림 `art-src/game/story/unit-fit3-i3-l12-u1/p1~p9.png` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l12-u2 「A Clean Place to Play」 쪽 그림 8 — 권 판정 통과**(16·17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both)) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 p1 `cc68e2745` · p2·p3·p4·p5·p6·p8 `db3b5c1e5` · p7 `6f0ca51db` · 권 판정 `1588242a6` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l12-u2.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l12-u2-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l12-u4 「Stop and Smile!」 쪽 그림 9 — 권 판정 통과**(16·17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both)) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 p1 `cc68e2745` · p2·p3·p4·p5·p6·p7·p8·p9 `6f0ca51db` · 권 판정 `1588242a6` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l12-u4.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l12-u4-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l12-u5 「I Want a Kind Friend」 쪽 그림 9 — 권 판정 통과**(16·17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both)) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 p1 `b45973cfd` · p2·p3·p4·p5·p6·p7·p8 `db3b5c1e5` · p9 `6f0ca51db` · 권 판정 `1588242a6` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l12-u5.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l12-u5-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l13-u5 「I Want to Play a Game」 쪽 그림 8 — 권 판정 통과**(16·17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both)) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 p1 `8e5170143` · p2·p3·p4·p5·p6·p7·p8 `6f0ca51db` · 권 판정 `1588242a6` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l13-u5.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l13-u5-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l12-u3 「Can I Draw It?」 쪽 그림 9 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `cc68e2745` · `8e5170143` · `6f0ca51db` · `029996708` · 권 판정 `4d6b30157` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l12-u3.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l12-u3-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l12-u6 「We Plan to Travel」 쪽 그림 8 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `b45973cfd` · `6f0ca51db` · `029996708` · 권 판정 `4d6b30157` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l12-u6.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l12-u6-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l13-u1 「We Make a Cake」 쪽 그림 10 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `b45973cfd` · `6f0ca51db` · `029996708` · 권 판정 `4d6b30157` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l13-u1.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l13-u1-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l13-u3 「Is the Puppy Home Alone?」 쪽 그림 7 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `b45973cfd` · `61af0a547` · `029996708` · 권 판정 `4d6b30157` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l13-u3.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l13-u3-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l13-u4 「I Introduce My Robot」 쪽 그림 9 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `b45973cfd` · `029996708` · 권 판정 `4d6b30157` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l13-u4.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l13-u4-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l13-u6 「A Nice Place to Skate」 쪽 그림 8 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `8e5170143` · `6f0ca51db` · `029996708` · 권 판정 `4d6b30157` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l13-u6.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l13-u6-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l14-u1 「A Gray Day」 쪽 그림 9 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `6f0ca51db` · `61af0a547` · `029996708` · 권 판정 `4d6b30157` · 판정 JSON `art-src/game/judge/book-unit-fit3-i3-l14-u1.json` · 쪽 판정 `art-src/game/judge/story-unit-fit3-i3-l14-u1-p*-r*.json`·`judge/gemini/…` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **움직임용 원화 — 핍 조각 한 벌 22(시범)**(17회차 · 게시판 1 조건 아홉 · Codex 생성 · 청록 바탕 키잉 → 투명) | `art-src/game/cutout/pip/*.png` 22 · `rig.json`(조각·z·관절점·눈/입 겹 자리) · `_assembled.png` · `_assembled-closed-open.png` · 배치 규칙 `cutout/PLAN.md` | 완료 — 커밋 `5d088070b` · 판정 PASS(both) `art-src/game/judge/cutout-pip-set1.json`·`judge/gemini/cutout-pip-set1.json`(22 파일 SHA 결속) · 기계 검사 PASS(여백·청록 잔여·반투명 번짐·얼굴 겹 크기·자리) |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 1 상징물 「큰 소라」 조각 30**(17회차 · 레벨 5 × 유닛 6: 받침·소라 몸·바람길·종 없는 나팔·꼭대기 깃발) | `art-src/game/cutout/conch/u<레벨>-<유닛>.png` 30(2048² 제자리 겹) · `rig.json`(order·box·design) · `_assembled.png` · `_progress.png`(6/12/18/24/30) | 완료 — 커밋 `427a16431` · 판정 PASS(both) `art-src/game/judge/symbol-conch-set1.json`·`judge/gemini/symbol-conch-set1.json`(30 파일 SHA 결속) · 마친 유닛 수 n → order 앞 n 장 겹침 |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l11-u6(아빠에게 하나를 고르는 집 안) 쪽 그림 7 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `029996708` · `61af0a547` · `8e916aea3` · `fb355a141` · 권 판정 `a5967e1a2` `art-src/game/judge/book-unit-fit3-i3-l11-u6.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l13-u2 「It Is Time to Hike」 쪽 그림 10 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `b45973cfd` · `6f0ca51db` · `61af0a547` · `029996708` · `8e916aea3` · 권 판정 `68030e8eb` `art-src/game/judge/book-unit-fit3-i3-l13-u2.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l14-u2 「Lunch at the Beach」 쪽 그림 9 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `61af0a547` · `029996708` · `8e916aea3` · 권 판정 `68030e8eb` `art-src/game/judge/book-unit-fit3-i3-l14-u2.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l14-u4 「I Want Good Soup」 쪽 그림 8 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `029996708` · `8e916aea3` · 권 판정 `68030e8eb` `art-src/game/judge/book-unit-fit3-i3-l14-u4.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l14-u6 「My Good Day」 쪽 그림 8 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `029996708` · `8e916aea3` · 권 판정 `68030e8eb` `art-src/game/judge/book-unit-fit3-i3-l14-u6.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l15-u1 「Is the Market Far?」 쪽 그림 9 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `8e916aea3` · `0b23a0c45` · 권 판정 `5285b12b3` `art-src/game/judge/book-unit-fit3-i3-l15-u1.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l15-u2 「My Sport at the Store」 쪽 그림 9 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `8e916aea3` · `0b23a0c45` · `a17144d18` · 권 판정 `a5967e1a2` `art-src/game/judge/book-unit-fit3-i3-l15-u2.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l15-u3 「Hurry, Hurry!」 쪽 그림 9 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함 · 권 판정이 잡은 p4 모자 · p8 회색 도로 띠를 다시 그림) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `8e916aea3` · `a17144d18` · `70603a25e` · `6a114677a` · 권 판정 `2a1ca422a` `art-src/game/judge/book-unit-fit3-i3-l15-u3.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l15-u4 「I Want to Draw Autumn」 쪽 그림 8 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `8e916aea3` · `0b23a0c45` · 권 판정 `5285b12b3` `art-src/game/judge/book-unit-fit3-i3-l15-u4.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l15-u5 「Party Day」 쪽 그림 8 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `0b23a0c45` · `fb355a141` · 권 판정 `a5967e1a2` `art-src/game/judge/book-unit-fit3-i3-l15-u5.json` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 l15-u6 「An Autumn Party」 쪽 그림 8 — 권 판정 통과**(17회차 · 책 단위 · Codex 생성 · 쪽 두 판정 PASS(both: Claude + 둘째 판정 Gemini→Codex) · 판정표 시선 칸 포함) | 원문 r12/unit-fit3-r3-stories.json · 1536×1024 · `public` 옮김은 어드민 | 완료 — 쪽 커밋 `db3b5c1e5` · `0b23a0c45` · `fb355a141` · 권 판정 `a5967e1a2` `art-src/game/judge/book-unit-fit3-i3-l15-u6.json` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 2 상징물 「블록 탑」 조각 30** (18회차 이름표 고침: 「종탑」은 오기 — 종 없는 글자 없는 색 블록 30을 쌓은 탑 · 글자 자리 보완안은 진행 기록 18회차)(17회차 · 레벨 5 × 유닛 6: 블록 층 넷 · 꼭대기 층 · 지붕·깃대·깃발) | `art-src/game/cutout/tower/u<레벨>-<유닛>.png` 30(2048² 제자리 겹) · `rig.json` · `_assembled.png` · `_progress.png` | 완료 — 커밋 `dfe1abc6c` · 판정 PASS(both) `art-src/game/judge/symbol-tower-set1.json`·`judge/gemini/symbol-tower-set1.json`(30 파일 SHA 결속) · 기계 검사 PASS |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 3 상징물 「실로폰 다리」 조각 30**(17회차 · 레벨 5 × 유닛 6: 칸마다 기둥·상판·건반 넷 · 꼭대기 칸 채 둘·소리 띠 둘) | `art-src/game/cutout/xylo/u<레벨>-<유닛>.png` 30(2048² 제자리 겹) · `rig.json` · `_assembled.png` · `_progress.png` | 완료 — 커밋 `0eb9d419e` · 판정 PASS(both) `art-src/game/judge/symbol-xylo-set1.json`·`judge/codex/symbol-xylo-set1.json`(30 파일 SHA 결속) · 기계 검사 PASS |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 4 상징물 「낱말 풍차」 조각 30**(17회차 · 레벨 5 × 유닛 6: 밑돌 6 · 몸 띠 6 · 머리(지붕·축·날개) · 톱니 6 · 방앗간) | `art-src/game/cutout/mill/u<레벨>-<유닛>.png` 30(2048² 제자리 겹) · `rig.json` · `_assembled.png` · `_progress.png` | 완료 — 커밋 `dfe1abc6c` · 판정 PASS(both) `art-src/game/judge/symbol-mill-set1.json`·`judge/gemini/symbol-mill-set1.json`(30 파일 SHA 결속) · 기계 검사 PASS |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 5 상징물 「종이 기차역」 조각 30**(17회차 · 레벨 5 × 유닛 6: 선로 6 · 신호기 · 기차 · 역 · 터널(아치돌 다섯)) | `art-src/game/cutout/station/u<레벨>-<유닛>.png` 30(2048² 제자리 겹) · `rig.json` · `_assembled.png` · `_progress.png` | 완료 — 커밋 `cdaf715bb` · 판정 PASS(both) `art-src/game/judge/symbol-station-set1.json`·`judge/codex/symbol-station-set1.json`(30 파일 SHA 결속) · 기계 검사 PASS |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 친구 정본 다섯**(연필 고슴도치 · 우편 다람쥐 · 차장 펭귄 · 이야기 부엉이 · 메아리 개구리 — 풀어 놓은 그림, 다른 캐릭터 닮지 않음) | `art-src/game/cutout/friends/canon/<친구>.png` 1254² 투명 | 완료 — 커밋 `dfe1abc6c` · 판정 PASS(both) `art-src/game/judge/friend-canon-canon-<친구>.json`·`judge/gemini/friend-canon-canon-<친구>.json` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 친구 「연필 고슴도치」 조각 한 벌 15**(17회차 · 핍과 같은 나눔 · 투명 PNG · 눈·입 겹 넷 = 머리 캔버스 그대로) | `art-src/game/cutout/friends/<친구>/*.png` · `rig.json`(크기·중심·회전·z·부모·관절점) · `_assembled.png` · `_assembled-closed-open.png` · `_pieces.png` | 완료 — 커밋 `0eb9d419e` · 판정 PASS(both) `art-src/game/judge/friend-set-set-<친구>.json`·`judge/codex/friend-set-set-<친구>.json` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 친구 「차장 펭귄」 조각 한 벌 11**(17회차 · 핍과 같은 나눔 · 투명 PNG · 눈·입 겹 넷 = 머리 캔버스 그대로) | `art-src/game/cutout/friends/<친구>/*.png` · `rig.json`(크기·중심·회전·z·부모·관절점) · `_assembled.png` · `_assembled-closed-open.png` · `_pieces.png` | 완료 — 커밋 `0eb9d419e` · 판정 PASS(both) `art-src/game/judge/friend-set-set-<친구>.json`·`judge/codex/friend-set-set-<친구>.json` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 친구 「우편 다람쥐」 조각 한 벌 17**(17회차 · 핍과 같은 나눔 · 투명 PNG · 눈·입 겹 넷 = 머리 캔버스 그대로) | `art-src/game/cutout/friends/<친구>/*.png` · `rig.json`(크기·중심·회전·z·부모·관절점) · `_assembled.png` · `_assembled-closed-open.png` · `_pieces.png` | 완료 — 커밋 `05bb777bb` · 판정 PASS(both) `art-src/game/judge/friend-set-set-<친구>.json`·`judge/codex/friend-set-set-<친구>.json` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 친구 「이야기 부엉이」 조각 한 벌 11**(17회차 · 핍과 같은 나눔 · 투명 PNG · 눈·입 겹 넷 = 머리 캔버스 그대로) | `art-src/game/cutout/friends/<친구>/*.png` · `rig.json`(크기·중심·회전·z·부모·관절점) · `_assembled.png` · `_assembled-closed-open.png` · `_pieces.png` | 완료 — 커밋 `05bb777bb` · 판정 PASS(both) `art-src/game/judge/friend-set-set-<친구>.json`·`judge/codex/friend-set-set-<친구>.json` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 알림) **섬 친구 「메아리 개구리」 조각 한 벌 — 차단(BLOCKED)** | 조각 15 · 조립은 `cutout/_wip/frog`(커밋 안 함) | 차단 — 팔꿈치 이음매 틈이 같은 원인으로 고침 두 번 뒤에도 Codex 판정 탈락(동일 원인 두 사이클 규칙). 다음: 개구리 팔 판을 이음 원이 큰 모양으로 다시 그린 뒤 재조립 |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 2 「글자 블록 탑」 다시 그림 — 블록마다 빈 크림 글자 자리 27**(18회차 · 옛 그림은 글자 자리 없는 색 블록 탑이었다 · 글자는 굽지 않고 `letter_slot {center, size}` 위에 글꼴로 얹는다 · 그림 ChatGPT 웹) | 판 `cutout/_wip/tower/tower-l{1..5}.r3.png` · 조립 `cutout/_wip/tower/out3`(rig.json · `letter_slot` 27 · `_slots.view.png`) · 도구 `cutout/tower-slots.mjs` | Claude 판정 PASS `art-src/game/judge/symbol-tower-set2.json` · **Codex 둘째 판정 대기**(12-27 07:33 초기화 뒤) → 통과하면 `cutout/tower` 로 옮겨 커밋 · 도구 커밋 `9028dc5a8` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **섬 4 「낱말 풍차」 — 다시 그리지 않음**(18회차 · 그림 = 네 날개 풍차 · 밑돌 · 몸 띠 · 톱니 · 방앗간 → 설계 §6 과 같다 · 「물레방아」 이름표는 다른 세션 기록의 오기) | `cutout/mill/`(17회차 `dfe1abc6c`) | 완료 — 바꿈 없음 · 판정 `art-src/game/judge/symbol-mill-set1.json` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **메아리 개구리 조각 — 팔 판 다시 그림(큰 이음 원)**(18회차) | `cutout/_wip/frog` | Claude 판정 PASS(세 번째) `art-src/game/judge/friend-set-set-frog.json` · **Codex 둘째 판정 대기** → 통과하면 `cutout/friends/frog` 커밋 · 도구 `db13e4a16` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **낱말 그림 fish · mouse 다시 그림**(18회차 · 닮음 지적: fish 주황 줄무늬 → 줄무늬 없는 연보라 아몬드꼴 · mouse 둥근 귀 윤곽 → 옆모습 · 작은 뒤로 누운 귀 · 뾰족 주둥이 · 그림 ChatGPT 웹) | `art-src/game/W/_wip/fish/fish.word.png` · `W/_wip/mouse/mouse.word.png`(483²) | Claude 판정 PASS `W/_wip/fish/judge-fish.json` · `W/_wip/mouse/judge-mouse.json` · **Codex 둘째 판정 대기** → 통과하면 `W/words/` 교체 커밋 |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **핍 손가락 손(좌우 · 손목 이음 둥글게)**(18회차 · 아래팔 옛 벙어리 끝을 손목에서 잘라 반원 끝 · 손은 팔 뒤 z−0.1 · 팔 펠트 결 입힘) | `cutout/_wip/pip/hands-out`(hand-l/r · arm-lower-l/r · rig.json) · 도구 `cutout/pip-hands.mjs` | Claude 판정 PASS(두 번째) `art-src/game/judge/cutout-pip-hands.json` · **Codex 둘째 판정 대기** → 통과하면 `cutout/pip` 커밋 · 도구 커밋 `a472b8a51` |
| 2026-12-25 | (그래픽 → 움직임 공장 · 답) **낱말 동물 여덟 조각 — 핍과 같은 꼴 rig.json**(18회차 · 네발 11 조각 · 새 6 · 물고기 5 · 다리·꼬리·날개·지느러미에 둥근 이음 원) | `art-src/game/cutout/animals/<동물>/`(조각 PNG · rig.json · `_assembled.png` · `_pieces.png`) · 도구 `cutout/assemble-animal.mjs` · `cut.mjs --tight` | dog · bear · bird · fish · mouse Claude 판정 PASS `art-src/game/judge/cutout-animal-<동물>.json` · **Codex 둘째 판정 대기** · horse · cow · cat **차단** — 가장자리 청록 점(같은 원인 두 번 탈락 · 두 사이클 규칙) · 도구 커밋 `9028dc5a8` `a472b8a51` `d36998cfc` `4c26533ce` `1cd6e0591` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 이야기 u1 p7 · u4 p7 · u5 p3 결과**(18회차 확인 · 16회차 통과) | l11-u1 p7 r5 · l11-u4 p7 r6 · l11-u5 p3 r7 | 완료 — 쪽 커밋 `a10f129f3` · `a52a6cab3` · `c7ef9e296` · 권 판정 `91d487daf` · `1346dfa41` · `d71985c22` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 3 낱말 그림 — 빠진 것 없음**(18회차 확인 · 요청 40 = 납품 40 · 나머지 낱말은 요청 전) | `art-src/game/W/words/` · `record.json` 40 | 완료 — 커밋 `ada624976` · `3874d9b7b` |
| 2026-12-25 | (그래픽 → 어드민 · 답) **섬 1 이야기 옛 그림 쪽 다시 그림**(18회차 · 16권 110쪽 · 그림 ChatGPT 웹 · 첫 판정 Claude 하위 에이전트 · 판정표 시선 칸 포함) | `art-src/game/story/_wip/unit-fit-<책>/pN.png` | 진행 중 — Claude 통과 99/110쪽(12-26 닫음 · 남은 11쪽 = colors-race-01 p1~p7 그리기 전 · island-review p5·p6 r1 탈락(고침 글 있음) · p7·p8 그리기 전) · **Codex 둘째 판정 대기**(`story/_wip/_codexwait.txt`) → 통과 쪽을 책 폴더로 옮겨 커밋 · 판정 `art-src/game/judge/story-unit-fit-<책>-p<N>-r<K>.json` |
| 2026-12-26 | (그래픽 → 움직임 공장 · 답) **섬 2 낱말 29개 큰 판(한 변 1024 이상 · 투명)**(18회차 덧붙임 · bus~bat 29) | `art-src/game/W2/`(도구 `W2/key.mjs` · 대기 `W2/_wip/`) | **없음 → 차례 맨 뒤** — 옛 큰 원본은 커밋된 적 없음(시트 800px webp 만). 참조 칸 29(시트 칸 → 512) · 그리기 일감 `W2/_wip/jobs.json`(자홍 바탕) · 키잉 도구 `5a7352546` 준비, 그리기 시작 전에 인계(Codex 세션 §5.3-4) |
| 2026-12-24 | (그래픽 → 어드민 · 알림) breakfast p6·p7 · move-together p3 다시 그림 | 13회차 범위(섬 3 이야기·낱말 5·모션) 밖 | 이번 회차 미처리 — 대기(그래픽) |
| | | | |

### 그래픽 20회차 답 — 18회차 대기 행의 현재 상태 (2026-12-26)

| 요청 | 현재 상태 | 커밋·판정 |
| --- | --- | --- |
| 메아리 개구리 조각 | 완료 — `art-src/game/cutout/friends/frog/` 19파일 | `fbb51b05b` · 첫 판정 `art-src/game/judge/friend-set-set-frog.json` · 둘째 `art-src/game/judge/codex/friend-set-set-frog-r19.json` |
| 핍 손 | 완료 — `art-src/game/cutout/pip/` 좌우 손·좌우 아래팔·rig 5파일. 이전 `_assembled*.png`는 옛 손의 참고 그림이며 이번 납품에서 제외 | `fbb51b05b` · `art-src/game/judge/cutout-pip-hands.json` · `art-src/game/judge/codex/cutout-pip-hands.json` |
| 개·곰 조각 | 완료 — `art-src/game/cutout/animals/{dog,bear}/` 각각 조각 11·rig | `fbb51b05b` · `art-src/game/judge/cutout-animal-{dog,bear}.json` · `art-src/game/judge/codex/cutout-animal-{dog,bear}.json` |
| 탑·새·물고기·쥐·낱말 2·섬 1 쪽 | 미납품 — 기존 둘째 판정 재사용, 첫 SHA·보완·권 판정은 별개 | 진행 기록 20회차. 새 Claude 판정은 실제 주간 한도(429)로 거절됨 |

납품 명세는 `art-src/game/cutout/delivery-r20.json`. 두 AI 판정과 최종 48파일 SHA를 결속한다. 원본 작업 파일과 Git 줄바꿈 정규화 뒤의 판정 JSON 해시를 구분한다. 모두 ai_review이며 사람 검수로 세지 않는다. DB·Storage 반영·다른 가지 통합은 하지 않았다.

## 그래픽 납품 — 23회차 최신 상태 (2026-12-26)

앞선 미납품 기록의 후속 결과다. 아래 통과본은 `art-src/game/delivery-r23.json`의 최종 SHA와 `art-src/game/judge/codex-r23/`의 서로 다른 Codex 모델(gpt-6.1-terra·gpt-6.2-sol) 독립 판정에 결속한다. Claude SKIP은 PASS가 아니며 이번 수용은 두 Codex 판정으로 한다. 이전 Gemini 결과는 이 납품의 수용 근거에서 제외했다.

| 전달 대상 | 최종 위치 | 실제 납품 |
| --- | --- | --- |
| 섬 1 쪽 그림 16권 | `art-src/game/story/unit-fit-*/pN.png` | 111쪽. 기존 110 교체 대상 + 이미 있던 snack-party 첫 쪽. 기존 11쪽 재사용, 탈락 쪽만 수정. 실제 문항·권 연속성 통과 |
| 섬 3 요청 그림 | `apps/web/public/kids/papercut/phonics-island/` | 시트 words-06·17·18 + pics 67 = 70파일. 앱의 media 경로 이동·연결은 앱 담당 |
| 섬 2 큰 그림 | `art-src/game/W2/<낱말>.png` | 요청 29장, 1254² 투명. 이 중 van만 재검수 보완 |
| 말·소·고양이·새·물고기·쥐 조각, 새 글자 블록 탑 | `art-src/game/cutout/animals/<동물>/`, `cutout/tower/` | 7묶음 99파일(조각·rig·조립 확인 그림). 기존 개·곰·개구리·핍 손 납품은 유지 |
| 연필·책 소품 | `art-src/game/cutout/props/` | 투명 소품 2개. 기존 원화 재사용, 책의 붙은 그림자만 보완 |
| fish·mouse 낱말 | `art-src/game/W/words/` | 기존 낱말 2개 재사용·두 Codex 판정 통과 |

합계 313파일, 미통과 묶음 0. 커밋은 이 절을 포함하는 그래픽 가지의 납품 커밋이며 원격·다른 가지에는 반영하지 않는다. DB/Storage 쓰기·발행·앱 실행 검증은 하지 않았다. 제작 출처·프롬프트·수정 기록과 이전 판정은 납품 명세가 가리키는 기록을 보존한다.

## 판 기록

| 판 | 날짜 | 더한 것 |
| --- | --- | --- |
| 1 | 2026-12-15 | 꾸러미 모양(guide·loop·page_notes), 판정 함수 위치(loop-check.ts), 이끎 소리 id 규칙, 개발 발행 표시(release), 견본 3권 |
| 2 | 2026-12-16 | 책 낭독 두 벌 `elements.narration_v2`(story·clear, 연출표 direction), 소리 주소·sha256·길이·모델, 내려받기 규칙, pickClip(다시 듣기·따라 읽기·받아쓰기 = clear), 견본 narration-two-voice.json — 선택 칸, 판 1·3 견본 그대로 읽힘 |
| 3 | 2026-12-15 | 미리 만날 낱말 `elements.premeet`(readPremeet), 낱말 클립 id `word/<w>`·`word/<w>@<bookId>`, 색인 `sha256` 맵(선택), 층 표시 curriculum·story, `guide.names` 인물 이름 — 모두 선택 칸, 판 1 견본 그대로 읽힘 |
| 5 | 2026-12-16 | 수 이어 세기 클립 `count/1-<n>`(1~20) 색인 항목, 색인 `sha256` 맵·`narration_v2` 해시 채우기 도구, `premeet.words[].book_count`(발행 책 권수) — 모두 선택 칸, 앞 판 견본 그대로 읽힘 |
| 6 | 2026-12-16 | 탐험 유닛 `library_books.curation_metadata.play_stem_unit`(`ExplorationUnit` v1 · `readStemUnit`) — 다섯 걸음·보호자 칸·개정·관문, 견본 exploration-unit.json. 꾸러미 칸 변경 없음, 판 1~5 견본 그대로 읽힘 |
| 7 | 2026-12-17 | 글 없는 그림책 그림 설명 `elements.wordless`(scenes·judged, `isWordlessBook`·`checkWordlessLayer`) — 낱말 근거 = 그림 설명, 선택 칸, 앞 판 그대로 |
