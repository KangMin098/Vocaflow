# Play 계약 넘김 — 어드민 세션 → 앱 세션

> 정본 경계: [PLAY_ADMIN_MASTER_DESIGN §5](./PLAY_ADMIN_MASTER_DESIGN.md). 이 문서는 **판 번호를 올리며 더하기만** 한다.
> 판 사이에 칸 이름·뜻을 바꾸거나 지우지 않는다. 꼭 바꿔야 하면 옛 칸을 한 판 동안 함께 둔다.
> 앱 세션은 계약 파일을 직접 고치지 않고 아래 「요청」 표에 적는다. 어드민 세션은 작업 시작과 물결 전환 때 그 표를 읽는다.

현재 판: **18** (판 18 = 2026-12-25 낭독 클립은 꾸러미 `url`·`sha256` 으로 찾는다 — 책 폴더 경로 짐작 금지 · 꾸러미 칸 변경 없음 — 판 1~17 칸은 그대로)

> **그림 판정 — 지금 쓰는 길(2026-12-25 19차 · PLAY_GAME_ART_DESIGN 보완 3 · 칸 변경 없음)**
> - Codex 주간 한도가 풀릴 때까지(초기화 **2026-12-27 07:33 KST** · `scripts/play/open-books/reviews/r17/judge/codex/weekly.jsonl` resetsAt) 그림은 **Claude + Gemini** 로 받는다. 둘 다 pass 받음 · **Gemini 만 fail = 「Codex 대기」**(받지 않음 · 풀리면 Codex 로) · Claude fail 보류. 모두 ai_review(사람 검수 아님).
> - **Gemini 판정기**: main `D:/workspace/Vocaflow-main-serving/scripts/play/gemini-judge/judge.mjs` — `node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local <main>/scripts/play/gemini-judge/judge.mjs art-intake --packet <packet 폴더> --out <폴더>`(글그림 대조 `text-picture --input chunk-NN.json --draft chunk-NN.claude.json --out <폴더>`). 열쇠는 `--env-file` 로만 · 헤더로만 보냄 · 로그·JSON·커밋에 적지 않음. 자세히 = 아래 「그래픽 세션용 — Gemini 그림 판정기」.
> - **받기**: `node scripts/play/art-intake/intake.mjs packet …` → Claude 판정 → Gemini 판정 → `intake.mjs merge --packet <폴더> --claude <claude.json> --gemini <gemini results.json>` → merge.json(accepted · codex_wait · held) · 장부 judge-ledger.json 에 sha 별 claude·gemini·codex_wait.
> - 18차 일치율 기록(Claude–Gemini 75%)은 「Codex 대신 쓸 수 있는가」 판단이었다. 보완 3(사용자 설계)은 Codex 묶인 동안의 임시 길이고 Gemini 만 떨어뜨린 그림을 Codex 에 남겨 엄한 쪽 오류를 받지 않는다.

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
- **(판 18) 낭독을 쓰는 쪽(움직임 공장·앱)은 책 폴더 경로(`/kids/media/narr/<책 id>/pNNs1-clear.wav`)를 짐작하지 않고 꾸러미 `narration_v2.sentences[].clear|story` 의 `url`·`sha256` 을 읽는다.** 같은 글·목소리·말투·모델 문장은 클립을 여러 책이 함께 쓰므로(assemble dedupe · publish `selectSentenceClips` 열쇠 대체) 자기 책 폴더에 파일이 없을 수 있다. 위 파일 경로는 만드는 쪽 기본값일 뿐 찾는 규칙이 아니다.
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

## 판 4 (2026-12-16 · 범위 재설계 S5)

판 1~3 칸은 하나도 바꾸지 않았다. 아래는 **선택 칸**이고 지금은 비어 있다.

### 14. 다음 앱 층 — `elements.next_app`

- 겹치는 수준(StoryWeaver 2~3단계) 책은 꾸러미를 한 번 만들어 Play 층(이끎·두 벌 낭독·확인 활동)과 다음 앱 층(다시 읽기·줄여 쓰기 모범·낱말)을 같이 둔다(`PLAY_SCOPE_KR_DESIGN.md` §6.3).
- 타입 `NextAppLayer`(`lib/play-factory/book-bundle.ts`) = `{ schema?: string, …다음 앱 설계가 더할 키 }`. 읽기 `readNextAppLayer(elements)` — 없으면 `null`.
- **내용은 정하지 않았다.** 다음 앱 설계가 정한다. Play 앱은 이 칸을 읽지 않고, 발행 관문·해시(`bundleTemplate`)에도 넣지 않는다.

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

## 판 8 (2026-12-21 · 학습 방법 정렬 — 낱말 수 · 묶음 · 들머리 확인)

판 1~7 칸은 하나도 바꾸지 않았다. 아래는 모두 **선택 칸**이다 — 없으면 앞 판 그대로 읽는다(회귀: `contract-v8.test.ts`). 정본 `PLAY_METHOD_ALIGNMENT_DESIGN.md` §3.5·§4.

### 21. 본문 낱말 수 — `elements.word_count`

- `word_count?: number`(정수 0 이상) = 책 본문 낱말 수. 제목 쪽·판권 쪽(글쓴이·그린이·라이선스·출판 표기)은 세지 않는다. 글 없는 책은 0(그림 설명 `wordless` 는 세지 않는다).
- 근거 `word_count_basis?` = `{ method:'pages@1', pages, excluded[](뺀 삽화 번호, 0부터), wordless?, counts:[셈1, 셈2], counted_at }`. 서로 다른 두 구현이 같은 값을 낸 책만 넣는다.
- 읽기 `readWordCount(elements)`(`lib/play-factory/book-bundle.ts`) — 정수 0 이상이 아니면 `null`(모름). 쉬운 책 판정은 아이마다 달라 앱이 한다(§4).

### 22. 묶음 — `elements.series`

- `series?: { id, kind, order, name, judged[] }` — `kind` = `hero`(같은 주인공) · `author`(같은 글쓴이) · `theme`(같은 주제). `id` = `<kind>:<slug>`, `order` = 묶음 안 차례(1부터).
- 두 AI 가 따로 판정해 **일치한 것만** 넣는다(`judged[]` = `{model, at}`, ai_review — 사람 판정이 아니다). 일치하지 않은 책은 칸이 없다.
- 읽기 `readSeries(elements)` — 모양이 아니면 `null`.

### 23. 해시

- `word_count` · `word_count_basis` · `series` 는 검수 대상 내용이 아닌 카탈로그 성질이라 `bundleSha256` 에서 뺀다(`BUNDLE_HASH_EXCLUDED_KEYS`). 이 칸이 없던 꾸러미의 `elements_sha256` 은 그대로이고, 칸을 더해도 바뀌지 않는다 — 승인·검수 기록이 묶인 해시가 깨지지 않는다.
- 같은 계산을 쓰는 곳: `book-bundle-hash.ts`, `scripts/kids/voice/queue/publish.mjs`. 꾸러미 해시를 따로 계산하는 도구는 이 세 칸을 빼야 한다.

### 24. 들머리 확인 — `unit_precheck` (별도 묶음)

타입·판정 정본: `apps/web/src/lib/play-factory/unit-precheck.ts`.

```
UnitPrecheckBundle (schema 'vocaflow/play-unit-precheck@1', revision, release 'dev'|'prod', course_bundle?, reviews[])
└─ units[]: unit_precheck { unit_id, items[5] { kind: read_pick|listen_pick, word, options[3], answer } }
```

- 섬 2~3 유닛마다 다섯 문항. 낱말은 그 유닛의 글자·소리 규칙에 맞고 **그 유닛과 앞 유닛에서 가르치지 않은** 낱말(발음 기호로 확인, `ipa` 는 어드민 기록).
- 발행된 섬 2 코스 꾸러미(`play_content_bundles`)는 바꾸지 않는다. 들머리 확인은 따로 묶은 파일이다(`apps/web/src/lib/play-factory/precheck/`).
- **정답과 듣고 고르기의 들을 낱말은 서버 판정용이다.** 화면 값은 `precheckForScreen(unit, media)` 결과만 내려보낸다.
  - listen_pick: 문항 소리는 낱말이 드러나지 않는 주소(`media.itemAudio`), 보기는 글자 셋.
  - read_pick: 읽을 글자 + 보기 셋은 그림(조각 위치) 또는 소리 — 보기 글자는 싣지 않는다(글자 맞추기로 풀리지 않게).
  - 소리·그림이 하나라도 없거나 주소에 보기 낱말이 드러나면 `null` → 앱은 그 유닛의 들머리 확인을 띄우지 않는다.
- 판정: 앱은 **첫 응답**만 서버로 보내고 서버가 `judgePrecheckItem`·`precheckPassed`(다섯 중 다섯)로 판정한다. 뜨는 조건·「아는 유닛」 처리는 정본 §3.5(앱 세션).
- `release:'dev'` 묶음은 개발에서만 읽는다(판 1 §4 와 같은 규칙).

## 판 9 (2026-12-21 · 열리는 책 — PLAY_METHOD_ALIGNMENT_DESIGN 끝 「보완」)

### 25. 낭독 벌 `narration_sets`(선택 칸)

- `elements.narration_sets: ['clear'] | ['clear','story']` — **모든 문장**(연출표 문장, 되풀이 문장은 원 문장 클립으로)에 클립이 있는 벌. 빈 배열 = 아직 열리지 않은 낭독. **칸 없음은 「모름」이다**(승인 꾸러미는 게시 스크립트가 다시 쓰지 않아 칸이 생기지 않는다 — 2026-12-21 597권 모두 칸 없음). 열림 판정은 이 칸이 아니라 §27 `loadDevOpenBooks()`(낭독 기록에서 다시 계산)를 쓴다.
- 어드민이 낭독 올리기(`publish.mjs`) 때 narration_v2 에서 셈해 적는다. 해시에서 뺀다(`BUNDLE_HASH_EXCLUDED_KEYS` — 옛 해시·검수 결속 그대로). 읽기: `readNarrationSets`.
- **이야기 벌이 없으면 듣기도 또렷한 벌로 한다.** `['clear']` 인 책은 이야기 듣기 자리에서 또렷한 벌 클립을 쓴다(이야기 벌은 열린 뒤 채운다). 칸이 없던 앞 판 꾸러미는 narration_v2 의 문장 클립으로 같은 판정을 한다(`narrationStateOf` → `narrationSets`).

### 26. 열림 조건 · 개발 쓰임 판정

- 열리는 책 = 조건 넷: 아이용·권리 · **또렷한 벌이 모든 문장에** · 쓰임 판정 · 관문(운영 = 승인, 개발 = 승인 또는 `release:'dev'`). 정본 `band-stock.ts` `unmet`.
- 쓰임 판정의 **개발 확정** = `library_seed_catalog.curation_meta.play_usage.ai_agreement`(서로 다른 계열 AI 둘의 일치, `kind:'ai_review'`, 판정 때 `drafted_at` 과 같아야 유효 — `usageHasDevUse`). **운영 확정은 지금처럼 사용자 확정(`status:'confirmed'`)만** — `usageHasUse` 그대로.
- 개발 발행 관문(`devReleaseGate`)은 `narration`·`usageDevOk` 를 받아 `dev.narration.clear_all`·`dev.usage.unjudged` 로 막는다. 운영 관문(`guidePublishGate`)은 바뀌지 않았다.

### 27. 개발에서 열리는 책 목록 받기

- 서버 함수 `loadDevOpenBooks()`(`apps/web/src/lib/play-factory/band-stock-server.ts`, server-only) → `{ bookId, title, island, bands, narrationSets, kind }[]`. 개발 환경에서만 쓴다(운영은 판 1 §4 `isReadableRelease` 그대로).
- 판 10(2026-12-21 저녁 보완): `kind` = `'read_aloud'`(읽어 줄 책 — 조건 넷) | `'picture_walk'`(글 없는 책 — 낭독 조건 없이 아이용·권리·쓰임 walk 판정·관문 셋). 그림 산책은 읽어 주기 화면이 아니라 그림 보며 이야기 나누기로 연다(`narrationSets` 는 빈 배열). 섬 1 읽어 줄 책 30권에는 세지 않는다. 칸을 모르는 앱은 `narrationSets` 가 비었으니 읽어 주기로 열지 않는다(앞 판 그대로 안전).
- 같은 목록의 날짜별 사본: `scripts/play/stock/band-stock.latest.json` 의 `bookBands`(unmet 가 빈 책) — 어드민이 다시 셀 때마다 덮어쓴다.

### 28. 통합 차례(2026-12-21 · 열리는 책 3차 §4)

- 어드민 `feat/play-method-admin`(재고 나눔 · 대기열 차례 · 낱말 맞추기 고침 · 판 10 · 이웃 문장 검사)과 앱 세션 브랜치는 **같은 날 로컬 main 에 합친다**. 차례: ① 어드민(계약 판 10 이 먼저 들어가야 앱이 `kind` 를 읽는다) → ② 앱. push 없음.
- 조건: main-serving 이 깨끗하고 잠금이 없을 때. 2026-12-21 밤에는 다른 세션의 미커밋 35파일(이 문서 포함)로 미뤘다.
- 개발 전용 꾸러미 채널 `play_bundle_releases.channel='dev'`(승인 바 뒤에만 생긴다): 생기면 앱은 개발 환경에서 'dev' 를 먼저, 없으면 'default' 를 읽으면 된다 — 운영은 'default' 그대로. 생기기 전에는 아무것도 바꾸지 않는다.

## 판 11 (2026-12-22 · 관문 나눔 — PLAY_METHOD_ALIGNMENT_DESIGN 끝 「보완 (2026-12-22 오전 — 관문)」)

> 이끎 관문(판 1 §4 `devReleaseGate` · 운영 `guidePublishGate`)은 그대로다. 읽어 줄 책에는 이끎이 필요 없다 — 이끎은 읽어 줄 책 관문을 통과한 책 위에만 얹는다.
> 운영으로 가는 길(사람 확정·묶음 승인)과 운영 열림 조건 넷(§26)은 바뀌지 않았다.

### 29. 읽어 줄 책 층 — `elements.read_aloud`(선택 칸)

- `{ version: 1, questions: ReadAloudQuestion[], question_judges: AiJudge[], text_picture_judges: AiJudge[], point_only?: string[] }` — 정본 `open-book-gate.ts` `readReadAloudLayer`.
- `ReadAloudQuestion = { prompt_ko, choices: 삽화 번호 2~3, answer: choices 안 위치, evidence: { illustration: 정답 삽화, basis: 'text' | 'picture', quote? } }` — 그림 고르기 내용 질문. 한국어 글은 보호자·화면용(소리로 만들지 않는다).
- `AiJudge = { kind: 'ai_review', model, actor, at, verdict: 'agree' | 'reject', sha, note? }`. **두 AI 일치**(`aiAgreed`) = 현재 내용 해시의 agree 가 서로 다른 행위자·서로 다른 모델 계열 둘 이상 + 같은 해시의 reject 없음. 사람 판정으로 올리지 않는다.
- 해시(`open-book-sha.ts`): 질문 = `readAloudQuestionsSha(questions)`, 글·그림 대조 = `bookPagesSha(삽화 차례대로 쪽 글·그림 주소)` — 글·그림·질문이 바뀌면 판정이 낡는다.
- `point_only` — 낱말 클립 없이 「가리키기만」으로 여는 미리 만나기 낱말(앱은 소리 없이 그림을 가리킨다).

### 30. 그림 산책 층 — `elements.walk`(선택 칸)

- `{ version: 1, points: { illustration, word }[], judges: AiJudge[], no_point?: number[] }` — 쪽마다(판권·제목 쪽 `word_count_basis.excluded` 제외) 가리킬 것 하나. 해시 `walkPointsSha(points)`(`no_point` 가 있으면 `walkLayerSha`, §31).
- **앱(판 13)**: `no_point` 의 쪽(삽화 차례 번호)은 `points` 에 항목이 없는 것이 정상이다 — 그 쪽은 그림만 보여 주고(가리키기 물음·낱말 소리·정답/오답 표시 없음) 아이가 넘기면 다음 쪽으로 간다. 오답·건너뜀·진행 불능·「소리 없음」으로 다루지 않고, 가리키기 기록(맞힘·숙달)에도 넣지 않는다. `no_point` 를 모르는 앱도 `points` 에 없는 쪽을 같은 방식으로 다루면 된다. 관문이 두 AI 로 판정한 가리킬 것은 `walk.points` 이므로, 앱은 `walk` 층이 있으면 그것으로 가리킨다(2026-12-22 확인: 앱 `picture-walk.ts`@f6316fb1d 는 `wordless.scenes` 낱말로 가리키고 `walk` 를 읽지 않는다 — 「가리킬 것 없음」 쪽에도 가리키기가 나오고, 장면 낱말이 없는 쪽이 있으면 책 전체가 빠진다).

### 31. 관문 — 읽어 줄 책 · 그림 산책

- **읽어 줄 책**(`readAloudGate`, 조건 일곱): ① 아이용·권리 ② 쪽 그림 모두·쪽 글 있음 ③ 또렷한 벌이 모든 문장에(클립 sha256 · 문장 글 = 쪽 글 · 개발 발행 때 파일 바이트 해시까지) ④ 쓰임 판정(개발 = §26 두 AI 일치) ⑤ 내용 질문 하나 이상(근거 = 정답 그림 쪽, 두 AI 일치) ⑥ 미리 만나기 낱말마다 낱말 클립 또는 `point_only` ⑦ 글·그림 대조 두 AI 일치.
- 두 관문의 ① 권리는 `openBookRightsOk(source, license)`(`play-license.ts`) — CC BY 계열, 또는 `source = manual` 이고 라이선스가 정확히 `Vocaflow original (own work)` 인 자체 이야기. 이끎 관문·kid-judge 의 권리(`playLicenseOk`)는 넓히지 않는다(2026-12-22 5차). 운영 재고(`band-stock-server` 의 `licenseOk`)도 같은 `openBookRightsOk` 다(2026-12-24 13차 사용자 결정 · 데이터 쓰기 0).
- 두 관문의 ④ 쓰임은 카탈로그 `curation_meta.play_usage` 가 정본. 카탈로그 source 검사 제약 밖인 자체 이야기(source manual)만 책 행 `library_books.curation_metadata.play_usage` 에서 읽는다(`usageMetaOf`, 2026-12-22 5차).
- **그림 산책**(`walkGate`): ①·④ + §30 가리킬 것(두 AI 일치). 낭독·질문·이끎 소리 없음. 글 없는 책 = `word_count` 0 또는 `wordless` 층.
- 판정 입력 모으기 `evalOpenBook`(`open-book-eval.ts`) — 재고·개발 발행·스크립트가 같이 쓴다.
- 그림 산책 `walk.no_point`(선택 · 6차 2026-12-22): 3회차까지 두 AI 가 갈린 쪽 = 「가리킬 것 없음」. 그 쪽엔 가리킬 것을 두지 않고(앱은 그 쪽을 그림만 보여 준다), 뺀 쪽 제외 쪽 수의 1/4(최소 1쪽)까지, 가리킬 쪽 하나는 남아야 한다. 판정 해시 `walkLayerSha`(없음 쪽 없으면 `walkPointsSha` 와 같다).

### 32. 개발 발행 표시 — `elements.dev_gates`

- 개발 발행(`release: 'dev'`) 때 통과한 관문을 남긴다: `['read_aloud']` · `['read_aloud','guide']` · `['picture_walk']`. **칸이 없는 옛 개발 발행 = `['guide']`**(옛 관문은 이끎 관문뿐 — `readDevGates`). 해제 때 `release` 와 함께 뺀다.
- 앱 이끎(`guideReadable`)은 개발 발행 중 `dev_gates` 에 `'guide'` 가 있을 때만 읽는다 — 읽어 줄 책 관문만 통과한 책이 이끎 책처럼 보이지 않는다.
- `loadDevOpenBooks()`(§27) 는 이제 새 관문을 쓴다: 개발 열림 = 운영 열림 또는 (관문 통과 + 그 관문으로 개발 발행). 옛 이끎 관문 개발 발행만으로는 읽어 줄 책에 세지 않는다. 반환 모양은 그대로.
- `DevOpenBook` 더한 칸(6차 §3 · 2026-12-22): `groups`(가·나·다·라, 섬 단계로) · `usageBands`(쓰임 판정 구간) · `meaningLemmas`(쪽 글 뜻 낱말 원형 — 기능어 39낱말·뺀 쪽 제외, `read-aloud-words.ts`) · `premeetWords`. **앱은 `devOpenForIsland(books, island)` 로 고른다** — 같은 구간 + 쓰임 구간 안 책만, 없으면 「오늘의 책 없음」(구간 밖 대체 금지 · Granddad is Sick 일). 읽어 주기 적합도는 `meaningKnownRatio(lemmas, 아는 낱말, premeet)`.

## 판 14 (2026-12-24 · 16차 사용자 결정 — 이름 · 들으며 읽기 95% · 자주 쓰는 낱말 300)

> 앱이 읽을 칸만 더한다. 판 1~13 칸·해시·관문은 그대로다(`elements.premeet.names` 는 판 3 칸을 그대로 쓴다).

### 33. 이름 판정 규칙 · 목록 위치

- **이름은 모르는 낱말로 세지 않는다** — 아는 낱말로 센다(분모에는 남김). 읽어 주기·혼자 읽기·들으며 읽기 셈 모두 같다.
- 이름 = 쪽 글에서 ① 문장 가운데 대문자로 1번 이상 · 어디서도 소문자 0 · 사전 낱말 아님, 또는 ② 문장 첫머리에만 나오고 소문자 0 · 사전 낱말 아님. 사전 = DB `shared_dictionary.word`(archived 아님) + 코스 낱말 + 기능어(꼴 그대로 또는 -s/-es/-ies 원형). 문장 처음 = 쪽·줄 처음, `. ! ? … :` 뒤, 여는 따옴표 뒤. 모두 대문자 꼴은 증거로 치지 않는다. 열쇠 = 소문자 + 끝 `'s` 뗌.
- **목록 정본**: `scripts/play/open-books/data/names-v14.json` (1,298꼴 · `[key, tokens, books, where(m 가운데 · i 첫머리만)]` · 15차 575권 기준 · 원자료 `reviews/r15/names.json` sha256 `42d6bb6f…05e7` · 만든 도구 `names-listen.mts`). 새 책은 같은 규칙으로 판정해 책마다 §34 칸에 넣는다 — 앱은 이 파일을 읽지 않는다.

### 34. 책마다 이름 낱말 — `elements.premeet.names`(판 3 칸 · 값 채우기)

- `premeet.names: string[]` 에 그 책 쪽 글의 이름(§33 규칙)을 쪽 글 꼴 그대로 넣는다(예 `"Anansi"`). 낱말 클립·그림·`book_count` 는 두지 않는다 — 이름은 미리 만나기 낱말(`premeet.words`)이 아니다.
- 꾸러미 값 채우기는 어드민 발행 때(꾸러미 해시가 바뀌므로 개발 발행 다시 하기와 같이). 칸이 없거나 비면 이름 없음으로 다룬다.

### 35. 들으며 읽기 표시 — `DevOpenBook.nameWords` · `listenReadChoice`

- `DevOpenBook.nameWords: string[]`(선택 · 없으면 `[]`) = `premeet.names` 소문자·앞뒤 공백 뺌·중복 없음(`readAloudMaterial`).
- 앱 판정 `listenReadChoice({ lemmas: meaningLemmas, known, premeet: premeetWords, names: nameWords, island, hasClear })`(`read-aloud-words.ts`) → `{ mode: 'solo' | 'listen_read' | null, ratio, pressWords }`.
  - 상수 `LISTEN_READ_THRESHOLD` 0.95 · `SOLO_READ_THRESHOLD` 0.98 · `LISTEN_READ_MIN_ISLAND` 4.
  - 섬 4부터: 비율 ≥ 98% → `solo`(혼자 읽기) · ≥ 95% 이고 또렷한 벌 낭독이 모든 문장에(`hasClear`) → `listen_read`(낭독을 들으며 읽고 `pressWords` 를 눌러 듣는다) · 그 밖 `null`(열지 않음 — 다른 구간 대체 금지, §32 그대로).
  - 섬 1~3 은 이 함수로 바꾸지 않는다(지금 읽어 주기 규칙 그대로 · `mode` 늘 `null`).
  - `pressWords` = 모르는 뜻 낱말 원형(아는 낱말·premeet·이름 뺌) — 낱말 클립 `word/<w>@<bookId>` 가 있으면 그 소리, 없으면 문장 클립을 다시 듣는다.

### 36. 자주 쓰는 낱말 300(섬 3~5)

- 확정안 `scripts/play/open-books/reviews/r16/frequent-300-final.json`(sha256 `1f5238b4…c6d6` · 300낱말 · 섬 3~5 가르치는 유닛 75 × 넷 · 유닛 끝 코스) — 근거 [PLAY_FREQUENT_WORDS_PLAN](./PLAY_FREQUENT_WORDS_PLAN.md) 16차. 커리큘럼 반영 전까지 꾸러미 칸 변경 없음 — 앱 `known` 에 넣는 시점은 커리큘럼 판이 정한다.

## 판 15 (2026-12-25 · 열리는 책 18차 — 들으며 읽기 「눌러 들을 낱말」 칸)

> 앱이 읽을 칸만 더한다. 판 1~14 칸·관문·`listenReadChoice` 판 14 셈은 그대로다. 칸이 없는 꾸러미는 지금처럼 앱이 계산한다.

### 37. 눌러 들을 낱말 — `elements.listen_read`(선택 칸 · 해시에서 뺌)

- 모양: `listen_read = { version: 1, press_words: string[], basis: { words: string, names: string, threshold: number } }`(`book-bundle.ts` `ListenReadLayer`).
  - `press_words` — 판 14 `listenReadChoice` 의 `pressWords`(모르는 뜻 낱말 · 아는 낱말·premeet·이름 뺌)를 발행 때 적어 둔 값. **소문자 낱말**(`^[a-z]+('[a-z]+)?$`) · **중복 없음** · **그 책 쪽 글에 실제 있는 낱말만** — 쪽 글 꼴 그대로 또는 굴절 뗀 원형(-s·-es·-ies·-ied·-ed·-ing·겹자음, 예 barked→`bark` · replied→`reply` · grabbed→`grab`). 빈 배열 허용(모르는 낱말 없음).
  - `basis` — 셈 근거. `words` = 아는 낱말 목록 이름(예 `'r16 frequent-300-final'`) · `names` = 이름 목록(예 `'names-v14'`) · `threshold` = 들으며 읽기 문턱(0~1, 지금 0.95). 다른 키는 더해도 된다.
- 검사: `checkListenRead(x, 쪽 글)` — `checkBookBundle` 이 칸이 있을 때 부른다(글 없는 책에는 쓰지 않는다 · 판 7 `wordless` 와 함께 두면 문제). 원형 후보는 넉넉히 만들므로 틀린 원형(예 tiled→`til`)은 형식 검사로 걸리지 않는다 — 채우는 쪽이 원형을 본다.
- 해시: `BUNDLE_HASH_EXCLUDED_KEYS` 에 `listen_read` 를 더했다 — 아는 낱말 목록·이름 판정에서 셈한 파생 표시라 검수 대상 내용이 아니다. 칸을 넣거나 고쳐도 `bundleSha256`·개발 발행 결속은 그대로다.
- 읽기: `readListenRead(elements)` → `string[] | null`(판 1 모양이 아니면 null · 소문자·앞뒤 공백 뺌·중복 없음).

### 38. 앱 연결 — `DevOpenBook.pressWords` · `listenReadChoice({ pressWords })`

- `readAloudMaterial` 이 칸이 있으면 `pressWords` 를 싣고 → `StockBook.pressWords` → `DevOpenBook.pressWords?: string[]`(칸이 없으면 **키 없음**).
- 앱 판정: `listenReadChoice({ …판 14 입력, pressWords: book.pressWords })` — `pressWords` 를 주면 계산 대신 그 목록을 쓰고 비율 = (뜻 낱말 수 − 목록 수) / 뜻 낱말 수. 주지 않으면(없음·null) 판 14 계산 그대로. 문턱·섬 규칙(§35)은 같다.

### 39. 채우는 규칙 · 낱말 클립

- 값은 16차 셈(이름 `names-v14` · 아는 낱말에 300 · 문턱 0.95)의 결과 그대로 넣는다 — 17차 계획 `reviews/r17/build-plan.json` `listen_read_plan`(통과 60권 · 661항목 · 522낱말). 꾸러미 값 채우기는 꾸러미 쓰기 승인(계획 sha)과 같은 방식으로 따로 한다. 이번(18차) 칸 정의만 하고 값은 넣지 않았다.
- 소리: 눌러 들은 낱말은 공용 낱말 클립 `word/<w>`(색인 `voice-g1.json` `word` 맵 · `wordClipSrc`)이 있으면 그 소리, 없으면 그 문장의 또렷한 벌 클립을 다시 듣는다(소리 없음으로 막지 않음 · §7). 판 3 §7 의 `word/<w>@<bookId>` 는 아직 만든 것도 만드는 도구도 없다.
- **낱말 클립 생성은 영어 TTS 라 별도 승인**이다. 범위 계산 `scripts/play/open-books/press-clips-r18.mts` → `reviews/r18/press-clips.{json,md}`(읽기만 · 대기열에 넣지 않음). 한국어 음성은 만들지 않는다. 클립은 원형을 읽는다(쪽 글 꼴 barked 를 눌러도 `bark`).

## 판 16 (2026-12-25 · 21차 사용자 결정 — 개발 발행 관문에 「뜻이 바뀌는 어긋남 0」 듣기 판정)

> 근거: `scripts/play/open-books/reviews/r21/audit/GATE_PROPOSAL_meaning.md`(사용자 수락 2026-12-25). 러너는 낭독을 만든 모델(flash)로 스스로 받아 적어 통과시키므로 같은 실수(can/can't)를 놓친다 — 21차 전수 듣기에서 발행된 클립 8개(책 3권)의 뜻이 바뀌어 있었다.
> 꾸러미 칸은 바뀌지 않는다(앱이 읽을 것 없음). 바뀌는 것은 어드민 개발 발행 관문의 입력뿐이다. 판 11 관문 조건 일곱·이끎 관문·운영 관문은 그대로다.

### 40. 관문 조건 — 읽어 줄 책 · 이끎

- 개발 발행(`setDevRelease release`) 때 읽어 줄 책(`kind = read_aloud`)은 **읽어 줄 책 관문과 이끎 관문 모두** 그 꾸러미의 듣기 판정 기록을 통과해야 한다: **다른 모델 · 전수 · 같은 clips sha · 뜻이 바뀐 어긋남 0**. 그림 산책은 낭독이 없어 보지 않는다.
- 판정 `narrationAuditGate(record | null, elements, elements_sha256)` → `{ ok, reasons }`(`apps/web/src/lib/play-factory/narration-audit.ts` · 순수). `devGateFor(row, client, { audit })`·`setDevRelease(…, { audit })` 가 이것을 부르고, 실패 까닭을 읽어 줄 책 `reasons` 와 이끎 `guide.reasons`(현황판 `guide:…`) 둘 다에 더한다. 기록을 주지 않으면 `audit_missing` 이라 발행되지 않는다.
- 까닭(닫힌 목록):
  - `narration.audit_missing` — 기록 없음 · `narration.audit_invalid` — 기록 모양(schema `narration-audit/1`)이 아님
  - `narration.audit_stale` — 기록의 `elements_sha256` 또는 `clips_sha` 가 지금 꾸러미와 다름(낭독·꾸러미가 바뀌면 기록이 낡는다)
  - `narration.audit_same_model` — 받아 적은 모델이 러너 계열: 요청 `model` **또는 응답 `served_models` 중 하나라도** `gemini-3.8-flash`(접두·접미 포함)·`flash-latest` 별칭·`runner_model`·클립 `model` 과 같음. `served_models` 가 없거나 비어도 이 까닭(다른 모델이 들었다고 볼 수 없다). 2026-12-25 시험: `gemini-3.7-flash` 로 요청했는데 응답 `modelVersion` 이 `gemini-3.8-flash` 였다 → 이 기록은 막힌다.
  - `narration.audit_partial` — 클립 있는 (문장, 벌)을 다 듣지 않음(`heard < clips` · `clips` ≠ 꾸러미 클립 수 · 꾸러미에 있는 벌을 `sets` 가 빠뜨림). 표본은 통과가 아니다.
  - `narration.audit_meaning` — `meaning_changes` 가 하나 이상
- 뜻 가르기 `classifyMismatch(text, heard, names)`(러너와 같은 `sameSpeech` 로 같지 않은 것만): 부정어 수 다름(not/no/never…, n't·cannot 풀어 셈) · 수 다름(숫자·수 낱말을 값 여럿 모음으로) · 다른 문장(글 낱말 중 받아 적기에 있는 비율 < 0.5) → 뜻 바뀜. 내려받기 실패·sha 불일치도 뜻 바뀜으로 적는다. **이름만 어긋남(Gapu/Gappu 같은 표기)과 그 밖의 작은 차이는 실패가 아니다** — `name_only`·`minor` 에 기록만.
- **클립 없는 문장(no_clip)은 이 관문의 까닭이 아니다.** 앱이 이미 `narrationMissing`·`clearMissing` 으로 표시하고 섬 1~2 아이에게 「듣기」로 열지 않는다(§12 · `guide-server.ts`). 낭독 범위의 빈칸으로 따로 센다. `clips`·`clips_sha` 는 클립 있는 문장만 센다.

### 41. 기록 — `scripts/play/open-books/audit-records/<bundle_id>.json`(꾸러미 밖 파일)

- `elements` 에 넣지 않는다 — 넣으면 `elements_sha256` 이 바뀌어 기록이 묶인 해시와 결속이 깨지고, 꾸러미 쓰기(DB 승인)가 된다.
- 모양(`NarrationAuditRecord`): `{ schema: 'narration-audit/1', bundle_id?, book_id?, model, served_models: string[], runner_model, elements_sha256, clips_sha, sets: ('clear'|'story')[], clips, heard, meaning_changes: Change[], name_only: Change[], minor?: Change[], at, tool }` · `Change = { id, set, text, heard | null, kinds: string[] }`.
  - `served_models` = 응답마다 받은 `modelVersion` 모음(요청 모델과 다른 모델이 응답하는 일이 있다).
  - `clips_sha` = `clipsSha(elements)` = sha256(JSON.stringify(`narration_v2.sentences` 에서 `url` 있는 클립마다 `[문장 id, 벌, sha256 소문자]` 를 id·벌 문자열 차례로 정렬한 목록)) — clear·story 두 벌 모두, 되풀이 문장도 문장마다.
- 만드는 도구: `scripts/play/open-books/narration-audit.mts`(`--bundle <id>` | `--books <책 id 목록 파일>` · `--dry` · `--max-calls N` · `--force`). 모델 = 환경 `AUDIT_MODEL`(기본 `gemini-pro-latest` — 2026-12-25 응답 `gemini-3.1-pro-preview` · `gemini-3.7-flash` 는 응답이 `gemini-3.8-flash` 라 못 씀 · 러너 계열이면 시작 거부) · 열쇠 = 환경 `GEMINI_API_KEY` 만(헤더 `x-goog-api-key` · 로그·파일에 적지 않음) · 10클립 한 번 받아 적기 · 어긋난 것만 하나씩 다시 · 429/5xx 기다렸다 다시. DB 읽기만. 같은 `elements_sha256`·`clips_sha`·모델 기록이 있으면 건너뛴다. 뜻 가르기·clips_sha 는 관문과 같은 함수.

### 42. 발행 길

- 일일 순서: 낭독 publish → 듣기 판정(`narration-audit.mts`, 다른 모델) → 관문 → 발행(`read-aloud-release-r6.mts` 가 `audit-records/<bundle_id>.json` 을 읽어 `devGateFor`·`setDevRelease` 에 넘긴다 — 없으면 후보에서 빠진다).
- 관리 화면(`/api/admin/play/dev-release` POST)은 기록 파일을 읽지 않는다 → 읽어 줄 책 발행은 `narration.audit_missing` 과 풀이(`NARRATION_AUDIT_HINT`)로 거절된다(의도). 해제는 그대로 된다. 현황판·상태 화면도 같은 까닭을 보인다.
- 이미 개발 발행된 책은 이 판으로 자동 내려가지 않는다(내리기는 `dev-unrelease.mts` 계획 sha 로 따로).

## 판 17 (2026-12-25 · 23차-2 — 보는 이야기 낭독 넘김표 · 섬 1)

> 움직임 공장(`feat/play-world`)이 「보는 이야기」(mp4 + 문장 시간표 · PLAY_MASTER_DESIGN §5–6 · R14·R17)에 쓸 섬 1 유닛 맞춤 이야기 31편(유닛 1~31 · `library_books` source `manual` · source_id `own-unitfit-<unit>` · 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json`)의 낭독·그림·문장 시각을 넘긴다.
> **꾸러미 칸은 바뀌지 않는다**(앱이 읽을 것 없음 · DB 쓰기 0). 넘기는 것은 읽기만 한 표 둘이다. 판 1~16 그대로.

### 43. 넘기는 파일

- 문장별 시간표(정본): `scripts/play/open-books/reviews/r23/isl1-story-motion/timetable.json`(schema `isl1-story-motion/1`) — 이야기마다 `bundle_id`·`revision`·`elements_sha256`·`r14_ok`·`new_art_complete`·`usable`, 문장마다 `id`·`page`·`text`·`clear{url,sha256,start,end,seconds}`·`story`·`seq_clear`·`page_clear`.
- 행 상세·표: 같은 폴더 `rows.json`(쪽마다 그림 sha·판정 근거) · `table.md`. 만든 도구 `build.mts`(읽기만 · 다시 돌리면 같은 DB·같은 커밋에서 같은 표).
- **(판 18) 클립은 표·꾸러미의 `clear.url`·`sha256` 으로 받는다** — `/kids/media/narr/<책 id>/pNNs1-clear.wav` 를 짐작하지 않는다(여러 책이 같은 클립을 함께 써 자기 책 폴더에 없을 수 있음 · §11).

### 44. 조건 — 공장은 R14 통과 행만 쓴다

- **R14(낭독 뜻 검증)**: `narrationAuditGate(audit-records/<bundle_id>.json, 지금 elements, 지금 elements_sha256).ok`(§40·§41 그대로) — 기록이 있고 지금 꾸러미의 `elements_sha256`·`clips_sha` 와 같음 · `served_models` 가 러너(`gemini-3.8-flash`) 계열 아님 · 클립 전수 들음 · `meaning_changes` 0. **`r14_ok = false` 행은 쓰지 않는다.** 꾸러미가 새 revision 이 되면 표가 낡는다 — `elements_sha256` 이 다르면 쓰지 말고 표를 다시 만든다.
- **R17(쪽 그림)**: 쪽마다 ① `library_books.illustrations[].art.source` 가 그래픽 가지 ② 그래픽 가지 `feat/play-papercut` 커밋(표를 만들 때 쓴 커밋 — §45 머리) 의 `art-src/game/story/manifest.json` 같은 쪽 `webp_sha256` = DB `sha256` · 판정 `pass` ③ 그 커밋의 webp 바이트 sha = DB sha ④ Storage 바이트 sha = DB sha — 넷 다 맞아야 「새 그림」. **앞 판** = 그래픽 앞 커밋 manifest 에 같은 sha·pass·바이트로 있었으나 그 뒤 그래픽이 다시 그려 지금 판과 다른 쪽(바이트 결속은 맞지만 지금 그림 아님) · **옛** = 그래픽 출처 없는 낱말 카드 나란히 그림. 쪽 그림을 영상에 쓰려면 새 그림 다 된 행만.
- **시각 기준**: 검증된 낭독 = 문장 클립(`narration_v2.sentences[].clear`). `clear.start = 0`·`end = seconds` 는 **그 클립 파일 안**의 초. `seq_clear` = clear 클립을 문장 차례로 **틈 0** 으로 이은 줄의 시각(쉼은 공장이 정한다). `page_clear` = clear 쪽 소리(`elements.narration[set=clear]` 의 쪽 wav) 안의 초 — `start` = `narration_v2.sentences[].start`(publish `nextElementsV2` 가 쪽 소리 `sentence_starts` 에서 옮김) · `end` = 같은 쪽 다음 문장 `start`(마지막은 쪽 `seconds`). **쪽 wav 는 R14 듣기 판정에 들어 있지 않다**(`auditClips` = 문장 클립만) — R14 낭독만 쓰려면 문장 클립을 쓴다. 쪽 소리가 있는 문장은 144/208뿐이다. story 벌 클립은 31편 모두 0이다(clear 한 벌만).

### 45. 지금 값 (2026-12-25 다시 만듦 · 그래픽 커밋 `3dd243192` · 만든 때 2026-12-25T07:52:59.306Z)

> 값은 다시 만들기(2026-12-25 17:01 KST · DB 그때 상태 + 그래픽 `3dd243192` · 관문 고침 `6863efce6` 뒤) 때의 것이다. 앞 값(그래픽 `a7dae0f02`): 새 그림 다 됨 5 · R14 30 · 셋 다 4. 오늘 10편(유닛 1·3·5·9·10·13·15·16·19·20) 쪽을 바꾸고 다른 모델로 전수 다시 들어(12/12 · 뜻 어긋남 0) 개발에 다시 열었다. 한때 이 10편이 `audit_stale` 로 보인 것은 발행 표시(release)가 꾸러미 sha 를 바꾸던 관문 결함이었고 고쳤다(release 만 다른 꾸러미는 같은 내용).

이야기 31 · 새 그림 다 됨 **15**(유닛 1·2·3·4·5·7·8·9·10·11·13·15·16·19·20) · R14 통과 **30** · 문장마다 clear 클립 30 · R14+시각 30 · **셋 다(R14·R17·시각) 14 — 유닛 1·2·3·4·5·7·9·10·11·13·15·16·19·20**. R14 못 넘음: **유닛 8 = `audit_missing`(듣기 판정 기록 없음 — 아직 그대로) + clear 클립 없는 문장 2(p04s1·p05s1 · 꾸러미 draft · 개발 안 열림)**. 옛 낱말 카드 그림이 남은 16편(유닛 6·12·14·17·18·21·22·23·24·25·26·27·28·29·30·31)은 아래 「요청」 표에 그래픽 요청으로 적었다.

| 유닛 | 이야기 | 꾸러미(앞 8) · rev | 새 그림/쪽 | R14 | 문장 · clear 클립 | clear 클립 합(초) | 공장 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | The Sun, the Moon, and My Egg | `08e4491e` · 3 | 8/8 | 통과 | 8 · 8 | 15.64 | **예** |
| 2 | Pip Is Pink | `e62cd349` · 2 | 7/7 | 통과 | 7 · 7 | 23.06 | **예** |
| 3 | One, Two, Three | `8e6cef95` · 3 | 6/6 | 통과 | 6 · 6 | 17.71 | **예** |
| 4 | Is It a Bird? | `dfd4dfa3` · 2 | 7/7 | 통과 | 7 · 7 | 18.84 | **예** |
| 5 | Here Is My Box | `954f1ec1` · 3 | 6/6 | 통과 | 6 · 6 | 15.09 | **예** |
| 6 | Pip and the Yellow Bag | `ea20651d` · 1 | 0/6 | 통과 | 6 · 6 | 19.71 | 낭독 예 · 그림 옛 |
| 7 | This Is My Head | `41a90264` · 2 | 7/7 | 통과 | 7 · 7 | 17.01 | **예** |
| 8 | We Are a Family | `f36fe08b` · 2 | 6/6 | audit_missing | 6 · 4 | 10.59 | 아니오 |
| 9 | Here Is My Bread | `cadd01c1` · 2 | 7/7 | 통과 | 7 · 7 | 13.93 | **예** |
| 10 | I Run and I Sit | `eae9a5ef` · 2 | 6/6 | 통과 | 6 · 6 | 14.68 | **예** |
| 11 | A Horse and a Mouse | `80ccc3b8` · 2 | 7/7 | 통과 | 7 · 7 | 20.9 | **예** |
| 12 | The Sun and the Moon | `c7ccc19d` · 1 | 0/8 | 통과 | 8 · 8 | 23.17 | 낭독 예 · 그림 옛 |
| 13 | My Hat and My Shoe | `81cd9c89` · 3 | 6/6 | 통과 | 6 · 6 | 19.63 | **예** |
| 14 | I See a Mouse and My Shoe | `97dcdb55` · 1 | 0/6 | 통과 | 6 · 6 | 24.07 | 낭독 예 · 그림 옛 |
| 15 | A Hot Cup | `816bd532` · 2 | 6/6 | 통과 | 6 · 6 | 20.1 | **예** |
| 16 | Rain or Sun, I Am Happy | `543fbe82` · 2 | 6/6 | 통과 | 6 · 6 | 20.81 | **예** |
| 17 | My Yellow Shoe | `4ccae302` · 1 | 0/6 | 통과 | 6 · 6 | 18.4 | 낭독 예 · 그림 옛 |
| 18 | Sun, Rain, and Me | `0e8507d4` · 1 | 0/8 | 통과 | 8 · 8 | 20.97 | 낭독 예 · 그림 옛 |
| 19 | This Is My Arm | `2e299f40` · 3 | 6/6 | 통과 | 6 · 6 | 19.41 | **예** |
| 20 | My Leg and Me | `0e960fb1` · 3 | 6/6 | 통과 | 6 · 6 | 16.72 | **예** |
| 21 | Is This My Leg? | `5803ceec` · 1 | 0/7 | 통과 | 7 · 7 | 15.75 | 낭독 예 · 그림 옛 |
| 22 | The Sun and the Moon | `e40f918c` · 1 | 0/6 | 통과 | 6 · 6 | 21.26 | 낭독 예 · 그림 옛 |
| 23 | Bread and Milk | `89b03e99` · 1 | 0/6 | 통과 | 6 · 6 | 15.12 | 낭독 예 · 그림 옛 |
| 24 | My Happy Family | `07459d9d` · 1 | 0/7 | 통과 | 7 · 7 | 19.03 | 낭독 예 · 그림 옛 |
| 25 | My Yellow Shoe | `47028155` · 1 | 0/7 | 통과 | 7 · 7 | 19.11 | 낭독 예 · 그림 옛 |
| 26 | One, Two, Three | `2bb7acb0` · 1 | 0/7 | 통과 | 7 · 7 | 20.77 | 낭독 예 · 그림 옛 |
| 27 | My Family and Our Car | `15a4b22b` · 1 | 0/8 | 통과 | 8 · 8 | 22.88 | 낭독 예 · 그림 옛 |
| 28 | My Ear | `3903538b` · 1 | 0/7 | 통과 | 7 · 7 | 23.24 | 낭독 예 · 그림 옛 |
| 29 | Big and Small | `4494b876` · 1 | 0/7 | 통과 | 7 · 7 | 19.78 | 낭독 예 · 그림 옛 |
| 30 | The Sun and the Moon | `d76c4954` · 1 | 0/8 | 통과 | 8 · 8 | 23.1 | 낭독 예 · 그림 옛 |
| 31 | I Can Run | `c1d3cc46` · 1 | 0/7 | 통과 | 7 · 7 | 22.08 | 낭독 예 · 그림 옛 |

## 그림 받기 규칙 (2026-12-24 · 16차 사용자 결정 · 칸 변경 없음)

- **커밋 해시가 적힌 그림만** 받는다: 어드민은 `git show <커밋>:<경로>` 바이트만 읽고(작업 트리 그림은 쓰지 않음), 판정 JSON 의 sha256 = 그 바이트의 sha256 이어야 한다.
- **그래픽 세션이 쪽(또는 낱말 그림)마다 남기는 판정 JSON**: `{ id, image(저장소 경로), sha256, must_show: string[](보여야 할 것 · 1개 이상), items: { 항목: 값 }, verdict: 'pass' | 'fail', _meta?: { model, at } }`. sha256·must_show·image 없거나 커밋에 없으면 받지 않는다. 섬 3 낱말 그림처럼 `record.json`(pic_sha256) + 시트 판정(`cells`·`checks`) 모양도 받는다(must_show = 장면 글).
- 이 판정을 **Codex 판정으로 받아 쓴다** — 같은 sha 를 Codex 로 다시 판정하지 않는다(`scripts/play/art-intake/judge-ledger.json` 이 sha 마다 codex·claude 를 한 번씩 기록, codex 칸은 덮지 않음).
- 어드민은 **Claude 하나만** 더 돌린다(`intake.mjs packet` → Claude 판정 → `intake.mjs merge`). 두 AI 모두 pass 인 sha 만 받고, 하나라도 fail 이면 그 그림은 쓰지 않고 아래 요청 표에 다시 그림을 적는다. 그림이 바뀌면 sha 가 바뀌므로 새로 판정한다.
- AI 판정은 `ai_review` 로만 적고 사람 확인으로 올리지 않는다.

### 그래픽 세션용 — Gemini 그림 판정기 (2026-12-25 · 18차 · 칸 변경 없음)

- 판정기는 main 에 있다: `D:/workspace/Vocaflow-main-serving/scripts/play/gemini-judge/judge.mjs`(사용법 = 파일 머리 주석 · 외부 패키지 없음 · 투명 칸은 흰 바탕에 눕혀 보냄). 기본 모델 = 모델 목록의 최신 flash(2026-12-25 `gemini-3.8-flash`) · `--model` 로 바꿈.
- 명령: `node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local <main>/scripts/play/gemini-judge/judge.mjs art-intake --packet <intake.mjs packet 폴더> --out <폴더>` (글그림 대조는 `text-picture --input chunk-NN.json --draft chunk-NN.claude.json --out <폴더>`).
- 입력: packet.json(그림·sha256·must_show) — 그림 바이트 sha 가 다르면 판정하지 않음. 출력: `<out>/<id>.json` = 위 page 판정 JSON 모양(`_meta.judge` gemini · ai_review) · `<out>/results.json` = Claude 판정과 같은 모양 · `<out>/runs.jsonl`(모델·시각·id·ok). 있는 결과는 다시 부르지 않음.
- 열쇠: `GEMINI_API_KEY` 는 `--env-file` 로만 읽힌다. `.env*` 를 열거나 출력하지 않고, 판정 JSON·커밋·로그에 열쇠를 적지 않는다(요청은 헤더 `x-goog-api-key`, 오류 글은 가려 적음).
- 일치율(섬 3 낱말 그림 20장 · 단위 그림 한 장 · `reviews/r18/gemini/agreement.{md,json}`): verdict Claude–Codex 16/20 · **Claude–Gemini 15/20(75.0%)** · Codex–Gemini 11/20 · 세 모델 11/20. 항목 합 Claude–Gemini 129/140(92.1%). 어긋난 5장은 모두 Claude pass · Gemini fail — word_from_picture 를 더 엄하게 봄(north·sound·score·bring) · style(lunch 음영).
- 판정 규칙: Claude–Gemini verdict 일치 90% 이상이면 그림 판정 = Claude + Gemini, Codex 안 씀. **이번 결과 75.0% → 아직 바꾸지 않는다**(지금처럼 그래픽 Codex 판정 + 어드민 Claude).

## 판 19 — 소리 미룸 동안 (2026-12-27 · 30차 · 20:35 조율 · 선택 칸 · 앞 판 그대로)

### §46 열린 바다 「혼자 읽기」 — 낭독 없이 개발에 연다
- 꾸러미 칸 `elements.solo_read = { version 1, bands ['open'], questions, question_judges, text_picture_judges, usage_judges, point_only, sound 'waiting'|'ready' }`(`readSoloReadLayer`). 관문 `soloReadGate`: 아이용·권리 · 쪽 글·그림 · 쓰임 열린 바다 · 내용 질문 · 미리 만나기 모두 가리키기만 · 글·그림 대조. 판정은 자동 검사 + **AI 한 번**(`aiOnce` — agree 하나 · 같은 sha reject 없음). 두 AI 일치는 이 층에 요구하지 않는다(사용자 결정).
- `evalOpenBook` 은 읽어 줄 책 관문이 먼저다. 못 넘고 `solo_read` 층이 있으면 `kind: 'solo_read'` 로 낸다. 개발 발행 표시 `dev_gates` 에 `'solo_read'`.
- 재고·개발 열림: `bandsOf` = `['ra_sea']` 만(섬 줄에 세지 않음) · `DevOpenBook.kind 'solo_read'` · `narrationSets []` · `usageBands ['open']` · `groups ['라']` · `devOpenForIsland` 에는 나오지 않는다 · `devOpenCountByGroup().solo`.
- **앱이 할 일:** `kind === 'solo_read'` 책은 열린 바다에서 「혼자 읽기」로만 연다. 읽어 주기·들으며 읽기·낱말 소리 단추는 두지 않는다(소리 없음). 아는 낱말 98% 기준(§35 `listenReadChoice`)은 그대로 — 98% 미만이면 고르지 않는다. 소리가 오면 어드민이 읽어 줄 책 관문(두 AI·낭독)으로 다시 열고 그때 「들으며 읽기」·읽어 주기를 연다.

### §47 섬 4·5·6 유닛 맞춤 이야기 90편 — 「소리 대기」 꾸러미
- 책 `library_books` source `manual` · source_id `own-unitfit{4,5,6}-<unit>` · 꾸러미 판 1(draft) · `level` 4/5/6 · `series { id: 'theme:island-N-units', order: <유닛 번호> }` · `own_unit { island, unit, unit_no, story_id }` · `sound { status: 'waiting' }` · 낭독 칸(`narration_v2`) 없음.
- **유닛 → 책 찾기:** `docs/vocaflow-2.0/PLAY_UNIT_STORY_BOOKS_ISL4-6.json`(유닛 id → `book_id`, 90행). 앱은 꾸러미 `own_unit.unit` 으로도 찾을 수 있다. 지금은 관문에서 닫혀(낭독·두 번째 AI·쓰임) 개발 열림 목록에 없다 — 소리가 오면 열린다.

## 열린 책 기록 (날짜별 · 칸 변경 없음 · 판 그대로)

> 앱은 지금처럼 `loadDevOpenBooks()`(§27·§32)와 `devOpenForIsland` 로 고른다. 이 표는 그 결과를 사람이 확인하는 사본이다(DB 가 정본).

### 2026-12-24 개발 열림 — 읽어 줄 책 27권 더함(열리는 책 15차 · 누계 56)

- 관문 `readAloudGate` 통과 27/79(후보 = 10차 남은 22 + 섬 2·3 자체 이야기 57) · 개발 발행 계획 sha `c36ad802a742801c310a1b658b943fc24d6a7e0447e862488834289e79420351` · 모두 `kind:'read_aloud'` · `dev_gates:['read_aloud']`. 걸림 52 = narration.clear_all 뿐.
- 유닛 맞춤(섬 1) 15 · 구간 가 2 · 섬 2 유닛 맞춤(구간 나) 10. **섬 1 유닛 1~5 다섯 편 모두 열림**(처음 코스 2·6·11·16·21).
- 「처음 코스」는 섬 1 코스 표(course-fit 155코스·31유닛) 기준이라 섬 2 책은 「섬 1 코스표 밖」으로 적는다 — 섬 2 책은 `devOpenForIsland` 의 섬 2 고르기로 나온다.
- 문장 클립 점검: 적용 뒤 표본 8권 92문장(10차 남은 책 4 · 섬 2 4 · sha256(`r15-audit:`+bookId) 차례): 내려받은 바이트 sha 92/92 일치 · 러너(gemini-3.8-flash)와 다른 모델(gemini-pro-latest) 받아 적기 글과 일치 92/92 — My Yellow Shoe · One, Two, Three · My Ear · Sun, Rain, and Me / My Pencil and My Page · Mail Is Here! · The King and the Camp · A Nose Inside the Box(`reviews/r15/clip-audit-out.json`).

| 책 | bookId | 출처 | 처음 코스 |
| --- | --- | --- | --- |
| The Sun, the Moon, and My Egg | `09153631-171d-4fcd-9961-f96d77b0f49c` | 유닛 맞춤 | 2(유닛 1) |
| Pip Is Pink | `accd0950-b97c-4dc5-80b8-f07f67c63901` | 유닛 맞춤 | 6(유닛 2) |
| One, Two, Three | `11797e99-7640-45ed-b87b-5ada8d3ea641` | 유닛 맞춤 | 11(유닛 3) |
| Is It a Bird? | `02ddcb49-75c0-4e76-9ce9-0c4445373927` | 유닛 맞춤 | 16(유닛 4) |
| Here Is My Box | `a674b938-46e9-47fd-bc27-786ca062b036` | 유닛 맞춤 | 21(유닛 5) |
| Body Friends | `d9abf26c-a08d-4d9a-8351-a46d0e2d0bc5` | 구간 가 | 31(유닛 7) |
| Here Is My Bread | `4f753288-4787-40bd-84a2-6c1ce523fa5b` | 유닛 맞춤 | 41(유닛 9) |
| Feelings | `7ba74557-3f55-4fb1-b5b7-44be0508a459` | 구간 가 | 76(유닛 16) |
| My Yellow Shoe | `81433e16-a65d-4b86-ac04-65e7d40b7cf5` | 유닛 맞춤 | 76(유닛 16) |
| Sun, Rain, and Me | `5e4215a7-6db1-4457-b564-73c9e8cb509f` | 유닛 맞춤 | 76(유닛 16) |
| The Sun and the Moon | `1008b391-6cb1-412f-b054-974939c418f7` | 유닛 맞춤 | 96(유닛 20) |
| One, Two, Three | `b642c367-f195-4c99-bbc3-aa9914c1c765` | 유닛 맞춤 | 96(유닛 20) |
| The Sun and the Moon | `087d8a73-5c29-41ba-93b0-a7233ec8b278` | 유닛 맞춤 | 96(유닛 20) |
| I Can Run | `20d4f869-2729-45d6-8137-ca3a167b3242` | 유닛 맞춤 | 96(유닛 20) |
| My Ear | `e12bf339-936a-45e5-8c8a-a910649e7423` | 유닛 맞춤 | 96(유닛 20) |
| Big and Small | `53f314d0-57f3-4dc1-b4ef-cd3a7e7b2008` | 유닛 맞춤 | 96(유닛 20) |
| My Yellow Shoe | `81014e84-5d18-4303-9261-3d179c7b71aa` | 유닛 맞춤 | 96(유닛 20) |
| The Sea and the Snow | `746b9ae3-60fe-467c-9dc8-160f12c363c7` | 섬 2 유닛 맞춤(유닛 1) | 섬 1 코스표 밖(섬 2 책) |
| Mail Is Here! | `5764ad02-0dea-40cb-a73e-c5ef78c63265` | 섬 2 유닛 맞춤(유닛 10) | 섬 1 코스표 밖(섬 2 책) |
| The Daughter Can Dance | `e4124708-9939-41a5-b8bb-b83b9ed3e762` | 섬 2 유닛 맞춤(유닛 11) | 섬 1 코스표 밖(섬 2 책) |
| Is the Ring Here? | `a6b3439d-dd13-4c28-b98f-e9555c17b04b` | 섬 2 유닛 맞춤(유닛 12) | 섬 1 코스표 밖(섬 2 책) |
| Is It a Toy? | `b522b5cf-e88d-4f93-ab53-595a60f3d8ce` | 섬 2 유닛 맞춤(유닛 3) | 섬 1 코스표 밖(섬 2 책) |
| My Pencil and My Page | `b327f77d-bc05-46ff-b07d-f3b1348cabe7` | 섬 2 유닛 맞춤(유닛 4) | 섬 1 코스표 밖(섬 2 책) |
| A Nose Inside the Box | `ff36cd49-689c-472b-a176-bb4f3ba9cef1` | 섬 2 유닛 맞춤(유닛 5) | 섬 1 코스표 밖(섬 2 책) |
| Is a Toy Inside? | `392fa6ef-df1e-45ba-b532-6e471f4c5b8e` | 섬 2 유닛 맞춤(유닛 6) | 섬 1 코스표 밖(섬 2 책) |
| The King and the Camp | `d47d4c8a-8760-40da-ab04-60b8ef4287da` | 섬 2 유닛 맞춤(유닛 7) | 섬 1 코스표 밖(섬 2 책) |
| Is a Hero Here? | `5d79c1fa-c1a5-4cb6-be5a-08d50c33148a` | 섬 2 유닛 맞춤(유닛 9) | 섬 1 코스표 밖(섬 2 책) |

- 아직 안 열린 10차 후보 5권(Count Picnic · Hands Help · Move Together · Warm Cold · We Are a Family)과 섬 2 20권 · 섬 3 27권은 또렷한 벌 문장이 모자라 관문에서 걸렸다. 책 끝내기 차례로 12-25~12-31 안에 채워지는 어림(15차 진행 기록).

### 2026-12-23 개발 열림 — 읽어 줄 책 29권(열리는 책 10차)

- 관문 `readAloudGate` 통과 29/51 · 개발 발행 계획 sha `08eff4b94a9134160f79765827f8dd7f3e02f34354bad1d92522fa70e0464785` · 모두 `kind:'read_aloud'` · `dev_gates:['read_aloud']`(이끎 없음 — 앱 이끎은 읽지 않는다, §32).
- 유닛 맞춤 이야기 15 · 구간 가 14 · 다른 구간 0.
- 「처음 코스」 = 섬 1 코스 표(course-fit 155코스·31유닛)에서 그 책이 처음 나오는 코스 번호(유닛 첫날). 「섬 1 안 나옴」 = 구간 가 책이지만 지금 섬 1 코스의 낱말로는 처음 나오는 코스가 잡히지 않는 책이다. 구간 가 아이에게 `devOpenForIsland` 로는 열린다.
- 문장 클립 점검(적용 뒤 · 표본 8권 59문장, 열쇠 재사용 책 4 포함): 내려받은 바이트 sha 59/59 일치 · 러너(gemini-3.8-flash)와 다른 모델(gemini-pro-latest)로 받아 적어 글과 일치 59/59.

| 책 | bookId | 출처 | 처음 코스 |
| --- | --- | --- | --- |
| Pip and the Yellow Bag | `382995f1-ff44-4ffe-b7db-eeb8ca39c182` | 유닛 맞춤 | 21(유닛 5) |
| This Is My Head | `25a9c84a-d4bc-40d8-8be5-fb86ce2a8bb6` | 유닛 맞춤 | 31(유닛 7) |
| Breakfast | `148ddec6-7fa8-489d-94fe-2b8792e4430a` | 구간 가 | 41(유닛 9) |
| I Run and I Sit | `22883fe3-65d2-4bc6-96df-6c9d6515cb1c` | 유닛 맞춤 | 46(유닛 10) |
| A Horse and a Mouse | `b5f483d0-292d-4297-be6d-2c16bd661f02` | 유닛 맞춤 | 51(유닛 11) |
| Animal Sounds | `0e5d5e97-072d-4c3c-9629-4596ab8cdf77` | 구간 가 | 51(유닛 11) |
| Big Small | `b56d7db9-b15d-463a-b23a-eac262a5b493` | 구간 가 | 51(유닛 11) |
| Everyday Review | `025bcea7-9654-4489-8d80-7d54ddad576c` | 구간 가 | 51(유닛 11) |
| The Sun and the Moon | `47c13874-25ba-431a-8309-dd16425f4881` | 유닛 맞춤 | 51(유닛 11) |
| Animal Homes | `f002e755-5ab0-4b01-9c58-96f370e257c4` | 구간 가 | 61(유닛 13) |
| Color Room | `9eabc6f9-d32d-46a9-8b28-17bb5039ca71` | 구간 가 | 61(유닛 13) |
| I See a Mouse and My Shoe | `9d6fd43a-4c8a-4a61-ac77-5fd9af58de45` | 유닛 맞춤 | 61(유닛 13) |
| Look Listen | `fa8ad130-f2a6-4fbe-a35e-f7a5c8a4b160` | 구간 가 | 61(유닛 13) |
| My Hat and My Shoe | `c40d48bb-ce9c-45f9-968b-bddc945ef124` | 유닛 맞춤 | 61(유닛 13) |
| A Hot Cup | `9ddd2935-7d35-46c0-93f0-87e5cafca759` | 유닛 맞춤 | 71(유닛 15) |
| Bread and Milk | `6de8fc8b-615f-4365-85ce-5b49615ee3a6` | 유닛 맞춤 | 76(유닛 16) |
| Rain or Sun, I Am Happy | `c0617b0c-42ad-476f-8770-0495faa7c6ab` | 유닛 맞춤 | 76(유닛 16) |
| This Is My Arm | `ec2cae6b-8b2c-4d5d-bc47-a65641ac8525` | 유닛 맞춤 | 91(유닛 19) |
| Is This My Leg? | `16ff4a10-01c5-4130-92b1-3de7bf91489d` | 유닛 맞춤 | 96(유닛 20) |
| My Family and Our Car | `350419bc-c3f1-4ebd-95d9-b83973d5bc91` | 유닛 맞춤 | 96(유닛 20) |
| My Happy Family | `6b4a9585-8d1d-455c-8b3c-1317dac9b938` | 유닛 맞춤 | 96(유닛 20) |
| My Leg and Me | `e1e03e3a-30b4-465b-9bce-c0317c4d7422` | 유닛 맞춤 | 96(유닛 20) |
| Together Review | `b5af451b-f361-4ecc-b4b5-ff2d89fd76af` | 구간 가 | 96(유닛 20) |
| Feet Go | `bd130160-34f9-4f7c-a852-5d6c71c4049f` | 구간 가 | 섬 1 안 나옴 |
| Garden Trip | `af4dab62-3c86-4172-902b-da1b9488bbcd` | 구간 가 | 섬 1 안 나옴 |
| I Lost My Puppy | `46ea5250-0d41-4b94-ac0c-5fd7f416864f` | 구간 가 | 섬 1 안 나옴 |
| Island Review | `93a184a0-5730-4649-8bd9-a29f92e60057` | 구간 가 | 섬 1 안 나옴 |
| My school uniform | `fd2d88a0-8df9-41e9-bbef-c523b15b3963` | 구간 가 | 섬 1 안 나옴 |
| We Play to Learn | `655bb0f3-2072-4b2c-90f0-cd9bcd181d57` | 구간 가 | 섬 1 안 나옴 |

- 아직 안 열린 후보 22권(유닛 1~5 다섯 편 포함)은 낭독 또렷한 벌이 모자라 관문에서 걸렸다(narration.clear_all). 12-24 몫부터 책 끝내기 차례로 채운다.

## 합의 — 읽은 기록의 층 질문 판정 (2026-12-24 · DB 함수 · 꾸러미 칸 변경 없음)

- **작성 세션: 앱 세션** — 함수 변경 SQL·되돌리기는 앱 세션이 쓰고(play-method `scripts/db/play-method-round16/a-book-read-layer-questions.{up,down}.sql`, 12-24 05:07 작성 · 미커밋), 사용자 승인 뒤 적용과 앱 응답 보내기 고침도 앱 세션이 한다. 어드민 세션은 같은 SQL 을 따로 쓰지 않고, 꾸러미 데이터 모양 점검과 이 기록만 한다.
- 까닭(앱 15차 결함 2): `play_record_book_read` 가 응답을 `motto_questions` 로만 판정해, 그 칸이 없는 읽어 줄 책 층 책(§29)의 응답을 「Invalid responses」로 거절 → 읽은 기록 전체가 막힌다. 지금 앱은 그런 책(`layerQuestions`)의 응답을 비워 보낸다.
- 계약(칸 변경 없음 · 저장 모양 `{ index, choice, correct }` 그대로):
  - 판정 질문 = `motto_questions` 가 배열이면 그것(지금 그대로), 아니면 `read_aloud.version = 1` 의 `read_aloud.questions`.
  - 층 질문 응답 `index` = **`read_aloud.questions` 안 위치**(앱 화면 질문 목록의 위치가 아니다 — 앱 `readAloudLayerQuestions` 는 근거 클립 없는 질문을 빼므로 둘이 다를 수 있다. 앱은 화면 질문에 층 위치를 실어 보낸다).
  - `choice` = 아이가 고른 **삽화 번호**(그 질문 `choices` 안의 정수를 글자로, 예 `"3"`). 그림 주소를 보내지 않는다. `correct` = `choice` 가 `choices[answer]` 와 같을 때. `choices` 밖 값은 거절하지 않고 `correct:false`.
  - 질문 수 한도·하루 한 번·듣기만 규칙은 그대로.
- 차례: ① DB 함수 먼저(지금 앱 호출 — 층 책은 응답 `[]` — 은 바뀐 함수에서도 그대로 통과) → ② 앱이 층 책 응답을 보낸다. 되돌릴 때는 거꾸로: 앱 응답 보내기를 먼저 끄고 함수를 되돌린다(아니면 층 책 읽은 기록이 다시 거절된다).
- 어드민 점검(2026-12-24, 앱 파일 읽기만): up sha256 `00586f71b0b457673ab68c6f4d20aee5dd565a04ad357c7d829056cbfc8cf041` · down `3a0bc1e50efccc04b6b3ad7774be394567f317c38ba05c535a0246579bc6d996`(미커밋이라 승인 요청 때 다시 대조) · down 본문 = 지금 DB 함수 본문(prosrc md5 `2d75601e8e21eebdc8725fae6b55ee80`) 일치 · 개발에 연 꾸러미 64 중 층 질문 36권 모양(version 1 · answer 정수 · choices 배열 · answer < choices 길이) 어긋남 0. 11차 섬 2 유닛 맞춤 꾸러미도 같은 모양으로 만든다.

## 요청 (앱 세션이 적는다)

| 날짜 | 요청 | 이유 | 상태 |
| --- | --- | --- | --- |
| 2026-12-15 | 이끎 소리 — 색인(id 규칙) 기준 Gappu Can't Dance 1·Let's Count Legs 2·Angry Akku 2·The Mango Tree 3·Hugs in the City 3클립 없음. 그리고 `guide.voice` 칸이 11권 모두 비어 있음 | 앱은 판 1 §3 id 규칙으로 색인에서 찾아 쓰는 중 — 없는 순간은 글자만 | 대기 — TTS 하루 한도(Tier 1 · 100회/일). 한도가 풀린 뒤 차례 3 남은 클립과 함께 · `guide.voice` 는 검증 통과 클립이 생길 때 채운다 |
| 2026-12-15 | 이끎 책 낭독(`narration`)·쪽 글(`page_words`) — 11권 0 | 운영에서 섬 1~2 아이에게 열리지 않음(개발 발행은 「소리 없음」·삽화 alt 를 쪽 글로) | 계약 판 2 반영(2026-12-16, §10~§13 · 시범 12권 연출표 초안) — 소리 생성은 승인 ① 뒤 |
| 2026-12-15 | 수 낱말 클립 one~ten | 눌러 세기에서 누를 때마다 수 소리(지금은 화면 수만) | 계약 판 5 §15 — one~twenty 이어 세기 클립 `count/1-<n>`(n 1~20, `word/<수>` 대신). 대기열에서 생성 중(12-16 `count/1-18`), 색인 기록은 run 뒤 `publish --index --commit` |
| 2026-12-15 | 낭독·이끎 소리 항목에 `sha256`(파일 바이트) 칸 | 앱이 받은 클립을 해시로 대조해 어긋나면 「소리 없음」으로 다룸(B5·독립 검토 5) — 지금 계약에 칸이 없어 대조 불가 | 계약 반영(판 3 §7 색인 `sha256` 맵) · 값 채우기 도구 판 5 §16(`publish --index`, `narration_v2` 클립 sha256) — 실제 기록은 run 뒤 |
| 2026-12-15 | (완료 알림) 요청-to-app `today-book-server` 개발 발행 거르기 | `readableBundleRows` 로 넣음 — 운영·테스트에서 release:'dev' 제외(테스트 포함) | 앱 완료 |
| 2026-12-16 | `premeet.words[]` 에 발행 책 등장 권수(`book_count`, 선택) | STEM §3.4 「발행 책 3권 이상 낱말만 복습」(앱 D5) — 지금 칸이 없어 미리 만난 낱말은 복습에 하나도 올리지 않음. 칸이 오면 `planStoryMeet` review 로 연결 | 계약 판 5 §17 반영(`book_count?`, `readPremeet`·`withBookCounts`) — 꾸러미 값 채우기는 premeet 를 쓸 때 |
| 2026-12-16 | (앱 지시 2 대기) 낭독 `narration_v2` 가 실린 꾸러미 한 권 이상 · 색인 `clips['count/1-<n>']` 항목 · `premeet.words` 가 실린 꾸러미 | S1 두 벌 연결·S3 실제 소리 걷기·S4 사람 걸음 시간은 낭독 꾸러미, S2 수 소리는 색인 항목, S5 미리 만나기·복습은 premeet(`book_count` 읽기는 앱에 넣음)이 와야 한다 — 12-16 DB 꾸러미 13권 중 narration_v2 0 · premeet 0 | 대기 |
| 2026-12-16 | (앱 지시 2 P3·P2) 열린 바다 쓸 책 수(쓰임 판정 열린 바다 열의 발행 책)와 책의 StoryWeaver 단계(1~4)를 앱이 읽을 칸 | 지도의 열린 바다는 책 수 0이면 「곧 열려요」로 닫힘(지금 0으로 고정) · 보호자 「읽는 책의 단계」는 단계 이름만 보이고 책 단계 수는 비움 | 대기 |
| 2026-12-24 | (어드민 → 그래픽 세션) **unit-fit-breakfast**(Here Is My Bread) **p6** 「Is it my cake?」: 케이크가 탁자 뒤에 작게 놓여 「my」(앞에 크게) 단서가 약함 · **p7** 「It is our cake!」: 케이크만 확대돼 함께 먹는·나누는 단서가 없어 my/our 구별 불가 — 두 쪽 다시 그림 | 열리는 책 11차 두 AI 글그림 대조(`reviews/r11/page-art-{claude,codex}.json` · papercut `d45ddeed9`)에서 Codex(gpt-6.3-astra) fail · Claude 는 pass. 한 쪽이라도 fail 이면 그 책은 바꾸지 않는다 → 카드 그림 그대로 | 대기(그래픽) |
| 2026-12-24 | (어드민 → 그래픽 세션) **unit-fit-move-together**(I Run and I Sit) **p3** 「Down, down, down!」: Pip 이 공중에서 팔을 올리고 모자 떨어지는 선만 작아 1쪽 「Up」과 구도가 비슷 — 아래로 내려가는 방향이 한눈에 보이게 다시 그림 | 같은 대조에서 Claude(claude-sonnet-5-5) fail · Codex pass | 대기(그래픽) |
| 2026-12-24 | (어드민 → 그래픽 세션) **unit-fit-warm-cold**(A Hot Cup) 편 일관: 같은 방울·흰 줄 모자가 **p2 파랑(「I am cold in my blue hat.」) · p4 초록(「I see the moon, and I am cold.」)**으로 바뀜 — 질문이 파란 모자 쪽(p2)을 묻으므로 p4 도 같은 모자로 보이게(또는 다른 모자임이 분명하게) | Codex consistent false(Claude 도 같은 점을 적었으나 의도로 봄). consistent 도 통과 조건 | 대기(그래픽) |
| 2026-12-24 | (어드민 → 그래픽 세션) **unit-fit-feelings**(Rain or Sun, I Am Happy) **p3**: 질문 「비구름이 있는 그림은 어느 것인가요?」의 정답 쪽인데 빗방울만 있고 구름이 없음 — p3 에 비구름을 그려 넣기(질문 글은 꾸러미 정본이라 그림이 맞춘다) | Codex question_ok false · Claude 는 비 있는 쪽이 3쪽뿐이라 pass | 대기(그래픽) |
| 2026-12-24 | (어드민 → 그래픽 세션 · 알림) 11차에 바꾼 7권은 papercut **`d45ddeed9` 커밋 본** 그대로다. 그 뒤 작업 트리에서 다시 그린 **dress-up p1 · hands-help p2 · feet-go p2** 는 적용본과 다름 — 새 그림으로 바꾸려면 커밋 뒤 두 AI 대조를 다시 한다 | 미커밋 그림은 해시가 움직여 계획 sha 에 묶을 수 없음 | 알림 |
| 2026-12-24 | (어드민 → 그래픽 세션) **섬 2 낱말 247개 중 그림 칸이 없는 19개**(유닛 맞춤 이야기 쪽 그림으로 못 씀): 색 9 — red · blue(섬1-1) · pink · yellow · green · orange · brown · black · white(섬1-2) / 수 10 — one · two · three · four · five · six · seven · eight · nine · ten(섬1-3). 앱은 색·수 낱말을 그림 대신 색·도형 값으로 보여 줘 `PLAY_WORDS[w].picture` 가 없다. 이야기 쪽 그림용 **낱말 그림 칸**(색 = 그 색 하나가 분명한 사물 또는 색 덩어리 · 수 = 같은 사물 n개, 1~10) 19장 요청 — 섬 1~2 카드와 같은 4×4 시트 · 같은 그림체 | 그림 꾸러미 `picture-packet-isl2.mts` 실측: 247 중 그림 228 · 없는 19 = 위 목록 그대로. 지금은 색·수 쪽을 카드 사물의 실제 색·개수로만 써서 우회 | 대기(그래픽) |
| 2026-12-24 | (어드민 → 그래픽 세션 · 알림) **섬 3(파닉스 섬) 낱말 그림이 아직 없음** — 앱 `phonicsIslandWordArt()` 가 가리키는 `/kids/media/phonics-island/words-NN.webp` 가 어느 작업 공간에도 없다(섬 3 새 낱말 251개 모두 그림 0). 12차 섬 3 유닛 맞춤 이야기는 섬 1~2 카드 그림으로만 쓰고 섬 3 낱말은 생각·마음 말로 감쌌다 — 섬 3 그림이 생기면 쪽 그림을 그 낱말로 바꾸는 대조를 다시 한다 | `picture-packet-isl3.mts` 실측: 498 중 그림 228(모두 섬 1~2) | 알림 |
| 2026-12-24 | (어드민 → 그래픽 세션) **섬 3 급한 낱말 그림 40 — 13차 요청** — 섬 1~2 카드와 같은 4×4 시트·같은 그림체. 파일은 앱 `phonicsIslandWordArt()` 규칙 그대로: 낱말 순서 i(`PHONICS_ISLAND_ART_ORDER` = curriculum-plan 섬 3 유닛 newWords 순 · 0부터) → `/kids/media/phonics-island/words-NN.webp`(NN = floor(i/16)+1 두 자리)의 열 x = i%4 · 행 y = floor((i%16)/4)(0부터) · 같은 그림을 `/kids/media/phonics-island/pics/<낱말>.webp` 로도 자름. 아래 괄호 = (시트 열,행: 장면). 40개는 시트 01~16에 흩어져 있어 다른 칸은 비워 두고 자리만 지킨다. 유닛 순: [1 sh 낱말] ship(words-01 1,2: 파란 바다 위 빨간 큰 배 한 척(굴뚝 하나 · 돛 없음 — 섬 1 돛단배 카드와 구별)) · [2 ch 낱말] choose(words-02 0,0: 아이(여) 한 명이 앞에 놓인 사과 하나·바나나 하나 중 사과를 손가락으로 가리켜 고름) · lunch(words-02 2,1: 쟁반 하나에 점심 한 상: 밥 한 그릇·샌드위치 하나·우유 한 컵) · [3 th 낱말] weather(words-02 3,2: 해·구름·비 세 칸이 나란히 그려진 날씨판 한 장(세 칸 모두 보임)) · south(words-02 0,3: 지도 한 장: 아래쪽을 가리키는 빨간 화살표 하나와 그 아래 해·모래밭(위쪽은 비움)) · north(words-02 1,3: 지도 한 장: 위쪽을 가리키는 파란 화살표 하나와 그 위 눈 덮인 산(아래쪽은 비움)) · [4 두 글자 섞기 낱말] sing(words-03 3,0: 아이(남) 한 명이 입을 크게 벌려 노래하고 머리 위에 음표 셋) · bring(words-03 1,1: 아이(여) 한 명이 빵 접시 하나를 두 손에 들고 보는 사람 쪽으로 걸어옴) · [5 k 소리 낱말] kick(words-03 3,3: 아이(남) 한 명이 축구공을 발로 차는 순간 — 공이 발에서 떠나 날아감) · pick(words-04 0,0: 아이(여) 한 명이 나무에서 빨간 사과 하나를 손으로 땀) · [7 ng·nk 낱말] drink(words-04 2,2: 아이(남) 한 명이 파란 컵으로 물을 마심) · [8 l 이어 소리 낱말] play(words-05 3,0: 아이 둘(여·남)이 마당에서 빨간 공 하나를 주고받으며 놂) · clean(words-05 1,1: 정돈된 방: 이불 반듯한 침대·장난감은 상자 안·바닥은 비었고 반짝임 표시 셋) · clear(words-05 3,2: 창 하나 너머 구름 한 점 없는 파란 하늘과 해 하나(구름 없음이 핵심)) · [9 r 이어 소리 낱말] draw(words-05 0,3: 아이(여) 한 명이 크레용으로 종이에 집 하나를 그리는 중) · [10 s 이어 소리 낱말] score(words-07 3,0: 공 하나가 축구 골대 그물 안에 들어가 있고 아이(남)가 두 팔을 올려 기뻐함) · [11 끝 이어 소리 낱말] friend(words-07 3,2: 아이 둘(여·남)이 어깨동무하고 웃음) · [13 a_e 낱말] bake(words-08 0,0: 엄마와 아이(여)가 부엌 오븐 앞에서 장갑을 끼고 케이크 틀을 오븐에 넣음(부엌·오븐·굽기 셋이 한 장에)) · take(words-08 1,0: 아이(남) 한 명이 탁자 위 책 한 권을 들어 가방에 넣음) · make(words-08 0,1: 아이(여) 한 명이 점토로 눈사람 모양 하나를 손으로 빚는 중) · [14 i_e 낱말] write(words-08 0,3: 아이(남) 한 명이 연필로 종이에 글자 줄을 씀) · hike(words-09 2,0: 배낭을 멘 아이(여) 한 명이 산길을 걸어 오름) · [15 o_e 낱말] alone(words-09 1,2: 집 앞마당에 개 한 마리만 앉아 있음 — 사람 없음) · home(words-09 2,2: 빨간 지붕·문 하나·불 켜진 창 둘인 작은 집 한 채(home·house 둘 다 쓰는 집 그림)) · note(words-09 3,2: 노란 쪽지 한 장(짧은 줄 셋·하트 하나)이 냉장고 문에 자석으로 붙음) · phone(words-09 0,3: 손에 든 휴대 전화 한 대(화면 켜짐)) · [16 u_e·e_e 낱말] use(words-09 1,3: 아이(남) 한 명이 숟가락을 써서 그릇의 수프를 떠먹음) · [17 마법의 e 모음 낱말] game(words-10 1,1: 아이 둘(여·남)이 탁자에서 주사위 하나로 보드게임을 함) · skate(words-10 1,2: 아이(여) 한 명이 얼음 위에서 날 달린 흰 아이스 스케이트 한 켤레를 신고 탐(운동화 아님)) · [19 ai·ay 낱말] paint(words-11 2,0: 아이(남) 한 명이 붓으로 판자를 파랗게 칠하는 중 — 칠한 반·안 칠한 반) · [20 ee·ea 낱말] beach(words-11 2,3: 모래사장·파도·파라솔 하나인 바닷가) · [21 긴 o 낱말] goal(words-12 3,0: 흰 기둥과 그물인 축구 골대 하나(공 없음 — score 카드와 구별)) · tomato(words-12 2,1: 초록 꼭지가 달린 빨간 토마토 하나(감자와 헷갈리지 않게 둥글고 윤기)) · [22 oo·ew 낱말] fruit(words-13 0,1: 바구니 하나에 사과·바나나·포도 세 가지 과일) · [23 ou·ow 낱말] sound(words-13 1,2: 라디오 한 대에서 소리 물결 곡선 셋과 음표 하나가 나옴(소리 나는 표시가 핵심)) · [25 ar 낱말] market(words-14 1,0: 천막 지붕 가판대 둘에 과일·채소 상자가 놓인 시장) · [26 or 낱말] store(words-14 1,1: 간판·유리문·진열창이 있는 가게 한 채) · [27 er·ir·ur 낱말] shirt(words-15 0,1: 단추와 깃이 있는 파란 셔츠 한 벌) · [28 oi·oy·aw·au·al 낱말] oil(words-15 3,1: 노란 기름병 하나에서 프라이팬으로 기름이 한 줄기 따라짐) · [29 끝 y 낱말] party(words-16 3,0: 풍선 셋·케이크 하나·고깔모자 둘인 파티 탁자) | 12차 섬 3 이야기 30편(보류 10편)은 섬 3 낱말 그림이 0이라 바람·물음으로 감싸다 걸림. 점수 = ① 유닛 규칙 대표(0~3) + ② 보류 까닭 직접(3)·보류 본문(1) + ③ 그릴 수 있음(구체 2·상태 1·추상 0=제외) + ④ 앞 유닛((31−유닛)/10) + ⑤ 최종 30편 바람·물음 쓰임(횟수/2, 최대 3) · 되짚기 제외 25유닛마다 1위 + 전체 상위 15. rain(섬 1)·house·kitchen(섬 3 낱말 아님)은 home·bake 장면에 함께. 근거 `scripts/play/open-books/reviews/r13/isl3-urgent-art-40.json` | 대기(그래픽) |
| 2026-12-24 | (어드민 → 그래픽 세션) **섬 3 낱말 그림 40(papercut `ada624976`) 중 5 다시 그림** — Codex pass · Claude fail: **take**(탁자에서 집어 드는 순간이 안 보임) · **make**(빚는 것이 눈사람·점토로 안 읽힘) · **alone**(집이 없고 개 한 마리만이라 「dog」으로 읽힘) · **home**(「house」로 읽힘 — 불 켜진 창·문 앞 신발 같은 사는 곳 단서) · **use**(숟가락으로 먹는 장면이 「eat」으로 읽힘 — 도구를 써서 하는 일이 중심이게). 새 그림은 커밋 뒤 판정 JSON(sha256·must_show) 과 함께 | 그림 받기 규칙 첫 적용(`scripts/play/art-intake/packets/isl3-words-40/merge.json` · 두 AI 일치 35/40 · 받은 35) | 대기(그래픽) |
| 2026-12-24 | (어드민 → 그래픽 세션 · 사용자 결정 필요) **섬 3 낱말 그림의 그림체와 경로** — 40장이 납작한 벡터 그림(Codex 생성 때 섬 2 시트를 참고)인데 papercut `words/` 섬 1~2 그림은 펠트·종이 오림 질감. 또 papercut 은 `/kids/papercut/phonics-island/…` 에 두었고 앱 `phonicsIslandWordArt()` 는 `/kids/media/phonics-island/…` 를 가리킨다. 어느 그림체가 기준인지·어느 경로로 둘지 정해 주면 받은 35장을 그 자리로 옮긴다 | 같은 패킷 눈 확인 | 결정 대기 |
| 2026-12-25 | (앱 → 어드민) **섬 3 소리 735클립 모두 없음**(2026-12-25 22차 갱신 · 앞 700) — 낱말 350(교육과정 251 + 자주 쓰는 낱말 99 · die 는 활동에서 뺌 · 줄임말은 `words/don_t.wav` 꼴) · 퀴즈 150 · 책 쪽·문장 230(자주 쓰는 낱말 문장 `fsent-*` 68 포함 — 되짚기 유닛 과녁 36 더함) · 이끎 5(새 `guide-sentence-blank` 포함). 유닛별 목록은 아래 「섬 3 모자란 자산 목록 ①」 | 자주 쓰는 낱말 300 의 섬 3 몫 100 을 유닛 5일째(4번째 칸·새 7번째 칸)에 넣음 — 원고 정본 `phonicsIslandAudioManifest()` | 대기(어드민) |
| 2026-12-25 | (앱 → 그래픽 세션) **섬 3 그림** — 시트 words-06 없음(16칸) · pics/ 251 중 211 없음 · 자주 쓰는 낱말 그림 카드(P) 31칸 새 시트 **words-17·18**(기존 251칸 번호 그대로) + 같은 그림 pics/ 31. 칸별 목록 아래 ② | 그림 받기 규칙(커밋 해시 · 판정 JSON) 그대로 | 대기(그래픽) |
| 2026-12-25 | (앱 → 어드민) **섬 3 V0 사전 승인 확인** — 교육과정 251 + 자주 쓰는 낱말 100. 저장소 사본(`kcurr2022.json` 2026-12-13)으로는 251 중 V0 2 · 100 중 94 는 사본에 없음 → **DB 로만 확인 가능**. die(교육과정 제외 낱말)·colour·favourite·줄임말 13 의 사전 꼴 판단 포함. 아래 ③ | `gatePlayWords`(kid_core V0 + kid_safe)가 생산 관문 | 대기(어드민 · DB 확인) |
| 2026-12-26 | (앱 → 어드민) **섬 3 꾸러미 초안이 섰다 — 소리 735 가 남은 관문**(28차) — `node scripts/kids/phonics-island/build-release.cjs` 가 섬 2 개발 채널 꾸러미(c4808bc0…) 뒤에 섬 3 30유닛·150코스·30퀴즈를 붙여 `phonics-island-release@1`(manifest 2803b9ad…)을 만든다. 자주 쓰는 낱말 99 모두 활동에 있음 · 10.4 확인이 이 꾸러미의 섬 3 30유닛 끝에서 열림(확인 낱말 14 는 섬 1~3 어디서도 안 가르침 · 그림 14 있음). 없는 소리 735(낱말 350 · 책 230 · 퀴즈 150 · 이끎 5) 클립별 id·경로·원고는 `scripts/kids/phonics-island/missing-assets.json`(sha 4a6a371b…) `audio` | 파일이 다 서야 발행 후보가 된다(지금 상태 draft) · V0 사전 확인은 위 줄 그대로(DB) | 대기(어드민) |
| 2026-12-26 | (앱 → 그래픽 세션) **섬 3 꾸러미가 실제로 가리키는 그림 70 없음**(28차) — 시트 `words-06` · `words-17` · `words-18` 3장 + `pics/<낱말>.webp` 67장(경로 `/kids/media/phonics-island/…`). 앞 줄의 「pics 251 중 211」은 새 낱말 전부이고, 이 70 은 활동·퀴즈가 지금 쓰는 것만이라 꾸러미를 막는 몫이다. 목록 `scripts/kids/phonics-island/missing-assets.json` `picture` | 그림 받기 규칙 그대로 · 그림체는 납작한 그림체(12-24 결정) | 대기(그래픽) |
| 2026-12-26 | (앱 → 어드민) **낱말 색인 voice-g1-words.json 775 의 wav 가 git 에 없음**(28차) — main `8def30be7` 의 색인은 `/kids/media/voice-g1/word/*.wav` 775 를 가리키는데 그 파일은 main-serving 에 추적 안 된 채로만 있다(797 · `git ls-files` 0). 앱은 28차부터 들으며 읽기에서 누른 낱말을 이 색인으로 찾는다(책 판 → 쓰인 꼴 → 기본형, `pressWordClip`) — 파일 없는 환경에서는 문장 소리 대신 빈 소리가 된다. 커밋하거나 Storage 로 올려 색인 경로를 바꾸기 | 다른 세션 파일이라 앱이 옮기지 않음 | 대기(어드민) |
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
| 2026-12-24 | (어드민 → 그래픽 세션) **섬 3 낱말 그림 40(papercut `ada624976`) 중 5 다시 그림** — Codex pass · Claude(claude-opus-5-5) fail, Claude 판정 까닭 그대로: **take** 「남자아이가 빨간 책을 가방에 넣는 장면만 보이고 책이 탁자에서 들려 나오는 순간은 없다(탁자 위는 비었음) — put/pack 으로 읽기 쉽다」 · **make** 「연한 파란 두 덩이에 눈·코·단추가 없어 눈사람·찰흙으로 보이지 않고 꽃병·호리병처럼 읽힌다」 · **alone** 「개 한 마리는 맞지만 집이 보이지 않아(울타리·풀밭만) 집 앞마당이 빠졌고, 개가 즐겁게 웃어 alone 보다 dog 로 읽힌다」 · **home** 「장면 글은 충족하나 창 불빛이 약하고 일반 집 아이콘이라 house 로 읽는다 — home/house 구분 단서 부족」 · **use** 「숟가락으로 수프를 먹는 장면이라 eat(섬 1~2 낱말)·soup 이 떠오르고 use 는 떠오르지 않는다」. 새 그림은 섬 1~2 카드와 같은 납작한 그림체 · 정본 경로 `/kids/media/phonics-island/` · 커밋 뒤 판정 JSON(sha256·must_show) 과 함께(그림 받기 규칙) | 그림 받기 규칙 첫 적용(`scripts/play/art-intake/packets/isl3-words-40/merge.json` · 두 AI 일치 35/40 · 받은 35) · 17차 사용자 지시로 까닭 적음 | 대기(그래픽) |
| 2026-12-24 | (어드민 → 그래픽 세션 · 사용자 결정 필요) **섬 3 낱말 그림의 그림체와 경로** — 40장이 납작한 벡터 그림(Codex 생성 때 섬 2 시트를 참고)인데 papercut `words/` 섬 1~2 그림은 펠트·종이 오림 질감. 또 papercut 은 `/kids/papercut/phonics-island/…` 에 두었고 앱 `phonicsIslandWordArt()` 는 `/kids/media/phonics-island/…` 를 가리킨다. 어느 그림체가 기준인지·어느 경로로 둘지 정해 주면 받은 35장을 그 자리로 옮긴다 | 같은 패킷 눈 확인 | **결정(2026-12-24 사용자)**: 섬 3 낱말 그림은 섬 1~2 카드와 같은 **납작한 그림체가 맞다**(종이 공예 질감은 이야기 쪽 그림만) · 경로 정본 **`/kids/media/phonics-island/`**(앱 `phonicsIslandWordArt()` 그대로) — 그래픽 세션은 받은 35장을 이 경로로 커밋(같은 바이트면 sha 그대로라 다시 판정 없음) · 닫음 |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **Pip and the Yellow Bag**(`unit-fit-first-picnic` · 유닛 6) **p1–p6** | 옛 낱말 카드 그림 6/6 · 책 `382995f1-ff44-4ffe-b7db-eeb8ca39c182` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **The Sun and the Moon**(`unit-fit-everyday-review` · 유닛 12) **p1–p8** | 옛 낱말 카드 그림 8/8 · 책 `47c13874-25ba-431a-8309-dd16425f4881` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **I See a Mouse and My Shoe**(`unit-fit-animal-homes` · 유닛 14) **p1–p6** | 옛 낱말 카드 그림 6/6 · 책 `9d6fd43a-4c8a-4a61-ac77-5fd9af58de45` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **My Yellow Shoe**(`unit-fit-garden-trip` · 유닛 17) **p1–p6** | 옛 낱말 카드 그림 6/6 · 책 `81433e16-a65d-4b86-ac04-65e7d40b7cf5` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **Sun, Rain, and Me**(`unit-fit-outside-review` · 유닛 18) **p1–p8** | 옛 낱말 카드 그림 8/8 · 책 `5e4215a7-6db1-4457-b564-73c9e8cb509f` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **Is This My Leg?**(`unit-fit-look-listen` · 유닛 21) **p1–p7** | 옛 낱말 카드 그림 7/7 · 책 `16ff4a10-01c5-4130-92b1-3de7bf91489d` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **The Sun and the Moon**(`unit-fit-night-day` · 유닛 22) **p1–p6** | 옛 낱말 카드 그림 6/6 · 책 `1008b391-6cb1-412f-b054-974939c418f7` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **Bread and Milk**(`unit-fit-snack-party` · 유닛 23) **p2–p6** | 옛 낱말 카드 그림 6/6 · 책 `6de8fc8b-615f-4365-85ce-5b49615ee3a6` · 그래픽 manifest p1 pass(어드민 바꿈 몫 — 아래 줄) · p2 fail · p3~ pending · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **My Happy Family**(`unit-fit-together-review` · 유닛 24) **p1–p7** | 옛 낱말 카드 그림 7/7 · 책 `6b4a9585-8d1d-455c-8b3c-1317dac9b938` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **My Yellow Shoe**(`unit-fit-color-room` · 유닛 25) **p1–p7** | 옛 낱말 카드 그림 7/7 · 책 `81014e84-5d18-4303-9261-3d179c7b71aa` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **One, Two, Three**(`unit-fit-count-picnic` · 유닛 26) **p1–p7** | 옛 낱말 카드 그림 7/7 · 책 `b642c367-f195-4c99-bbc3-aa9914c1c765` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **My Family and Our Car**(`unit-fit-family-trip` · 유닛 27) **p1–p8** | 옛 낱말 카드 그림 8/8 · 책 `350419bc-c3f1-4ebd-95d9-b83973d5bc91` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **My Ear**(`unit-fit-animal-sounds` · 유닛 28) **p1–p7** | 옛 낱말 카드 그림 7/7 · 책 `e12bf339-936a-45e5-8c8a-a910649e7423` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **Big and Small**(`unit-fit-opposite-play` · 유닛 29) **p1–p7** | 옛 낱말 카드 그림 7/7 · 책 `53f314d0-57f3-4dc1-b4ef-cd3a7e7b2008` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **The Sun and the Moon**(`unit-fit-island-review` · 유닛 30) **p1–p8** | 옛 낱말 카드 그림 8/8 · 책 `087d8a73-5c29-41ba-93b0-a7233ec8b278` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 → 그래픽 · 요청) 섬 1 유닛 맞춤 이야기 쪽 그림 — **I Can Run**(`unit-fit-colors-race-01` · 유닛 31) **p1–p7** | 옛 낱말 카드 그림 7/7 · 책 `20d4f869-2729-45d6-8137-ca3a167b3242` · 그래픽 manifest 에는 pending 으로 올라 있음 · 1536×1024(다른 섬 이야기 쪽 그림과 같음) · 이야기 쪽 그림 그림체(종이 오림 질감) · **쪽 글 = DB `library_books.illustrations[].alt`(= 8차 통과본 `scripts/play/own-stories/unit-fit-passed-20261223.json` pages[].text) 그대로** · 커밋 뒤 판정 JSON(sha256) · 받은 뒤 어드민이 **두 AI 쪽 글그림 대조**(그림 받기 규칙) 통과 쪽만 바꿈 · 근거 `reviews/r23/isl1-story-motion/rows.json`(그래픽 `3dd243192`) | 기다림(그래픽 · 27차-6 다시 셈 그대로 — 그래픽 착수 `db13e4a16` · 커밋 manifest 는 아직 pending) |
| 2026-12-25 | (어드민 · 알림) 섬 1 유닛 맞춤 이야기 — 그래픽에 새 그림(pass)이 이미 있어 **요청하지 않는 쪽**: Bread and Milk(`unit-fit-snack-party` · 유닛 23) p1 — 두 AI 쪽 판정 뒤 어드민이 바꾼다(나머지 쪽이 오면 책 단위로 함께). 오늘 쪽을 바꾼 10편(유닛 1·3·5·9·10·13·15·16·19·20)은 새 그림 다 됨 — 꾸러미 새 revision 이라 낭독 듣기 판정(R14)을 다시 한다 | 같은 rows.json(`art_pass_not_in_db`) | 알림 |
| 2026-12-25 | (어드민 · 알림) **유닛 8 We Are a Family**(`unit-fit-my-family`) R14 듣기 판정 기록 없음(`audit_missing`) · clear 클립 없는 문장 p04s1·p05s1 — 그림은 새 그림 6/6 | 꾸러미 `f36fe08b` rev 2 draft · 개발 안 열림 | 기다림(어드민 — 클립·듣기 판정) |
| 2026-12-25 | (어드민 · 알림 · 27차-6) 섬 1 옛 그림 다시 셈 — **바뀐 것 없음**: 31편 중 새 그림 다 됨 15(97쪽) · 옛 그림 16편 111쪽 · 그래픽 요청 110쪽(위 16줄 그대로). 그래픽 HEAD `6e59faa63` 의 story manifest 가 `3dd243192` 와 바이트까지 같다(sha256 `9de21ae9…8811` · 그 뒤 26커밋은 섬 3·조각·도구). 그래픽은 착수함 — `_prompts9.json` 섬 1 16권 110쪽(`db13e4a16`) · 작업 트리 `_wip` 첫 그림(first-picnic 6 · everyday-review 8 · animal-homes 5)이 둘째 판정(Codex 한도) 대기 — 커밋 전이라 셈에 안 넣음. Bread and Milk p1(그래픽 pass)은 책 단위 바꾸기 규칙(`swap-pages-r9.mts` — 책의 모든 쪽 pass)이라 **바꿈 후보 아님** · p2–p6 오면 책째 두 AI 쪽 판정 → 계획 sha → 승인. 바꿈 후보 책 0 · 계획 없음 · §45 값 그대로 | `scripts/play/open-books/reviews/r27/isl1-old-art.{md,json}`(읽기만 도구 `isl1-old-art.mts` · DB·Storage 208쪽 전수 sha 일치) | 알림 |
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

### 섬 3 모자란 자산 목록 (2026-12-25 · 앱 세션 · 자주 쓰는 낱말 섬 3 몫 반영 뒤)

> 기준: `buildPhonicsIsland()` · `phonicsIslandAudioManifest()` · `phonicsIslandWordArt()`/`phonicsIslandFrequentArt()`(앱 `feat/play-integration` 작업 트리) 와 `apps/web/public/kids/media/phonics-island/` 실제 파일 대조. 섬 3 꾸러미는 아직 발행 경로에 없다(생성기·테스트만).

#### ① 소리(→ 어드민) — 클립 735개 · 있는 것 0 · 모자람 735 (22차: 되짚기 과녁 문장 `fsent-*` +36 · `words/die` −1)

- 역할별: 낱말 350(교육과정 251 + 자주 쓰는 낱말 99 · die 제외) · 퀴즈 150(check-<유닛>-<n> · 낱말 소리와 다른 목소리) · 책·문장 230(pair- 책 쪽 · sent- 문장 그림 · fsent- 자주 쓰는 낱말 문장 68 = 5일째 과녁 32 + 되짚기 과녁 36) · 이끎 5(guide-sentence-blank.wav · guide-sentence-picture.wav · guide-spell-pick.wav · guide-word-change.wav · guide-word-sort.wav). 원고는 `phonicsIslandAudioManifest()` 의 text 가 정본.
- 줄임말 낱말 소리 파일 이름은 ' 를 _ 로 쓴다(`words/don_t.wav` = 「don't」) — 앱 주소 규칙(`isKidsAsset`)이 ' 를 받지 않는다.
- 섬 1(`/kids/media/expansion/guide-*.wav`)·글자 섬(`/kids/media/letter-island/guide-*.wav`) 이끎 소리를 다시 쓰는 칸은 이 목록에 넣지 않았다.

| 유닛 | 클립 | 그중 자주 쓰는 낱말 새 클립 |
| --- | ---: | --- |
| 3-1 i3-l11-u1 | 40 | fsent-me · fsent-them · words/don_t · words/him · words/me · words/them |
| 3-2 i3-l11-u2 | 38 | fsent-more · fsent-oh · words/i_m · words/more · words/oh · words/us |
| 3-3 i3-l11-u3 | 37 | fsent-everyone · words/can_t · words/everyone · words/teacher · words/these |
| 3-4 i3-l11-u4 | 38 | fsent-best · fsent-something · words/best · words/different · words/something · words/through |
| 3-5 i3-l11-u5 | 37 | fsent-mama · words/birthday · words/colour · words/mama · words/special |
| 3-6 i3-l11-u6 (되짚기) | 45 | fsent-can_t · fsent-different · fsent-don_t · fsent-him · fsent-i_m · fsent-these · fsent-through · fsent-us (낱말 소리는 3-1~3-4 와 같은 파일) |
| 3-7 i3-l12-u1 | 33 | fsent-didn_t · words/beautiful · words/didn_t · words/mr · words/really |
| 3-8 i3-l12-u2 | 39 | fsent-i_ll · fsent-you_re · words/i_ll · words/ma · words/sometimes · words/you_re |
| 3-9 i3-l12-u3 | 37 | fsent-most · words/crocodile · words/goat · words/most · words/turtle |
| 3-10 i3-l12-u4 | 37 | fsent-outside · words/grandpa · words/hen · words/outside · words/scold |
| 3-11 i3-l12-u5 | 37 | fsent-those · words/mango · words/papa · words/those · words/tortoise |
| 3-12 i3-l12-u6 (되짚기) | 41 | fsent-grandpa · fsent-ma · fsent-mr · fsent-really · fsent-sometimes · fsent-special (낱말 소리는 3-5·3-7~3-10 과 같은 파일) |
| 3-13 i3-l13-u1 | 37 | fsent-everything · words/angry · words/butterfly · words/everything · words/mistake |
| 3-14 i3-l13-u2 | 38 | fsent-grandma · words/better · words/bigger · words/grandma · words/snail |
| 3-15 i3-l13-u3 | 33 | fsent-lay · fsent-quickly · words/later · words/lay · words/quickly · words/suddenly |
| 3-16 i3-l13-u4 | 32 | fsent-anything · words/anything · words/finally · words/himself · words/horn |
| 3-17 i3-l13-u5 | 33 | fsent-couldn_t · words/couldn_t · words/crow · words/feather · words/pumpkin |
| 3-18 i3-l13-u6 (되짚기) | 47 | fsent-better · fsent-bigger · fsent-finally · fsent-himself · fsent-later · fsent-mistake · fsent-papa · fsent-scold · fsent-suddenly (낱말 소리는 앞 유닛과 같은 파일) |
| 3-19 i3-l14-u1 | 37 | fsent-feeling · words/creature · words/feeling · words/firefly · words/someone |
| 3-20 i3-l14-u2 | 38 | fsent-cannot · words/cannot · words/coconut · words/dear · words/grandmother |
| 3-21 i3-l14-u3 | 35 | fsent-herself · words/golden · words/herself · words/sparrow · words/won_t |
| 3-22 i3-l14-u4 | 37 | fsent-enjoy · words/enjoy · words/flap · words/splash · words/trunk |
| 3-23 i3-l14-u5 | 32 | fsent-ha · words/bicycle · words/doesn_t · words/eagle · words/ha |
| 3-24 i3-l14-u6 (되짚기) | 45 | fsent-dear · fsent-doesn_t · fsent-flap · fsent-grandmother · fsent-someone · fsent-splash · fsent-won_t (낱말 소리는 3-19~3-23 과 같은 파일) |
| 3-25 i3-l15-u1 | 35 | fsent-favourite · words/bucket · words/favourite · words/kitten · words/warthog |
| 3-26 i3-l15-u2 | 36 | fsent-happily · words/everywhere · words/happily · words/hungry · words/yard |
| 3-27 i3-l15-u3 | 38 | fsent-i_ve · fsent-okay · words/glow · words/i_ve · words/okay (die 는 22차에 뺌 — 소리 만들지 않음) |
| 3-28 i3-l15-u4 | 34 | fsent-carefully · fsent-wonderful · words/carefully · words/loudly · words/roar · words/wonderful |
| 3-29 i3-l15-u5 | 37 | fsent-giggle · words/aren_t · words/farmer · words/faster · words/giggle |
| 3-30 i3-l15-u6 (되짚기) | 42 | fsent-aren_t · fsent-everywhere · fsent-faster · fsent-glow · fsent-loudly · fsent-roar (낱말 소리는 3-26~3-29 와 같은 파일) |

(유닛 칸은 그 유닛 코스·퀴즈가 부르는 클립 수 — 이끎 소리처럼 여러 유닛이 같이 쓰는 클립은 겹쳐 센다. 섬 전체 중복 없는 수는 위 합계.)

#### ② 그림(→ 그래픽) — 시트 3장(words-06.webp · words-17.webp · words-18.webp) · 낱말 그림(pics/) 242장 모자람

- **words-06.webp 없음** — 칸 16(순서 80~95): grow(0,0) · try(1,0) · cross(2,0) · travel(3,0) · pretty(0,1) · dry(1,1) · bright(2,1) · brave(3,1) · spaghetti(0,2) · swim(1,2) · stand(2,2) · smile(3,2) · speak(0,3) · study(1,3) · start(2,3) · stop(3,3).
- **pics/<낱말>.webp** — 교육과정 251 중 있는 것 40(13차 40장 · 그중 5장 다시 그림 요청 중) · 모자람 211. 유닛 순:
  - 3-1 i3-l11-u1: push · wash · finish · wish · short · shy · fresh · show · shop · cash (10)
  - 3-2 i3-l11-u2: chocolate · catch · watch · teach · touch · change · rich · cheap · chance · chair (10)
  - 3-3 i3-l11-u3: grandfather · think · thing · month · earth · birth · mathematics · thirst · marathon (9)
  - 3-4 i3-l11-u4: sandwich · hang · long · bath · strong · child · wrong · morning · clothes (9)
  - 3-5 i3-l11-u5: track · sick · check · ticket · chicken · collect · call · congratulate · come · college (10)
  - 3-7 i3-l12-u1: evening · song · spring · wedding · thank (5)
  - 3-8 i3-l12-u2: fly · climb · close · slow · glad · clever · place · plan · class (9)
  - 3-9 i3-l12-u3: cry · drive · print · grow · try · cross · travel · pretty · dry · bright · brave (11)
  - 3-10 i3-l12-u4: spaghetti · swim · stand · smile · speak · study · start · stop · stay · story · staff (11)
  - 3-11 i3-l12-u5: pants · walk · talk · hunt · send · find · want · fast · soft · kind · honest (11)
  - 3-13 i3-l13-u1: wake · save · hate · safe · late · same · case · name · age (9)
  - 3-14 i3-l13-u2: knife · like · ice · arrive · decide · nice · fine · time · life (9)
  - 3-15 i3-l13-u3: telephone · hope (2)
  - 3-16 i3-l13-u4: believe · future · introduce · compute (4)
  - 3-17 i3-l13-u5: line · side · base · sale · date · space (6)
  - 3-19 i3-l14-u1: say · wait · pay · gray · afraid · way · day · airplane · fail · holiday (10)
  - 3-20 i3-l14-u2: cheese · see · cream · meet · feel · need · street · beef · free · deep (10)
  - 3-21 i3-l14-u3: know · borrow · low · old · go · open · hold (7)
  - 3-22 i3-l14-u4: textbook · cook · look · good · cool · poor · afternoon · fool · tooth · school · new (11)
  - 3-23 i3-l14-u5: cloud · hour · power · town · flower (5)
  - 3-25 i3-l15-u1: hard · dark · large · far · apartment · part (6)
  - 3-26 i3-l15-u2: forest · form · floor · sport · board · corner · course · warm (8)
  - 3-27 i3-l15-u3: watermelon · hurry · turn · remember · skirt · first · number · center · return · cover · customer (11)
  - 3-28 i3-l15-u4: point · autumn · fall · tall · football · baseball · voice (7)
  - 3-29 i3-l15-u5: library · busy · lazy · ready · money · city · company · thirty · twenty · history · buy (11)
- **새 시트 words-17 · words-18 — 자주 쓰는 낱말 그림 카드(P) 31칸**(기존 251칸 번호 그대로 · 새 칸은 17번 시트부터, 같은 4×4·같은 그림체). 같은 그림을 `pics/<낱말>.webp` 로도 자른다. (시트 열,행):
  - 3-3 i3-l11-u3: teacher(words-17 0,0)
  - 3-5 i3-l11-u5: colour(words-17 1,0) · birthday(words-17 2,0)
  - 3-7 i3-l12-u1: beautiful(words-17 3,0)
  - 3-9 i3-l12-u3: crocodile(words-17 0,1) · goat(words-17 1,1) · turtle(words-17 2,1)
  - 3-10 i3-l12-u4: hen(words-17 3,1)
  - 3-11 i3-l12-u5: tortoise(words-17 0,2) · mango(words-17 1,2)
  - 3-13 i3-l13-u1: angry(words-17 2,2) · butterfly(words-17 3,2)
  - 3-14 i3-l13-u2: snail(words-17 0,3)
  - 3-16 i3-l13-u4: horn(words-17 1,3)
  - 3-17 i3-l13-u5: crow(words-17 2,3) · feather(words-17 3,3) · pumpkin(words-18 0,0)
  - 3-19 i3-l14-u1: firefly(words-18 1,0) · creature(words-18 2,0)
  - 3-20 i3-l14-u2: coconut(words-18 3,0)
  - 3-21 i3-l14-u3: sparrow(words-18 0,1) · golden(words-18 1,1)
  - 3-22 i3-l14-u4: trunk(words-18 2,1)
  - 3-23 i3-l14-u5: eagle(words-18 3,1) · bicycle(words-18 0,2)
  - 3-25 i3-l15-u1: kitten(words-18 1,2) · bucket(words-18 2,2) · warthog(words-18 3,2)
  - 3-26 i3-l15-u2: yard(words-18 0,3) · hungry(words-18 1,3)
  - 3-29 i3-l15-u5: farmer(words-18 2,3)
- 그림 아닌 자주 쓰는 낱말 69개(S·R·A·C·F·N)는 그림 칸을 두지 않는다(문장 속 듣고 고르기로만 쓴다).

#### ③ V0 사전 승인(→ 어드민) — 저장소 파일로는 확인 불가, DB 확인 필요

- 생산 관문은 `gatePlayWords`(DB `dictionary_kid_core` V0 + `kid_safe`)다. 저장소에 있는 것은 2026-12-13 읽기 사본 `scripts/kids/curriculum-v2/kcurr2022.json`(kidCore·kidSafe·kidVLevel) 뿐이라 **지금 승인 상태는 DB 를 읽어야 안다**. 아래는 그 사본 기준 참고값이다.
- 교육과정 251: 사본상 V0 통과 2(thank · play) · kid_core 이지만 V0 아님 7(push(V2·kid_safe 아님) · climb(V2·kid_safe 아님) · clever(V2·kid_safe 아님) · brave(V2·kid_safe 아님) · hunt(V2·kid_safe 아님) · fast(V2·kid_safe 아님) · flower(V2·kid_safe 아님)) · kid_core 아님(kid_safe 참) 139 · kid_safe 아님 103 · 사본에 없음 0 → **승인 요청 대상 249**.
- 자주 쓰는 낱말 100: 사본상 V0 통과 0 · kid_core 아님 3(through · colour · favourite) · kid_safe 아님 3(lay · trunk · die) · **교육과정 목록 밖이라 사본에 없음 94** → 전부 DB 에서 행 존재·뜻·kid_safe·V0 를 확인해야 한다.
- 확인 거리: **die**(교육과정 `KCURR1_EXCLUSIONS` 「죽음 — 5~8세 부적합」 · 앱은 문장 과녁으로 쓰지 않고 보기에만 둠) · **colour·favourite**(교육과정은 color·favorite 로 가르침 — 목록 철자 그대로 넣음) · 줄임말 13(don't · i'm · can't · didn't · i'll · you're · couldn't · won't · doesn't · i've · aren't …) 은 사전 행 꼴(줄임말 그대로인지 원형인지)을 어드민이 정한다.

| 유닛 | 자주 쓰는 낱말(형식) | 5일째 활동 |
| --- | --- | --- |
| 3-1 i3-l11-u1 | me(S) · them(S) · him(S) · don't(R) | 빈칸 「Look at me.」 / 빈칸 「I see them.」 |
| 3-2 i3-l11-u2 | oh(R) · more(S) · us(S) · i'm(R) | 빈칸 「Oh, it is a big ship!」 / 빈칸 「I want more cake.」 |
| 3-3 i3-l11-u3 | everyone(S) · these(S) · teacher(P) · can't(R) | 그림 잇기 teacher·grandfather / 빈칸 「Everyone can sing.」 |
| 3-4 i3-l11-u4 | best(C) · something(S) · through(S) · different(S) | 빈칸 「You are my best friend.」 / 빈칸 「I see something in the box.」 |
| 3-5 i3-l11-u5 | mama(F) · colour(P) · birthday(P) · special(S) | 그림 잇기 colour·birthday / 빈칸 「Mama, look at the moon!」 |
| 3-7 i3-l12-u1 | beautiful(P) · didn't(R) · really(S) · mr(F) | 그림 잇기 track·beautiful / 빈칸 「I didn't see the cat.」 |
| 3-8 i3-l12-u2 | i'll(R) · you're(R) · ma(F) · sometimes(S) | 빈칸 「I'll help you.」 / 빈칸 「You're my friend.」 |
| 3-9 i3-l12-u3 | most(S) · crocodile(P) · goat(P) · turtle(P) | 그림 잇기 crocodile·goat·turtle / 빈칸 「I like this one the most.」 |
| 3-10 i3-l12-u4 | hen(P) · outside(S) · grandpa(F) · scold(A) | 그림 잇기 spaghetti·hen / 빈칸 「Let's play outside.」 |
| 3-11 i3-l12-u5 | tortoise(P) · those(S) · mango(P) · papa(F) | 그림 잇기 mango·tortoise / 빈칸 「Look at those birds.」 |
| 3-13 i3-l13-u1 | mistake(S) · everything(S) · angry(P) · butterfly(P) | 그림 잇기 angry·butterfly / 빈칸 「I can see everything.」 |
| 3-14 i3-l13-u2 | grandma(F) · better(C) · bigger(C) · snail(P) | 그림 잇기 snail·knife / 빈칸 「Grandma, come and see!」 |
| 3-15 i3-l13-u3 | lay(S) · quickly(C) · later(S) · suddenly(S) | 빈칸 「The cat lay in the sun.」 / 빈칸 「Run quickly!」 |
| 3-16 i3-l13-u4 | anything(S) · himself(S) · horn(P) · finally(S) | 그림 잇기 ice·horn / 빈칸 「I do not see anything.」 |
| 3-17 i3-l13-u5 | crow(P) · feather(P) · pumpkin(P) · couldn't(R) | 그림 잇기 feather·crow·pumpkin / 빈칸 「I couldn't find my hat.」 |
| 3-19 i3-l14-u1 | firefly(P) · creature(P) · feeling(S) · someone(S) | 그림 잇기 firefly·creature / 빈칸 「I am feeling happy.」 |
| 3-20 i3-l14-u2 | cannot(S) · dear(S) · grandmother(F) · coconut(P) | 그림 잇기 cheese·coconut / 빈칸 「I cannot reach it.」 |
| 3-21 i3-l14-u3 | sparrow(P) · herself(S) · won't(R) · golden(P) | 그림 잇기 golden·sparrow / 빈칸 「She can do it herself.」 |
| 3-22 i3-l14-u4 | enjoy(S) · trunk(P) · splash(N) · flap(A) | 그림 잇기 trunk·textbook / 빈칸 「I enjoy my lunch.」 |
| 3-23 i3-l14-u5 | eagle(P) · ha(R) · doesn't(R) · bicycle(P) | 그림 잇기 eagle·bicycle / 빈칸 「Ha, that is funny!」 |
| 3-25 i3-l15-u1 | favourite(S) · kitten(P) · bucket(P) · warthog(P) | 그림 잇기 kitten·bucket·warthog / 빈칸 「Red is my favourite colour.」 |
| 3-26 i3-l15-u2 | yard(P) · happily(C) · everywhere(S) · hungry(P) | 그림 잇기 hungry·yard / 빈칸 「The dog wags its tail happily.」 |
| 3-27 i3-l15-u3 | die(S) · i've(R) · okay(S) · glow(A) | 빈칸 「I've got a new hat.」 / 빈칸 「Are you okay?」 |
| 3-28 i3-l15-u4 | wonderful(S) · carefully(C) · roar(A) · loudly(C) | 빈칸 「What a wonderful day!」 / 빈칸 「Hold the cup carefully.」 |
| 3-29 i3-l15-u5 | farmer(P) · giggle(A) · aren't(R) · faster(C) | 그림 잇기 farmer·library / 빈칸 「The babies giggle and play.」 |

## 판 기록

| 판 | 날짜 | 더한 것 |
| --- | --- | --- |
| 1 | 2026-12-15 | 꾸러미 모양(guide·loop·page_notes), 판정 함수 위치(loop-check.ts), 이끎 소리 id 규칙, 개발 발행 표시(release), 견본 3권 |
| 2 | 2026-12-16 | 책 낭독 두 벌 `elements.narration_v2`(story·clear, 연출표 direction), 소리 주소·sha256·길이·모델, 내려받기 규칙, pickClip(다시 듣기·따라 읽기·받아쓰기 = clear), 견본 narration-two-voice.json — 선택 칸, 판 1·3 견본 그대로 읽힘 |
| 3 | 2026-12-15 | 미리 만날 낱말 `elements.premeet`(readPremeet), 낱말 클립 id `word/<w>`·`word/<w>@<bookId>`, 색인 `sha256` 맵(선택), 층 표시 curriculum·story, `guide.names` 인물 이름 — 모두 선택 칸, 판 1 견본 그대로 읽힘 |
| 4 | 2026-12-16 | 다음 앱 층 `elements.next_app` 빈 자리(`readNextAppLayer`) — 선택 칸, 내용 미정, Play 는 읽지 않음 |
| 5 | 2026-12-16 | 수 이어 세기 클립 `count/1-<n>`(1~20) 색인 항목, 색인 `sha256` 맵·`narration_v2` 해시 채우기 도구, `premeet.words[].book_count`(발행 책 권수) — 모두 선택 칸, 앞 판 견본 그대로 읽힘 |
| 6 | 2026-12-16 | 탐험 유닛 `library_books.curation_metadata.play_stem_unit`(`ExplorationUnit` v1 · `readStemUnit`) — 다섯 걸음·보호자 칸·개정·관문, 견본 exploration-unit.json. 꾸러미 칸 변경 없음, 판 1~5 견본 그대로 읽힘 |
| 7 | 2026-12-17 | 글 없는 그림책 그림 설명 `elements.wordless`(scenes·judged, `isWordlessBook`·`checkWordlessLayer`) — 낱말 근거 = 그림 설명, 선택 칸, 앞 판 그대로 |
| 8 | 2026-12-21 | 본문 낱말 수 `word_count`(+`word_count_basis`)·묶음 `series` — 해시에서 뺌(옛 해시 그대로), 들머리 확인 `unit_precheck` 별도 묶음(정답·들을 낱말은 서버 전용, `precheckForScreen`) — 모두 선택 칸 |
| 9 | 2026-12-21 | 낭독 벌 `narration_sets`(해시에서 뺌, 이야기 벌 없으면 듣기도 또렷한 벌) · 열림 조건 낭독 = 또렷한 벌 모든 문장 · 개발 쓰임 판정 `play_usage.ai_agreement`(두 AI 일치, 운영은 사용자 확정 그대로) · 개발에서 열리는 책 `loadDevOpenBooks()` — 모두 선택 칸 |
| 10 | 2026-12-21 | 개발 열림 목록 `kind`(read_aloud · picture_walk) — 글 없는 책은 그림 산책으로 연다(낭독 조건 없음) · 선택 칸 |
| 11 | 2026-12-22 | 관문 나눔 — 읽어 줄 책 층 `read_aloud`(내용 질문·두 AI 판정·가리키기만) · 그림 산책 층 `walk` · 개발 발행 `dev_gates`(칸 없음 = 이끎) · `loadDevOpenBooks()` 새 관문 · 이끎 관문·운영 관문 그대로 — 모두 선택 칸 |
| 12 | 2026-12-22 | 개발 열림 `groups`·`usageBands`·`meaningLemmas`·`premeetWords` · 앱 고르기 `devOpenForIsland`(구간 밖 대체 금지) · 그림 산책 `walk.no_point`(「가리킬 것 없음」) — 모두 선택 칸 |
| 13 | 2026-12-22 | 앱의 그림 산책 「가리킬 것 없음」 쪽 다루기(§30) — 그림만 보여 주고 넘기기, 가리키기 물음·소리·기록 없음 · 칸 변경 없음, 앞 판 그대로 |
| 14 | 2026-12-24 | 이름 판정 규칙·목록 `data/names-v14.json`(§33) · 책마다 `premeet.names` 값 채우기(§34) · 개발 열림 `nameWords`·`listenReadChoice`(섬 4부터 95% 들으며 읽기 · 98% 혼자 · §35) · 자주 쓰는 낱말 300 확정안(§36) — 선택 칸, 앞 판 그대로 |
| 15 | 2026-12-25 | 꾸러미 `listen_read`(눌러 들을 낱말 `press_words` · `basis` · `checkListenRead`·`readListenRead` · 해시에서 뺌 · §37) · 개발 열림 `pressWords`·`listenReadChoice({ pressWords })`(§38) · 채우는 규칙·낱말 클립 `word/<w>` 별도 TTS 승인(§39) — 선택 칸, 앞 판 그대로 |
| 16 | 2026-12-25 | 읽어 줄 책·이끎 개발 발행 관문에 낭독 듣기 판정 기록(다른 모델 — 응답 `served_models` 포함 · 전수 · 같은 `clips_sha` · 뜻 어긋남 0 · §40) · 기록은 꾸러미 밖 `audit-records/<bundle_id>.json`(`narration-audit/1` · §41) · 도구 `narration-audit.mts`·발행 길(§42) · no_clip 은 까닭 아님(§12) — 꾸러미 칸 변경 없음, 앞 판 그대로 |
| 17 | 2026-12-25 | 보는 이야기 낭독 넘김표 — 섬 1 유닛 맞춤 이야기 31편(§43–45) · 시각 기준 = 문장 clear 클립 파일 안 0..seconds(쪽 wav 기준 `page_clear` 는 R14 밖) · R14 = `narrationAuditGate` 통과 · R17 = 그래픽 커밋 manifest·커밋 바이트·Storage 바이트 sha 가 DB 쪽 sha 와 같음 · 파일 `scripts/play/open-books/reviews/r23/isl1-story-motion/timetable.json` · **움직임 공장은 R14 통과 행만 쓴다** — 꾸러미 칸 변경 없음, 앞 판 그대로 |
| 18 | 2026-12-25 | 낭독 클립 찾기 규칙(§11 · §43) — 쓰는 쪽(움직임 공장·앱)은 책 폴더 경로 `/kids/media/narr/<책 id>/pNNs1-clear.wav` 를 짐작하지 않고 `narration_v2.sentences[].clear\|story` 의 `url`·`sha256` 을 읽는다(같은 글·목소리·말투·모델 클립은 여러 책이 함께 씀 — assemble dedupe · publish `selectSentenceClips` 열쇠 대체) · §45 값 다시 만듦(그래픽 `3dd243192`) — 꾸러미 칸 변경 없음, 앞 판 그대로 |
| 19 | 2026-12-27 | 열린 바다 「혼자 읽기」 관문(`elements.solo_read` · AI 한 번 · 낭독 없이 · 열린 바다만 · `DevOpenBook.kind 'solo_read'` · §46) · 섬 4·5·6 유닛 맞춤 이야기 90편 「소리 대기」 꾸러미와 유닛 → 책 표(§47) — 선택 칸, 앞 판 그대로 |


## 통과 원화의 앱 표시(2026-12-26)

- 기존 꾸러미·본문·낭독·정답 주소를 다시 발행하지 않는다. `reviewed-story-art.ts`는 알려진 자체 이야기 16권의 ID·쪽·문장 일치에 한해 로컬 `/kids/papercut/story/<id>/p<n>.webp`를 표시한다. 그림 질문은 표시 주소만 바꾸고 선택/정답의 원래 주소를 유지한다.
- 코스/오늘의 책 본문, 미리 만나기, 다시 말하기, 홈·하루 마침 표지에서 같은 통과본을 재사용한다. 섬 3 낱말 그림의 정식 앱 주소는 `/kids/media/phonics-island/`다(과거 그래픽 납품 영수증의 papercut 주소는 당시 커밋의 이력으로 보존).
- 원본 납품 SHA는 `delivery-r23.json`, 실제 앱용 변환본 SHA와 원본 연결은 `runtime-r24.json`이다. 두 영수증은 덮어쓰지 않는다. 이미지 생성·DB/Storage 재적재 없음.
