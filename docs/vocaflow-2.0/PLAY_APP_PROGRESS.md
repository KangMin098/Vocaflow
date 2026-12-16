# Play 앱 세션 진행 기록 (CLAUDE_CODE_PLAY_APP_SESSION_INSTRUCTION)

> 시작 2026-12-15. 출발값은 `apps/web/src/lib/play-content/guide-flow.ts` 한 곳(열기 30~45초 · 짚기 60~90초 · 따라 읽기 멈춤 1.3배 · 느리게 0.8 · 누구랑 사흘 같으면 안 묻기 · 기기 보관 20권 · 받아쓰기 다시 듣기 1번).

## 물결 1 — 실사 (2026-12-15)

| 갈래 | 확인한 것 |
| --- | --- |
| R1 오늘의 책 | `PlayTodayBook.tsx`(단계 `read·ask·done`), 승인 꾸러미만(`loadTodayBookShelf`), 정답은 `withoutAnswers`로 빼고 `checkTodayBookAnswer`로 서버 판정. 이어서 읽기는 오늘의 책에 없음(BookActivity 에만). 기록은 책 끝에 한 번 `play_book_reads` INSERT(갱신 권한 없음) |
| R2 계약·꾸러미 | 계약 판 0. 개발 DB 꾸러미 12권 — 「The Race」 approved(이끎 없음), 11권 draft rev 2 · AI 검수 3종 · 쪽 주석 `ai_review` · **`voice` 전부 null(이끎 소리 0)** · **낭독·쪽 글(page_words) 0**(쪽 글은 삽화 alt 에 원작 본문). `loop-check.ts` 없음 · `narration.ts` 없음 |
| R3 확인 활동 | 어드민 `CheckActivityPreview` 8종 — 판정이 각 컴포넌트 안(공용 함수 없음). 아이 화면 틀: 장면 순서(PickFrames), 듣고 찾기(ListenFindScene), 끌기+누르기 대체(ListenMoveScene). 세기 틀 없음. 영수증은 서버 재채점(`buildReceiptResponse`) |
| R4 재생 | `useKidsAudio` URL 재생 · `playbackRate` 있음 · `preservesPitch` 미설정(브라우저 기본). 옛 따라 읽기 = 쪽당 한 문장 · 낱말 시작 시각만(문장 시각 없음). 녹음·이어 듣기 `useCompareVoices`, 인식기 `SpeakCheck`(점수 없음). 패드 웹뷰의 음높이 유지는 **기기 미확인** |
| R5 받기·오프라인 | `lib/play-device`에 미리 받기·해시·보관 한도 없음. 오프라인은 웹 `/everyen/play` 전용(서비스 워커·암호 IndexedDB). **패드 앱 CSP `media-src 'self' data: blob:` — 스토리지 소리 주소 직접 재생 불가**(받아서 blob 으로 틀어야 함) |
| R6 보호자 | `KidsGuardian`(오늘/지난주 · 미션 · 알림), 주간 리포트 네 칸(`PlayWeeklyReport`), 칭찬 = `play_praise`(sun·heart·hug 셋, 글 없음) → 아이 우편(`PlaySpaces` inbox). 목소리 칭찬은 기기 안(IndexedDB) |

## 물결 2 — 뼈대 (2026-12-15)

| 갈래 | 파일 | 상태 |
| --- | --- | --- |
| L0 | `lib/play-content/guide-flow.ts`(출발값·상태 기계·이어 가기·사흘 규칙) · `guide-view.ts`(꾸러미→화면 값, 정답 제외, 임시 판정·한 줄) · `guide-moments.ts`(순간 기록 타입·포트·메모리 구현·이번 주의 순간) · `app/kids/_data/guide-server.ts`(개발 발행 가지) · `guide-actions.ts`(채점·기록·우편·보호자 한 줄) · `guide-moments-store.ts` | 시험 12 |
| A1·A2 | `components/kids/guide/GuideWho.tsx` · `AdultBand.tsx` · `GuideOpen.tsx` | 시험 5 |
| A3 | `GuideCheck.tsx`(눌러 세기·찾기·끌어 모으기+누르기 대체·쪽 넘기기·대어 보기·차례 놓기) | 시험 8 |
| A4·A5 | `GuideCompare.tsx`(나란히 보기·말 한마디) · `GuideLinkCard.tsx` · `PlayGuideMailCard.tsx` | 시험 4 |
| B1~B4 | `GuideBookReader.tsx`(네 방식·문장 불빛·눌러 다시 듣기·느리게 0.8·따라 읽기 멈춤·녹음·이어 듣기) · `lib/play-content/sentences.ts` | 시험 8 |
| 조립 | `GuideBookFlow.tsx`(누구랑→열기→읽기→짚기→끝→잇기) · `GuideHomeShelf.tsx`(홈 입구·우편 카드) · `PlayHomeView` 연결 · `useKidsAudio.play(src, {rate})` | — |

### 개발 발행 가지
- 서버 한 곳(`guide-server.ts`): `NODE_ENV`·`VERCEL_ENV` 가 production 이면 닫힘(시험 고정). 개발에서 `PLAY_DEV_GUIDE_CHILD_IDS` 에 있는 자녀만 「AI 검수 3종 승인 + 쪽 주석 확정」 draft 를 읽는다. 값은 `.env*` 가 아니라 개발 서버 기동 때 넘긴다.
- 낭독이 없는 개발 발행 책은 「소리 없음」으로 듣기·따라 읽기를 막고 같이 읽기·혼자 읽기만 연다. 기기 내장 음성으로 읽지 않는다. 운영에서는 낭독 없는 책이 섬 1~2 아이에게 나오지 않는다.

## 물결 3 — 걷기 (2026-12-15, 개발 서버 3001 · 테스트 자녀 · 순간 기록은 메모리)

화면: `output/claude-team/play-guide-walk-20261215/`(가로 `land-*`, 세로 `port-*`, 추가 책 `more-1~5/`, `count/`).

| 걷기 | 짚기 방식 | 결과 | 단계별 시간(ms) 누구·열기·읽기·짚기·끝·잇기 | 우편 |
| --- | --- | --- | --- | --- |
| 핍·가로 Sleepy Mr Sloth | 나란히 보기 | 끝까지 · 우편 카드 도착 | 1479 · 2064 · 10241 · 4903 · 1508 · 1982 | 0→1 |
| 핍·가로 Cube Cat, Cone Cat | 끌어 모으기 | 끝까지 | 1516 · 2118 · 13085 · 5658 · 1674 · 1957 | →2 |
| 핍·가로·비행기 모드 | — | 화면은 끝까지, 기록은 기기 보낼 함에 차례대로 담김 → 연결 뒤 홈에서 19건 차례 전송·DB 짚기·한 줄 생성 확인(12-15, B5 보낼 함) | 1492 · 1990 · 12038 · 5204 · 1487 · 1972 | 2 유지 |
| 어른·세로 (코코넛 책) | 끌어 모으기(바구니) | 끝까지 · 어른 띠 표시 | 1532 · 2008 · 11385 · 5091 · 1430 · 1954 | →3 |
| 어른→핍 넘기기·가로 (오리 책) | 끌어 모으기 | 짚기에서 넘기기 → 띠 사라짐 | 1544 · 2070 · 9647 · 6618 · 1473 · 1974 | →4 |
| 핍·가로 more-1·4 | 눌러 세기 | 끝까지 | 1608 · 2093 · 13463 · 5857 · 1493 · 1972 | →5·7 |

- 더해진 시간(이끎 순간 = 누구+열기+짚기+끝+잇기, 자동 걷기 기준): 약 12~14초. 사람 걸음은 열기 30~45초·짚기 60~90초 목표값으로 따로 잰다(학습자 실측 없음 — LIVE_UNVERIFIED).
- 미리 받은 크기: 0(B5 미구현).
- 걷기에서 고친 것: ① 늦게 온 「이어 가기」 답이 아이가 고른 뒤 흐름을 「누구랑」으로 되돌림 → 아이가 한 걸음 움직이면 무시 ② 순간 기록을 동시에 읽고-고쳐-써 짚기 기록이 지워져 우편 한 줄이 안 생김 → 기기 쪽에서 한 줄로 세움 ③ 나란히 보기·잇기·우편 카드 CSS 미적재 ④ 가로 패드에서 짚기 그림이 화면을 채워 고르는 칸이 접힌 아래로 밀림 → 그림 높이 56svh.
- 남은 걷기 결함: 어른·세로 Cube Cat 한 번 시간 초과(재현 안 됨), 「How many cats?」 한 번 걷기 스크립트가 고른 뒤 다시 눌러 실패(그림 높이 수정 뒤 그 책 재걷기 못 함 — 홈은 다음 한 권만 보여 책을 고를 수 없음). 우편 목록이 7개로 잘려 8권째부터 읽은 책이 다시 「다음 책」으로 나온다.

## 독립 검토 7항목 (별도 에이전트, 2026-12-15)

| 항목 | 판정 | 조치 |
| --- | --- | --- |
| 1 어림 채점 금지 | PARTIAL→고침 | 나란히 보기의 「맞혔네/달랐네」를 같은 말 하나로. `matched`는 보호자 「이번 주의 순간」 정렬용 기록으로만 남김 |
| 2 정답 미전송 | PASS(조건부) | 세기 단추 수가 쪽 주석 수에서 나옴 — 주석 = 정답 대상이면 드러남 → 계약 요청(보기 수 분리) |
| 3 부모 미참여 동일 | PASS | — |
| 4 개발 발행 운영 차단 | PASS | — |
| 5 낭독 없음·해시 불일치 기기 음성 금지 | PARTIAL | 기기 음성 0. 해시 대조는 B5(미리 받기)에서 — 남음 |
| 6 계약·어드민 파일 불변 | PARTIAL | HANDOFF 수정은 지시서가 허용한 「요청」 칸 3행뿐 |
| 7 금지 입력·64px·누름 대체 | PARTIAL→고침 | 낱말 단추 48→64px. 끌기 전부 누름 대체 있음 |

남은 결함: 바구니 이름이 이름순 첫 묶음(D5, 안내 UX) · 말 한마디 다시 듣기 클립 없음(수 낱말 클립 요청과 같음) · 순간 기록 메모리(승인 ① 대기).

## 물결 4 — 보호자 한 줄·돌려주기 (2026-12-15)

- A6: 보호자 안내 맨 위 `GuardianGuideToday` — 오늘 한 줄 + 돌려주기 셋(책의 고정 보기 번호만 서버로, 자유 글 없음) → `moments.reply` → 아이 우편 카드에 하트 한 줄. 이번 주의 순간(오늘 것 뺀 최대 셋, 달랐던 것 먼저). 책 시작 기본값(어른 한국어·어른 영어·핍) 기기 저장.
- 부모 한 줄 조사: 받침 어림(한글 글자·숫자 읽는 소리·영어 끝 자음)으로 이/가·이라고/라고·이었/였 등을 맞춤.
- 화면: `guardian-01-today.png`·`guardian-02-replied.png`(실제 DB 행 → 고르기 → 「아이 우편함에 …가 갔어요」).
- 관찰: 서버 액션이 한 줄로 처리돼 보호자 한 줄이 몇 초 늦게 뜬다. 색인(voice-g1.json)에 있는 `guide/9cd66f38…-pip-open.wav` 파일이 없어 404 반복 → 계약 요청.

## 물결 5 — 스스로 판정의 계단·나무 반영 A7 (2026-12-15)

- `guideGrowthReceipts`(lib/play-content/guide-moments.ts): 짚기 첫 응답 = 그 섬 계단 과제 하나(섬 1~2 `listen-find` 듣기, 섬 3+ `read-pick` 읽기). 스스로 = 도움 없이·처음 본 책. 말 한마디는 인식기가 처음에 알아들은 것(heard)만 말하기(`repeat`). 어림·이끈 이·보호자 돌려주기는 넣지 않음(부모 없이도 같은 성장).
- `readPlayGrowth`가 `play_guide_moments`를 더해 나무·계단·「지난 7일 스스로」를 계산(못 읽으면 빼고 그대로). 짚기 기록에 섬을 남김 — 섬을 모르는 옛 행은 세지 않음.
- 검증: 단위 시험(계단 수 듣기 1·읽기 1, tried 는 말하기 아님) · 실제 걷기 행에 island 2 저장 확인.
- 걷기 스크립트: 끌어 모으기에서 이미 담긴 자리를 다시 누르던 문제 수정, 실패 때 화면 저장. 끌어 모으기 책은 걷기가 가끔 멈춤(재시도로 통과) — 원인 미확정.

## 되먹임 계약 대응표 (PLAY_GUIDE_FEEDBACK_CONTRACT §2 ← 앱 기록)

계산: `lib/play-content/guide-feedback.ts guideFeedbackAggregate` — 한 아이 한 책은 최근 읽기 하나. 보내기는 단계 G.

| 계약 값 | 앱 기록(`play_guide_moments.moments`) | 비고 |
| --- | --- | --- |
| `children` | 책별 서로 다른 `child_id` 수 | |
| `leadShare.parent / pip / later` | `lead`·`handedToPip`·`reply` — 어른이 끝까지 → parent, 핍(넘김 포함) + 보호자 돌려주기 → later, 그 밖 핍 → pip | 「나중에」 해석은 앱 쪽 정의 — 계약 정본 확인 필요 |
| `openChoiceShare` | `estimate` 값별 비율 | 계약은 「그림 쪽 번호」라 했으나 앱 보기는 값(수·낱말) — 키 형식 확인 요청 |
| `loopKind` | 꾸러미 `guide.loop.kind` | |
| `estimateDiffShare` | `matched === false` / 어림 있는 행 | |
| `checkFirstTryShare` | `check.correct && !check.assisted` / `check` 있는 행 | |
| `pointChangedShare` | 0(섬 1~3 고리) | 계약대로 어드민이 읽지 않음 |
| `linkDidItShare` | `linkDoneAt` 있음 / 끝까지 본 행 | |
| `parentReplyShare` | `reply` 있음 / 끝까지 본 행 | |
| `finishedShare` | `laterLine` 있음(책 끝 + 짚기) / children | |
| `prelearnedFirstCorrect` | 0 — 미리 만날 낱말 미구현(STEM L6) | |

## 물결 6 — 리포트 F · 목소리 칭찬 잇기 (2026-12-15)

- F: 지난주 리포트 아래 `GuideWeekReport` — 「이번 주의 순간」(달랐던 것 먼저 셋)·「이번 주에 한 생각」(질문 → 아이가 미리 고른 것, 맞고 틀림 표시 없음).
- A6 목소리: 돌려주기를 고르면 「목소리로도 칭찬하기」가 보호자 목소리 칭찬 녹음 칸으로 데려간다(기기 안 녹음 그대로).

## 임시 어댑터 (계약 판이 오면 없앨 것)

| 어댑터 | 자리 | 없앨 때 |
| --- | --- | --- |
| 개발 발행 판단 `isDevReviewedDraft`(release 표시 없는 AI 검수 draft) | `app/kids/_data/guide-server.ts guideReadable` | DB 에 `release:'dev'` 꾸러미가 생기면 |
| ~~순간 기록 메모리 저장~~ → `play_guide_moments` 실제 저장(걷기로 행·우편 확인) | `guide-moments-store.ts` | 없앰 |
| 쪽 글 = 삽화 alt | `guide-server.ts bundleToGuideBook` | 판 2의 쪽 글·낭독 |
| 두 벌 소리 = 한 벌(`data-single-voice`) | `GuideBookReader.tsx` | 판 2의 또렷한 낭독 |

## 계약 판 1 반영 (작업 중 도착)

- 판정: `guide-view.ts judgeGuideCheck` 가 `loop-check.ts`(judgeTapCount·judgeTapFind·judgeDragGroup·judgePick·judgeOrderScenes)를 그대로 부른다 — 앱 쪽 판정 로직 0. 앱이 하는 일은 응답 인코딩(["7"]·["i3"]) 풀기만.
- 넘겨 찾기: 판 1대로 쪽 번호가 아니라 쪽 주석 이름(pageTurnLabels 차례)을 고른다.
- 개발 발행: `release:'dev'` + 개발 환경(`isReadableRelease`) 위에 테스트 자녀 조건을 더한다.
- 이끎 소리: `guide.voice` 가 비어 있으면 id 규칙 `guide/<bookId>-<순간>` 으로 색인을 찾는다(6권 전부, 5권 일부).

## 계약 요청 (PLAY_CONTRACT_HANDOFF 「요청」 칸)

1. 이끎 소리 빠진 클립(5권 11클립)과 `guide.voice` 칸 채우기.
2. 이끎 책 낭독(`narration`)·쪽 글(`page_words`) 0권 — 섬 1~2 아이에게 실제로 열리려면 필요.
3. 색인에 있으나 파일 없는 이끎 클립(예 `guide/9cd66f38-…-pip-open.wav` 404).
4. 수 낱말 클립(one~ten) — 눌러 세기에서 누를 때마다 수 소리.
- (철회) loop-check.ts·page_turn 정답 형태 — 판 1로 해결.

## 승인 ① (DB) — 적용 2026-12-15

`supabase/migrations/20261215140000_play_guide_moments.sql`(sha256 `72e413419b79efe9905df6394c6f3a3ea907d1dc444c065b5fda05e2041fd2fb`). `play_book_reads` 에 열을 더하는 대신 작은 표 — `play_book_reads` 는 책 끝 한 번 INSERT 표(갱신 권한 없음)라, 도중 이어 가기·「해 봤어요」를 담으면 읽기 시작에 「읽은 책」 행이 생겨 오늘의 책 예산 계산이 바뀐다.

## 남은 것

- 물결 3: V1 실제 저장(승인 뒤) · V2 걷기(패드 가로·세로, 핍·어른·고리 셋·비행기 모드) · V3 시간 재기 · V4 회귀 · 독립 검토 7항목.
- B5 받기(미리 받기·해시·20권·오프라인, 패드 CSP 때문에 blob 재생) · A6 보호자 화면 한 줄·돌려주기 연결 · A7 스스로 판정의 계단·나무 반영 · 보호자 기본값 설정 화면 · 단계 E·F.
- 단계 D·G·H: 자리만(만들지 않음).

- 12-15 B5 보낼 함: `guide-outbox.ts`(자녀당 60건·3회 실패 버림·한 번에 한 비우기·보낸 것만 빼기) · 성장 허브 동기화에서 제외(LOCAL_ONLY — 안 빼면 서버 상태가 비운 함을 되살림) · 한 건 10초 넘으면 실패로 셈. 미리 받기·해시 대조는 낭독 파일 뒤로 남음.
- 12-15 V4 누름 대상: 홈·누구·열기·읽기 11쪽 실측 44px 미만 0(짧은 낱말 버튼 최소 폭 48px로 보정, `scripts/play/walk/guide-tap.cjs`). 섬 1~2 코스 JSON 변경 0(220fc090b~1..HEAD).
- 12-15 V4 누름 대상(계속): 핍·가로 한 권 누구→열기→읽기→짚기→끝→잇기 단계별 44px 미만 0(`GUIDE_TAP=1 guide.cjs`).
- 12-15 V4 회귀: components/kids·app/kids 1419/1419 통과, play-content 938/939(실패 1은 다른 세션 원화 해시), tsc 이끎·허브 영역 오류 0 → V4 충족(이끎 없는 책은 기존 컴포넌트 테스트로 확인, 화면 걷기 아님).
- 12-15 단계 E 받아쓰기 셋(듣고 빈칸 채우기·낱말 쓰기·문장 만들기): 책 끝 고르면(건너뛰기 가능) · 낭독 있는 한 문장 3~7낱말 쪽 · 누름 조각만 · 서버가 책 본문으로 판정(`checkGuideDictation`) · 처음+다시 듣기 1번까지 도움 아님 · 쓰기 성장 받기(letter-tiles/sentence-build/spell-pick). CODE_DONE(테스트 8). LIVE_UNVERIFIED — 개발 책 낭독 클립이 없어 화면에 나오지 않음(기기 음성 금지, 요청표의 낭독 항목에 묶임).
- 12-15 STEM L6 규칙(`story-meet.ts`): 미리 만나기 관문 통과·모르는 낱말만·책당 8·하루 새 낱말 12 상한, 3권 이상만 간격 복습, 추상 낱말은 장면 고르기, 사다리 1,600 뒤 500씩, 탐험 걸음 1 채점 없음·3~5만 스스로. CODE_DONE(테스트 6). 화면 연결은 관문 통과 낱말(dictionary_kid_core play_story) 0건 — 어드민 L4 쓰기(승인 ②-1) 뒤.
- 12-15 STEM L6 그림 산책: 읽기 방식 다섯째 「그림 산책」(글 숨김·소리 없음·채점 없음, readMode 'walk' 저장). CODE_DONE(리더 테스트 4).
- 12-15 STEM L6 나눠 읽기: 섬 한 번 길이 한도(150·350·650 낱말)를 넘는 책은 쪽 경계에서 부분으로 나누고 새 부분 앞에 쉬어 가기 자리(`readingParts`). CODE_DONE.
- 12-15 STEM L6 미리 만나기 화면(`GuideStoryMeet`): 낱말마다 소리 한 번 + 그림, 추상 낱말은 쪽 그림 둘 중 장면 고르기(채점·숙달 산입 없음), 클립 없으면 소리 단추 끔. 섬 1~2 하루 상한 8 반영. CODE_DONE(테스트 4+1). 책 흐름 연결은 관문 통과 낱말 데이터 뒤.
- 12-15 걷기 결함 고침: ① 우편이 7개로 잘려 8권째부터 읽은 책이 다시 「다음 책」으로 나오던 것 → 서버는 최근 200개를 주고 화면만 7개(`GUIDE_MAIL_SHOWN`), 다음 책 판정은 전부로 ② 바구니 이름이 이름순 첫 묶음이라 질문과 어긋날 수 있던 것(D5) → 묶음 이름을 빼고 「바구니」만(맞는 묶음은 정답이라 내리지 않음). 이끎·홈 테스트 477+9 통과.
- 12-16 계약 판 3 반영: `elements.premeet` → 책 흐름 「누구랑 → 미리 만나기 → 열기」(`premeetWords`, readPremeet 사용). 장면 그림 = 낱말이 처음 나오는 쪽 그림, read_as 면 책 속 클립만, 낱말 클립은 색인 `word` 맵(`wordClipSrc`) — 없으면 글자만. 섬 1~2 하루 8 상한. 아는 낱말 거르기는 「내 단어」 연결 전까지 안 함(남음). 인물 이름(names) 소개 화면은 아직. CODE_DONE(테스트 3 + 이끎 38). LIVE_UNVERIFIED — premeet 가 든 꾸러미 0권.
- 12-16 B5 소리 해시 대조(`lib/play-device/clip-verify.ts`): 책을 열 때 낭독·이끎·낱말 클립을 미리 받아 sha256 대조(색인 판 3 `sha256` 맵 → 없으면 `clips[id].sha256`). 어긋남·못 받음은 틀지 않음(기기 음성 없음, 콘솔 기록), 해시 있는 클립은 대조 뒤에만 재생, 해시 없으면 건너뜀(계약). 지금 이끎 클립 61개 모두 해시 있음 — 실제 파일 59 일치·0 불일치·2 파일 없음. 재생은 원래 주소(읽기 불빛 유지, 받은 바이트는 브라우저 캐시). CODE_DONE(테스트 4 + 이끎 49). 남은 것: 보관 20권·내일 책 미리 받기·대조 기록을 서버로.
- 12-16 미리 만나기 「내 단어」 거르기: 지금 아는 낱말 ∪ 한 번이라도 기억한 낱말(`loadPlayGrowth` knownWords·learnedWords)을 빼고 상한을 건다. 미리 만날 낱말이 있는 책이 있을 때만 성장 기록을 읽고, 못 읽으면 거르지 않음. CODE_DONE(테스트 +1, _data 446 통과).
- 12-16 어휘 상한 확장: ① 다시 만나기 하루 2개 고정 → 밀린 낱말 수의 1/5(올림), 2~8개(`reviewDailyLimit`). 새 낱말이 하루 12개까지 들어오는데 복습이 2개면 밀린 낱말이 끝없이 쌓였다. 서버 판정도 같은 묶음(고정 2면 3번째부터 거절), 떠올리기 몫 20은 그대로(+8) ② 성장 바닥 낱말 목록 2,000 → 4,000(사다리 2,100·2,600… 너머 기억한 낱말이 목록에서 빠지던 것). 6,000은 허브 상태 DB 검사 96KB에 닿아(≈80KB) 4,000(≈53KB)으로. 시즌 스냅샷 600은 목록 대신 수로 세는 대체가 있어 그대로. 바꾸지 않은 것: 미리 만나기 책당 8·하루 새 낱말 12(섬 1~2는 8) — 설계 §3.4 인지 부하 출발값이며 낱말 총량이 아니라 하루 속도 상한. 테스트 498 통과.
- 12-16 D1 미리 만난 낱말 기록: 미리 만나기를 마치면 순간 기록 `met`(소문자)에 남긴다 — 서버는 그 꾸러미 premeet 에 있는 낱말만 받는다(`acceptMet`). 채점·간격 복습 근거가 아니어서 나무의 「만난 낱말」 수에만 더한다(아직 기억 기록이 없는 것만). DB 변경 없음(play_guide_moments jsonb). 테스트 500 통과.
- 12-16 D2 하루 새 낱말 실제 값: `newWordsToday` = 기록상 첫 만남이 오늘(한국 날짜)인 낱말 ∪ 오늘 미리 만난 낱말(전에 만난 것 제외). 성장 `newToday` 로 내려 미리 만나기 상한(`planStoryMeet` newToday)에 쓴다 — 오늘 코스에서 새 낱말을 많이 만났으면 책 앞 미리 만나기가 그만큼 준다. 테스트 448 통과.
- 12-16 D3·D4 오늘의 책 순서(`orderGuideBooks`, 안정 정렬): ① 책의 새 낱말(모르는 미리 만날 낱말)이 오늘 남은 몫(하루 상한 − newToday)에 들어가는 책 먼저, 넘는 책은 뒤로 ② 섬 3부터 아는 낱말(내 단어 ∪ 그 책 미리 만날 낱말)로 덮는 비율(`bookCoverage`, 기능어 제외 — 모토 §8.3과 같은 함수) 높은 책 먼저. 섬 1~2는 비율 기준 없음(§8.3 보완). 책이 둘 이상일 때만 성장 기록을 읽고, 못 읽으면 지금 순서. 테스트 450 통과.
- 12-16 D5 보류: 발행 책 3권 이상 낱말만 복습 — 계약에 권수 칸이 없어 요청(HANDOFF 2026-12-16). 그 전까지 미리 만난 낱말은 복습에 올리지 않음(잘못 오르는 일 없음).
- 12-16 D6 이름 소개: 미리 만나기 첫 화면에 이 책의 사람·장소 이름(판 3 `premeet.names`, 최대 6) — 낱말 수에 넣지 않고 소리 없음(글자만). 이름만 있는 책도 미리 만나기 단계가 열림. 테스트 11 통과.
- 12-16 D7 낱말 사다리: 600 뒤 800·1000·1300·1600, 이어 500씩 끝없이(`WORD_MILESTONES_LADDER`) — 배지·나무는 기존 WORD_MILESTONES 그대로
- 12-16 D8 보호자 칸 「책 앞에서 만난 낱말」: 낱말마다 층(교육과정/이야기 낱말) 표시(guide 행 `moments.met` × 팩 `premeet` 층)
- 12-16 C3 해시 불일치 기록: `play_clip_check {result: mismatch|fetch, kind: guide|word|narration|other}` — id·책 id 는 보내지 않음. DB 허용 목록은 20261216120000 으로 적용(12-16 사용자 승인 · sha256 5ff79464… · 허용 158종 = 실측 138 + 누락 20, play_kid_action 포함)
- 12-16 C1 기기 보관 20권(`lib/play-device/book-store.ts`): 책을 열면 대조를 통과한 클립만 캐시 `everyen-play-guide-books-v1` 에 책 단위로 보관, 최근 20권(GUIDE_FLOW.deviceBookLimit) 넘으면 가장 오래된 책의 클립을 지움(다른 보관 책이 쓰는 클립은 남김). 서비스 워커가 이 캐시에서도 미디어를 꺼냄(오프라인). 개인 정보 없음(공개 주소·책 id 순서만)
- 12-16 C2 내일 책: 홈 선반이 오늘 책과 다음 책(안 읽은 이끎 책 앞 2권)의 클립을 연결 중일 때 미리 보관(`guide-clips.ts`). 대조는 책을 열 때
- 12-16 C4 받은 크기 실측(저장소 파일): 이끎 클립 59개 8.1MB(책 10권 · 권당 약 0.8MB). 낭독은 꾸러미별로 따로 — 실기기 보관 크기는 `storedBooks()` 가 실측(걷기에서 기록)
- 12-15 STEM L7 보호자 탐험 칸(`GuardianExploreCard`): 만나는 것·질문 2·집에서 해 보기(준비물)·찾아보기·헷갈리는 생각·이번 주에 한 생각(능력 표시), 빈 칸 생략. CODE_DONE(테스트 2). 마운트·데이터는 탐험 유닛 발행(어드민 L5) 뒤 — 지금 유닛 0. 탐험 유닛 다섯 걸음 아이 화면도 같은 이유로 대기(근거 규칙은 `exploreEvidence`).
- 12-15 독립 검토 재실행(별도 에이전트, 220fc090b~1..HEAD): 1 PASS · 2 PASS(받아쓰기 정답은 원래 보이는 책 글 — 쓰기 스스로 근거로는 약함, 기록) · 3 PASS · 4 PASS · 5 PARTIAL(기기 음성 0, 클립 해시 대조 없음 → B5 미리 받기·해시와 함께, 낭독 파일 뒤) · 6 이 세션 커밋은 PASS(지적된 64bb54155·0300e73c8 은 다른 세션의 어드민 W4/W5·책 사다리 커밋) · 7 PASS. 지적 「오프라인 짚기가 맞음 연출」은 GuideCheck 가 correct 를 쓰지 않고(GuideCheck.tsx:25) 오프라인이면 나란히 보기를 건너뛰어 해당 없음. 오프라인 받아쓰기 응답도 보낼 함에 담도록 고침(같은 날).

## 되먹임 값 대응표(V5 · 2026-12-16 · 보내기는 단계 G)

`PLAY_GUIDE_FEEDBACK_CONTRACT.md` §2 의 각 값이 앱의 어느 기록에서 나오는지. 원천 행은 `play_guide_moments`(child_id · book_id · read_at · `moments` jsonb = `GuideMomentsRecord`). 집계는 책(book_id)별 · 서로 다른 child_id 기준.

| 계약 값 | 앱 원천 | 계산 | 상태 |
| --- | --- | --- | --- |
| `bookId` | 행 `book_id` | 그대로 | 있음 |
| `children` | 행 `child_id` | 책별 서로 다른 수 | 있음 |
| `leadShare` | `moments.lead`('adult'·'pip') + `laterLine` | parent = lead='adult' · pip = lead='pip' 이고 laterLine 없음 · later = laterLine 있음 | 있음(「나중에」는 laterLine 으로 판별) |
| `openChoiceShare` | `moments.estimate` | 보기(쪽 번호 문자열)별 비율 | 있음 |
| `loopKind` | 꾸러미 `guide.loop.kind` | 책 단위 상수 | 판 2 꾸러미에만 |
| `estimateDiffShare` | `moments.matched` | matched=false / matched≠null | 있음 |
| `checkFirstTryShare` | `moments.check.correct` | correct / check≠null(첫 응답 · 서버 판정) | 있음 |
| `pointChangedShare` | — | why 이상 유형만 — 앱에 답 바꿈 기록 없음 | **없음**(섬 4~6 탐험 단위가 범위 밖 — 단계 G 때 칸 추가) |
| `linkDidItShare` | `moments.linkDoneAt` | linkDoneAt≠null / 행 | 있음 |
| `parentReplyShare` | `moments.reply` | reply≠null / laterLine≠null | 있음 |
| `finishedShare` | `moments.endedAt`(12-16 추가, 서버 시계) | endedAt≠null / 행 · 옛 행은 check≠null 대용 | 있음 |
| `prelearnedFirstCorrect` | `moments.met` × 낱말 기억 증거(`word-memory` 첫 응답) | met 낱말의 첫 복습 응답 정답률 | 있음(두 기록 조인) |

## 독립 검토 재실행 R1(2026-12-16, 별도 에이전트 · 12-15 이후 커밋 28건)

1 PASS · 2 PASS(정답은 첫 응답 제출 뒤 서버 판정으로만) · 3 일부 확인(채점·비교 문구 없음) · 4 PASS(운영 환경 차단 + 테스트) · 5 PASS(이끎 코드에 기기 음성 없음, 불일치 클립 안 틂) · 7 PASS.
6 **FAIL 지적** — `3b7e8de52`(play-voice 두 벌 연출표, play-factory 고정 파일)·`ca119064c`(쓰임 탭, storyweaver-usage.ts · play-factory/usage-*)가 소유 파일을 고침. 두 커밋은 이 앱 세션이 아닌 어드민·음성 세션 작업(메시지 범위가 어드민 쓰임 탭·음성 연출) — 이 세션 커밋에는 해당 경로 변경 없음. 어드민 쪽이 확인할 일로 넘긴다.
추가 지적 처리: 오프라인 확인의 `{correct:true}` 는 GuideCheck 가 읽지 않음(나중 서버 판정만 기록) — 영향 없음 · 모든 책이 새 낱말 상한을 넘으면 첫 책이 나오는 것은 의도(오늘 책은 늘 하나) · 섬 1~2 원래 순서 유지는 설계대로 · `.limit(2000)` 판 수 누적은 지금 발행 수에서 여유(후속 관찰).

### 미검토 3건 검토와 조치(12-16, 둘째 독립 에이전트)
- 보관 결함 4건 조치: ① 홈 선반이 대조 없이 보관하던 길 → 내일 책도 받기·해시 대조 뒤 **대조한 그 바이트만** 보관(`verifyAndKeep`), 어긋난 클립은 캐시에서 지워 다음에 새로 받음 ② 동시 보관 색인 덮어쓰기 → 색인 갱신 직렬화 ③ 두 번 받기 → 받은 바이트를 그대로 보관 ④ 홈 새로 고칠 때마다 재처리 → 이미 보관한 책 건너뜀. 테스트 4(동시·불일치·건너뜀 포함)
- 항목 3 지적(말하기 계단이 보호자 「들었어요」로도 인정): 모토 §7.3 두 번째 길로 **설계된 예외**다 — 기기 인식기 길(heard)이 같은 계단을 열므로 보호자가 없는 아이도 같은 계단에 닿을 수 있고, 문구·보상·리포트는 보호자 참여와 무관(PASS 부분). 기록만 남긴다
- `readRows` 판 누적 시 책 누락(`.limit(2000)`) → 1000행씩 끝까지 읽기(최대 20쪽, 넘으면 경고)

### V6 전체 회귀(12-16)
web 전체 vitest 22,808: 통과 22,515 · 실패 96(75파일) · 건너뜀 154. tsc 오류 0. 실패는 Play 밖(auth·library·admin·csat·lcp)이며 전체 병렬 부하에서 파일째 실패한 것이 대부분 — 단독 재실행 시 login 등은 통과. 남는 확정 실패: link-graph 라쳇(/csat/pilot·/admin/play/narration/clip 등 다른 세션 신규 경로) · route-guards(가드 없는 신규 라우트) · admin 색 토큰 · lcp 번역 보류 — 모두 다른 세션 소관. Play 범위는 1섬 원화 해시 1건(다른 세션) 외 전부 통과

## 앱 지시 2(2026-12-16 · CLAUDE_CODE_PLAY_APP_ROUND2_INSTRUCTION)

### 지금 바로 한 것(N1~N5)
- **N1 핍 판 — 한국어 소리 없이**: 화면 값(`guide-view.ts`)에서 핍 한국어 클립 칸(`pipClip`)과 `guide/<id>-pip-*` 조회를 없앴다(색인에 없는 주소로 404 가 나지 않음 · 받기 목록 `guideBookClips` 에서도 빠짐). 열기 = 영어 질문 한 번 + 보기 단추 차례로 반짝임(`data-cue`) + 핍이 가리키다가 고르면 책 펼치는 몸짓. 짚기 = 같은 영어 질문 한 번 더 + 셀 것·모을 것 하나 깜박임(`cue`, 도움으로 세지 않음) + **첫 책에서만** 손가락 시범(기기 `everyen-play-guide-demo:<child>`). 「읽고 나서 알아보자」 글은 그림 표시로(접근성 이름은 남김). 핍 한국어 대사(`pipKo`)는 어른 띠 「이렇게 말해 주세요」 보기로.
  - 소리를 끄고 걸은 결과(컴포넌트 테스트로 확인 — 실제 화면 걷기는 아직): 핍 판 열기·짚기 화면에 한글 0자, 할 일은 반짝임·깜박임·손가락으로만 보인다.
- **N2 내 책장**: 읽은 책 판정을 우편(잇기 카드) 목록이 아니라 **책 읽기 기록**(`endedAt` 또는 옛 행의 `laterLine`)에서 — `finishedBookIds`·`loadGuideReadBooks`. 홈에 읽은 책 표지 줄(최근 순), 누르면 열기·짚기·잇기 없이 읽기(네 방식)와 받아쓰기만. **다시 읽기는 서버가 앞선 끝까지 읽은 기록으로 판정**(`isReread` → `moments.reread`, 클라이언트 값 안 믿음)하고, 다시 읽기 행은 스스로 근거·계단 영수증을 만들지 않는다(`guideGrowthReceipts`), 이어 가기·부모 한 줄도 만들지 않는다.
- **N3 정답 안 내려보내기**: 세기 단추 = `loop.options` 의 수만(쪽 주석 자리 수·±1 을 더하던 것 제거). 세기는 쪽 주석 자리 목록도 싣지 않는다 — 그림 아무 데나 눌러 표시를 놓는다. 화면 값에는 깜박일 한 점(`cue`)만. 테스트: 주석 7개·정답 7인 꾸러미의 화면 값 JSON 에 7·주석 라벨 없음.
- **N4 받아쓰기 글 가리기**: 받아쓰는 세 방식 모두 쪽 문장 전체가 화면 글·접근성 이름(aria-label·alt)에 없고, 답을 놓은 뒤에만 보인다 — 지금 화면이 이미 그랬고 테스트로 고정(`guide-round2.test.tsx`).
- **N5 꺼 둘 것**: 낱말 불빛·덩이 끊기·인물 목소리 단추는 아이 화면에 없다(테스트로 고정). 「낱말마다 짚어 읽기」(낱말 클립 차례 재생·그 낱말 불빛)를 읽기 도구에 넣고, **그 쪽 낱말 클립이 하나도 없으면 단추를 그리지 않는다**(12-16 색인 낱말 클립 0 → 지금은 안 보임).
- 섬 1~3 아이 화면 한국어 글: 잇기 카드·우편 카드의 핍 한국어 한 줄을 **섬 4부터만**(`koreanChildText`, 우편은 서버에서 비워 보냄). 섬 1~3 은 줄었다.

### 낭독이 오면(S1~S5) — 대기
12-16 DB 꾸러미 13권: `narration_v2` 0 · `premeet` 0. 계약 판 5(수 클립·`book_count`)가 같은 날 왔다.
- S2 수 소리: 판 5 §15 읽기를 넣었다(`countClipSrc` — 색인 `clips['count/1-<n>']` 이 있을 때만, n 번째 누름에 1~n 이어 세기). 색인에 아직 항목 0 → 소리 없음.
- S5: `book_count`(판 5 §17) 읽기를 넣었다(정수 0 이상만, 없으면 모름=0). 미리 만나기·복습 연결은 premeet 가 실린 꾸러미가 와야 한다. 어드민의 `story-words.ts` 판 5 변경이 아직 커밋 전이라 타입에 기대지 않고 읽는다.
- S1·S3·S4: 낭독 꾸러미 대기. 넘김 문서 요청 칸에 한 줄.

### 범위 재설계 앱 몫(P1~P5)
- `lib/play-content/scope.ts`(새로, 한 곳): 구역 일곱(섬 1~6 + 열린 바다)의 현실선·앞선 선 나이대, 섬 4부터 한국어 글, 열린 바다 상태·하루·시작 배치, 읽는 책의 단계·학교 낱말 덮음(근거 하한 — 끝까지 읽은 책 3권 · 기억한 목록 낱말 20개, 출발값), 다음 앱 판정, 들고 갈 것. 학교 목록 고정본 `school-words.json`(kcurr2022_1 − 제외 19 = 789개, 수는 목록에서 센다).
- P1: 보호자 화면 「어디까지 가나요」 표(구역·수준·나이대) · 시작 정하기(여행 위치 조정) 보기마다 나이대. 아이 화면·지도에는 나이를 보이지 않는다. 코스 「학년 근사」 칸은 그대로.
- P2: 보호자 화면 「읽는 책의 단계」(끝까지 읽은 읽기의 방식에서)·「학교 낱말 덮음」(지금 기억하는 낱말에서) — 모자라면 「아직 재지 않음」. 책의 StoryWeaver 단계 수는 칸이 없어 비움(요청 칸).
- P3: 지도의 섬 6 너머 열린 바다 자리 — 책 0권이면 자물쇠·「곧 열려요」(누르면 준비 소식 소리, 빈 화면·오류 없음). 코스 없는 하루 순서·시작 배치는 판정 함수(`openSeaDay`·`placeStart`)까지 — 지금 배치는 발행된 섬 안에서만 일어나 섬 6 너머 배치가 없다. 섬 1~6 진행·보상 계산은 건드리지 않았다.
- P4: 잇기 카드 한 줄(섬 4부터). 처음 보는 활동 설명은 섬 4 이상 이끎 꾸러미가 아직 없어 자리(`koreanChildText`)만.
- P5: 보호자 화면 「다음 앱을 해 볼 때」 — 학년 칸이 없어(`kids_child_profiles` 에 학년 없음, 칸을 더하는 것은 DB 승인 거리) 「아직 판정하지 않아요」. 눌러서 가는 곳 없음. 들고 갈 것 내보내기 `exportPlayCarryOver`(낱말·끝까지 읽은 책·계단).

### 임시 어댑터
- 없앤 것: 핍 한국어 클립 조회(`pipClip`), 세기 단추의 쪽 주석 수 어림.
- 남은 것: `data-single-voice`(두 벌 낭독 대기), 개발 draft 읽기(`isDevReviewedDraft`), 열린 바다 책 수 0 고정, 학년 없음.

### 앱 지시 2 — 검증·독립 검토(2026-12-16)

- 테스트: Play 범위(components/kids · lib/play-content · app/kids) 2409 중 2407 통과. 남은 1건은 다른 세션의 섬 1 원화 해시(content-review)이고, 1건(지도 섬 수)은 열린 바다를 따로 세도록 고친 뒤 통과(관련 75/75).
- 타입: 변경 파일 오류 0. 전체 tsc 오류 15건은 다른 세션 파일(guide-premeet.test names, word-memory-server, reader, scriptquiz).
- §6 독립 검토(별도 에이전트) 반영: ① 이끎 클립 반복 재생 — play 를 렌더 간 고정 ② 깜박임 cue 를 세기에만(찾기·모으기 정답 자리 노출 방지) ③ 다시 읽기 판정에서 클라이언트 readAt 시각 비교 제거 ④ 낱말 짚어 읽기 4초 넘김(실패·같은 낱말 연속에도 멈추지 않음).
- 검토 후속(이번 범위 밖): 섬 1~3 아이 화면에 남은 기존 한국어 글(End 「다음」, 받아쓰기 칭찬·버튼, 그림 산책 안내) · 세기 그림 버튼의 키보드 위치(가운데 고정).
