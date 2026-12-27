# 게시판 9 · 11 — 어드민 쪽 답(사실 확인)

> 2026-12-25 · 읽기만(대기열 넣기 0 · DB 쓰기 0 · 커밋 0). 원문 = play-world `docs/vocaflow-2.0/PLAY_CROSS_SESSION_BOARD.md` §9 · §11, 근거 커밋 `d837aae5b`(묶음 K) · `b63377beb`(묶음 M) · `687aee60d`(게시판 11) · `53247421d`(묶음 N, `WORD_SCENE_MAP.md` · `motion/day/word-scenes.ts`).
> 대조한 것: main-serving `scripts/kids/voice/queue/ledger.json` · `queue.json`(12-25 18:09 판) · `apps/web/public/kids/media` · `voice-g1.json` · 개발 DB `jajenrevcbmrpaliomxv`(`shared_dictionary` · `dictionary_kid_core` · `play_content_bundles` 4행 · `play_book_bundles` 712행).
> 앱 쪽 일(장면 놓기 · 글자 모습 정하기)과 그래픽 쪽 일(낱말 그림)은 뺐다. 11의 낱소리 녹음은 **26차-3 계획(r26/phoneme-plan-isl3.md)** 이 맡는다.

## 먼저 알아 둘 것 — 장면이 소리를 어디서 받나

`word-scenes.ts` 의 `sceneOptions` 는 **코스 활동의 낱말 `audio`** 를 그대로 `line` 으로 쓴다(「없는 소리를 만들지 않는다」). 그래서 more · give · in 장면이 하루 흐름에서 나오려면 ① 그 낱말이 코스 활동의 낱말로 있고 ② 그 낱말의 `audio` 파일이 있어야 한다. 녹음 파일만 있어서는 `/dev/play-machine` 에서 손으로 넘길 때만 쓰인다.

## 9. 가게와 부엌 — more · give · in

| ask | 현재 | 할 일 | 요청 수 | 차례/차단 |
| --- | --- | --- | --- | --- |
| `more` 낱말 녹음 | **있음.** `/kids/media/voice-g1/word/more.wav` · sha256 `0a8c4881f6af2c8347253d9f8142070c4f27eeac12370b95535d58ca11e241cb`(디스크 바이트 = 장부 일치) · 0.69초 · Sulafat · gemini-3.8-flash-tts · 12-23 요청 `75f37b78028676ab` 13번 · 받아 적기 통과(heard `more`). **main-serving 에서 git 밖**(`voice-g1/word/` 797파일 전부 미추적)이라 play-world 가지에서는 안 보였다. | 이 url·sha 를 게시판 답에 적는다. 다른 가지에서 쓰려면 파일을 커밋해 넘겨야 한다(누가 커밋할지 정할 것). | 0 | 없음. 단 **`more` 는 어느 섬 커리큘럼에도 없는 낱말**(`curriculum-plan.ts` 0건)이라 하루 흐름에서는 나오지 않는다 — 개발 화면에서만. |
| `give` 낱말 녹음 | **있음.** `/kids/media/voice-g1/word/give.wav` · sha256 `d271454334b22d326c03abe4b50725c51aa989fbdf9bedb985442e16a7b1b81b`(일치) · 0.73초 · 같은 요청 11번 · 받아 적기 통과(heard `Give`/`give`). git 밖은 위와 같음. | 위와 같음. | 0 | 하루 흐름: 섬 4 `i4-l16-u5` newWords 에 있으나 **섬 4 코스 만드는 코드가 아직 없다**(빌더는 섬 1·2·3뿐). |
| `in` 낱말 녹음 | **없음.** 장부 · 대기열(글 `in` 포함) · `public/kids/media` 어디에도 없다. | 영어 TTS 별도 승인(계약 §39) 뒤 낱말 한 조각 `word/in` → `/kids/media/voice-g1/word/in.wav`(낱말 말투 그대로). 짧은 낱말이라 받아 적기에서 `inn`·`and` 로 들릴 수 있어 그 판정만 눈여겨본다. | **1**(따로 넣을 때) · **0 추가**(같은 날 다른 낱말 요청 한 묶음에 얹을 때 — 낱말 요청 하나에 25조각까지) | 메모리 모의(대기열 사본에 붙여 지금 `book-order` 차례 · 몫 나눔으로 고름, 실패 되돌림·새 요청은 넣지 않은 가장 좋은 경우): 우선순위 1 · 0 모두 **12-29 몫 30~32/90째**(책 낭독이 앞 차례). 앞당기려면 `book-order` front(공식 차례 도구)가 필요. 하루 흐름 차단은 위 `give` 와 같다(섬 4 코스 없음 · `i4-l16-u2` sight word). 게시판도 「급하지 않다」. |
| 사전 행 | `shared_dictionary` 셋 다 있음 · `kid_safe` true · `v_level` 1 · archived false. `dictionary_kid_core` 셋 다 `kid_v_level` 2(picture_book_audit). `more` 만 `verified` false(ai-generated). | 없음. | 0 | — |
| 꾸러미 칸 | `play_content_bundles` 4행(`sound-island-launch` 1~3 · `colors-race-01-release`)과 `play_book_bundles` 712행 어디에도 세 낱말(코스 낱말 · premeet · press_words) 없음. | 어드민이 지금 채울 칸 없음. 섬 4 코스가 생기면 그 코스의 낱말 `audio` 에 위 url 을 건다(같은 sha). | 0 | 섬 4 코스(앱·내용 쪽) 먼저. |
| 색인 `voice-g1.json` `word` 맵 | 비어 있음(맵 자체가 없음). 장부의 통과 낱말 클립 781개가 색인에 하나도 없어 `wordClipSrc('word/more')` 는 null. `publish.mjs` 에 `word` 맵을 쓰는 단계가 없다. | 장면은 이 색인을 쓰지 않으므로 9 에는 필요 없다. 눌러 듣기(§39)에서 쓰려면 따로 일감. | 0 | 게시판 범위 밖 — 기록만. |
| 검수 | more · give: 대기열 받아 적기 통과(`verdicts` pass). 장면 뜻 읽기는 play-world 가 `ai_review`(Sonnet/Haiku)로 함 — more 는 「many」와 갈리지 않아 말과 함께 들려야 한다고 적음. | `in` 은 만든 뒤 같은 받아 적기 관문. 문장 녹음(예: 「More bread!」)은 게시판이 바라지 않았고 새 TTS 라 만들지 않는다. | 0 | — |

## 11. 글자 친구 — 낱말 만들기 · 글자 바꾸기

play-world 코드(`word-scenes.ts` · `word-art.generated.ts`)로 섬 1~3 코스 450개의 장면 계획을 다시 뽑아 소리 파일을 main-serving `public`(+ `voice-g1` swap)에 대 봤다.

| ask | 현재 | 할 일 | 요청 수 | 차례/차단 |
| --- | --- | --- | --- | --- |
| 낱소리(/k/ · /a/ · /t/) 녹음 | 이 답에서 다루지 않음. | **26차-3 계획(r26/phoneme-plan-isl3.md)** 을 따른다. | 그 계획 | 그 계획 |
| 섬 2 낱말 만들기 · 바꾸기의 낱말 소리(`line`) | 계획된 장면 46번(만들기 hat · big · hot · box · run · cup · bed · leg) **소리 없음 0** — 모두 코스 낱말 `audio` 파일이 있다. 그림이 없어 빠진 CVC 16낱말(bad · bus · cut · fix · fun · gum · job · kid · mad · map · pen · pig · top · van · wet · win)도 **소리는 다 있다**. | 어드민 할 일 없음. 16낱말은 그림이 생기면 저절로 는다(그래픽 쪽). | 0 | 그림(그래픽). |
| 섬 3 낱말 만들기 · 바꾸기의 낱말 소리 | 계획된 장면 2번(car)뿐. 그림이 없어 빠진 23낱말의 코스 `audio` 는 `/kids/media/phonics-island/words/<w>.wav` 인데 **`phonics-island` 폴더가 아직 없다**. 그 가운데 14낱말(bring · catch · class · drink · hold · kick · plan · shop · sing · soft · song · stop · swim · think)은 장부에 같은 글의 `word/<w>` 통과 클립이 있어 재사용 대상, 9낱말(cash · climb · fresh · rich · ship · sick · staff · thank · track)은 클립 없음. | 새 요청을 따로 만들지 않는다. 섬 3 소리 범위(`reviews/r21/isl3dict/isl3base-audio-scope.json` · 같은 원본 `phonics-island.ts` sha `cbd899a9…` 로 낸 것이라 이 낱말들이 낱말 251클립 안에 든다)를 승인 받아 넣으면 함께 생긴다. | **0 추가**(범위 27요청 · 자주 쓰는 100 포함판 30요청 안) | 섬 3 소리 범위 승인 대기(범위 sha `d03dcf90…`/`1c041eae…` · 대기열에 `phonics-island` 조각 0) + 섬 3 사전 SQL 승인 대기(`20261225150000…` sha `38c8b2e1…`) + 그림(그래픽). |

## 한 줄

- 새로 만들 소리는 **`in` 하나(1요청, 다른 낱말 요청에 얹으면 0)**. `more` · `give` 는 이미 있고 url · sha 만 넘기면 된다(단 main-serving git 밖).
- 세 낱말 모두 **하루 흐름에서 나오는 길은 섬 4 코스가 생겨야** 열린다(`more` 는 커리큘럼에도 없음). 어드민 DB 쓰기는 필요 없다.
- 11 의 낱말 소리는 섬 2 는 다 있고, 섬 3 은 이미 낸 섬 3 소리 범위 승인에 달려 있다. 낱소리는 26차-3.
