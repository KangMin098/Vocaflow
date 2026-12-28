# 26차-3 섬 3(파닉스 섬) 낱소리 계획 — 글자 친구 장면용

> 만든 날 2026-12-25 · 상태 **계획만 · 시험 안 돌림**(§5) · 자료: `phoneme-plan-isl3.json`(낱말별 조각→낱소리 표 전부) · 시험 조각 `phoneme-test-segments.json`
> 요청: 게시판 §11(`play-world docs/vocaflow-2.0/PLAY_CROSS_SESSION_BOARD.md`) 「낱소리(/k/ · /a/ · /t/) 녹음이 있으면 글자가 깨어날 때 붙일 수 있다. 지금 있는 `letter-*.wav` 는 글자 이름이라 쓰지 않았다.」

## 1. 무엇을 셌나

- **dev DB 에 섬 3 꾸러미가 없다.** `play_content_bundles` 는 sound-island-launch r1~3 · colors-race-01-release 뿐이고 `play_factory_drafts` 2건도 섬 1이다. 그래서 `phonics-island.ts` 의 `buildPhonicsIsland()` 로 섬 3(유닛 30 · 코스 150)을 코드에서 다시 만들어 셌다. 낱말 관문 마이그레이션 `20261225150000`(235어)은 낱말 목록만 있고 낱소리 정보는 없다.
- 장면 규칙은 play-world `motion/day/word-scenes.ts` 를 그대로 옮겨 썼다. `WordBuild` 는 철자 활동(letter-tiles · missing-letter · spell-pick · read-pick · write-picture)의 target 가운데 `spellUnits` 가 나눌 수 있는 낱말(모음 글자 하나, 자음 조각 한두 개 + 모음 + 자음 조각 한두 개)만 받는다. `WordSwap` 은 조각 하나만 바뀌는 word-change 만 받는다.
- 결과: `WordBuild` 후보 **21어**, `WordSwap` 후보 **3쌍**(ship>shop · ring>sing · pick>sick). 섬 3의 word-change 35개 가운데 나머지는 한 음절 짧은 모음 낱말이 아니라서 빠진다. 합쳐서 낱말 **25개**이고, 불규칙 2개를 빼면 **23개**다.
- **지금 섬 3에서 실제로 뜨는 장면은 0개다.** 25어 가운데 papercut 그림(`word-art.generated.ts` 73장)이 있는 낱말이 하나도 없다. 낱소리 클립은 섬 3 그림이 papercut 표에 들어오거나 앱이 섬 3 그림(`/kids/media/phonics-island/pics`)을 쓰게 된 뒤에야 들린다. 참고로 섬 2(글자 섬 CVC)는 후보 28어 가운데 12어(cat · hat · bag · big · hot · box · run · cup · red · bed · ten · leg)에 그림이 있어서, 낱소리를 붙이면 바로 들린다.

### 앱에 알릴 것(조각 규칙 결함)

| 낱말 | 지금 조각 | 문제 | 권함 |
| --- | --- | --- | --- |
| climb | c·l·i·m·b | 긴 i(/aɪ/)이고 끝 b 는 소리가 없다 | `IRREGULAR` 에 넣기 |
| hold | h·o·l·d | old 는 긴 o(cold · gold 와 같은 무리) | `IRREGULAR` 에 넣기 |
| catch | c·a·t·ch | tch 가 소리 하나(/tʃ/)라 t 조각에 붙일 소리가 없다 | tch 를 조각 하나로 묶거나, t 조각은 소리 없이 둔다 |
| think · thank · drink | …n·k | nk 의 n 은 /n/ 이 아니라 /ŋ/ 이다 | 글자→소리를 글자 하나로 정하지 말고 **낱말 자리마다** 표(json `words[].phonemes`)를 따른다 |
| c · ck · k | — | 셋 다 /k/ 클립 하나 | 같은 클립을 쓴다 |

## 2. 낱소리 목록

섬 3에 쓰이는 낱소리는 **20개**다. 섬 2까지 넓히면 6개를 더해 **26개**가 된다. 무리는 만드는 말투에 따라 나눴다. 길게는 1초쯤 끄는 소리, 짧게는 한 번 터지거나 짧게 내는 소리다.

| 낱소리 | 무리 | 섬 3 낱말 |
| --- | --- | --- |
| /s/ | 길게 | sing song class stop staff swim soft sick |
| /f/ | 길게 | fresh staff soft |
| /m/ | 길게 | swim |
| /n/ | 길게 | plan |
| /l/ | 길게 | plan class |
| /r/ | 길게 | fresh rich bring track drink ring |
| /ʃ/ sh | 길게 | ship cash fresh shop |
| /θ/ th | 길게 | think thank |
| /ŋ/ ng · nk | 길게 | think sing bring song thank drink ring |
| /p/ | 짧게 | ship plan stop shop pick |
| /b/ | 짧게 | bring |
| /t/ | 짧게 | track stop staff soft |
| /d/ | 짧게 | drink |
| /k/ c · k · ck | 짧게 | cash catch think kick track thank class drink pick sick |
| /tʃ/ ch · tch | 짧게 | rich catch |
| /w/ | 짧게 | swim |
| /æ/ 짧은 a | 모음 | cash catch track thank plan class staff |
| /ɪ/ 짧은 i | 모음 | ship rich think sing bring kick swim drink ring pick sick |
| /ɑ/ 짧은 o | 모음 | song stop soft shop(song · soft 는 /ɔ/ 와 합류해 한 클립) |
| /ɛ/ 짧은 e | 모음 | fresh |
| 섬 2 덧 | /h/ · /g/ · /v/ · /dʒ/ j · /ks/ x · /ʌ/ 짧은 u | hat hot · bag big pig gum leg · van · job · fix box · run gum cut fun cup bus |

- 지금 있는 낱소리 녹음은 **0개**다. `kids/media/letters/letter-*.wav` 26개는 글자 이름이고, `letter-*-words.wav` 도 낱말이다. 그래서 중복을 빼도 20개(섬 2까지 26개)가 전부 새로 만들어야 하는 몫이다.
- 클립 자리(제안): `/kids/media/phonics/sound-<IPA>.wav`. 앱은 낱말별 `phonemes` 표로 조각마다 클립을 고른다.

## 3. 이은 낱말(blend)

- 장면은 글자 조각이 하나씩 깨어난 뒤 낱말이 되고, 그때 그 활동의 낱말 녹음(`target.audio`)을 한 번 튼다(`afterLine="become"`). 그래서 **쪼갠 뒤 잇는 모양을 따로 녹음할 필요가 없다.** 권하는 방법은 앱이 낱소리 클립을 하나씩 튼 다음 낱말 클립으로 잇는 것이다(TTS 요청 0). 이렇게 하면 장면 속 소리와 낱소리 클립이 같은 소리로 맞는다.
- 낱말 녹음 대조(23어): voice-g1 `word/` 에 13어(shop catch think sing bring kick song plan class stop swim soft drink)가 있고, letter-island 에 ring 이 있다. **없는 것은 9어다:** ship cash fresh rich pick sick track thank staff.
- 다만 장면이 쓰는 소리는 섬 3 코스 음성(`/kids/media/phonics-island/words/<낱말>.wav`)이고, 이것은 장부에 하나도 없다. 섬 3 코스 음성(`phonicsIslandAudioManifest`)을 만들 때 23어가 다 들어가므로, 그것이 먼저 돌면 낱말 요청이 따로 필요 없다. voice-g1 을 대신 쓰려면 9어를 낱말 요청 1개(25개 상한 · 낱말 하루 6요청 안)로 만든다.
- 쪼갠 뒤 잇는 모양을 TTS 로 만드는 것은 시험 R3 가 통과할 때만 고른다. 23어를 9개씩 묶어 3요청이다.

## 4. 요청 수와 하루 몫 차례

| 단계 | 길 | 요청 | 조각 | 언제 |
| --- | --- | --- | --- | --- |
| ① 가능성 시험(R1 · R2 · R3) | test | **3** | 14 | §5 의 막힘을 푼 뒤 다음 한도 날. 시험 몫 10 가운데 check7 `-t6`(1) 다음 자리 |
| ② 낱소리 생산(길게 · 짧게 · 모음 무리마다 1요청) | production | **3** | 20(섬 2까지 26, 요청 수는 그대로) | ①에서 4/5 이상인 변형이 있을 때. 그다음 날, 생산 몫 70 가운데 차례 4(이야기 낱말과 같은 자리) — 책 낭독(차례 1~2)을 밀어내지 않는다. 쓰는 몫은 70 가운데 3 |
| ③ 고침 | fix | ≤3 | 실패 조각만 | ② 다음 날 고침 몫 20 안에서 |
| ④ (선택) 쪼갠 뒤 잇는 모양 TTS | production | 0(권장) · 3 | 23 | R3 가 통과하고 앱이 원할 때만 |
| ⑤ 낱말 9어 | production · word | 0 또는 1 | 9 | 섬 3 코스 음성이 먼저 돌지 않으면 |

**합계:** 최소 6요청(시험 3 + 생산 3), 최대 13요청이다. 하루에 쓰는 몫은 시험 3/10, 생산 3/70 수준이다.

## 5-0. 예외 기록(같은 날 20:04 갱신)

**26차-3 사용자 지시로 시험 몫 3요청만 보냈다. 생산은 정본대로 막혀 있고, 결과를 본 뒤 결정한다.**
- 도구: main-serving `2dbe9c364`. kind `phoneme_probe` 는 시험 길 · `scripts/kids/voice/checks/` 출력에서만 허용된다. `phoneme` · `letter_phoneme` 막힘은 그대로다. 시험 요청은 다시 보내지 않는다. 넣는 길은 `cli.mjs enqueue-probe` 다.
- 결과: `phoneme-test-result.md`. R1 2/5, R2 4/5(생산 후보 · d 실패), R3 4/4(통째 받아 적기 기준). 시험 몫은 6/10, 하루 합은 96/100 이었다.
- 아래 §5 는 처음(시험 전) 판단 기록으로 그대로 둔다.

## 5. 시험 상태 — 돌리지 않음(처음 판단 · §5-0 으로 바뀜)

- 남은 몫은 있었다. 2026-12-25 한도 날(17:00 KST 시작)은 생산 70 · 고침 20 · 시험 2 = **92/100** 을 썼고, 시험 몫은 **8** 남았다. `.run.lock` 도 비어 있었다.
- 그래도 돌리지 않은 까닭은 넷이다.
  1. 제품 정본이 막는다. `PLAY_ADMIN_MASTER_DESIGN.md:96` 「글자 낱소리와 챈트는 합성하지 않는다」, `PLAY_TTS_DESIGN.md §13` 「합성으로 믿을 수 없다 · 새로 필요하면 사람이 하나하나 듣는다」.
  2. 대기열 코드가 막는다. `targets.mjs` `BLOCKED_KINDS` 에 phoneme · letter_phoneme 가 있다(§5 독립 검토 6). kind 이름만 바꿔 넣으면 이 막힘을 돌아가는 일이 된다.
  3. 공식으로 넣는 길이 없다. `cli.mjs enqueue` 는 연출표 · 수 · 이끎 · 확인 · inbox(도서) 대상만 넣는다. 그 밖의 조각을 넣으려면 queue.json 을 써야 하는데, 이번 작업에서는 고치지 않는다.
  4. 대기열 밖에서 직접 부르면 하루 셈(queue.json days)에 남지 않는다.
- 풀려면 셋이 필요하다(`phoneme-test-segments.json` `unblock_needed`).
  1. 사용자가 「시험 몫에서만 낱소리 가능성 시험 3요청」을 허락한다.
  2. 소리 도구 담당 세션이 `phoneme_probe` 를 **test 길 · checks/ 출력에서만** 허용하는 규칙을 명시해 더한다. 생산 phoneme 막힘은 그대로 둔다.
  3. 낱소리는 받아 적기 대조에서 늘 실패로 판정된다. 그대로 두면 test 길에 `-tN` 재시도가 날마다 생기므로(check7 PLEEEEEAASE 가 `-t6` 까지 간 길), 재시도를 만들지 않게 막는다.
- 판정법(시험을 돌린 뒤)
  - 받아 적기는 **gemini-3.5-flash** 로 따로 한다. run 의 `listenModel` 은 가장 새 flash(3.8)를 고르므로 판정에 쓰지 않는다.
  - 듣기 대신 보는 지표:
    - 길이: 연속음 0.5초 이상, 터짐소리 0.25초 이하
    - 터짐 뒤 유성 틀: 80ms 를 넘으면 「tuh」다
    - s · sh 앞 100ms 의 유성 틀: 있으면 「es」다
    - s · sh 의 유성 비율: 10% 미만이어야 한다
    - s 와 sh 의 높은 띠 에너지
  - 변형마다 5개 가운데 4개 이상이면 생산 후보로 삼는다. 아니면 정본 §13 대로 소리 없이 둔다.
- 예상(근거 없는 단정은 하지 않는다): 연속음(s · sh · m · f)은 R2 늘인 표기로 될 가능성이 있다. 터짐소리(t · d · b · k)는 TTS 가 모음을 붙이기 쉽다. 이것이 시험으로 가를 핵심이다. R1 의 `/t/` 는 글자 이름(tee)이나 「slash」로 읽힐 수 있다.

## 6. 앱 · 게시판 §11 답에 넣을 한 줄

낱소리 클립은 아직 없다(정본상 합성 금지 · 시험 대기). 앱은 지금처럼 소리 없이 둔다. 클립이 생기면 낱말별 `phonemes` 표로 조각마다 튼다. climb · hold 는 `IRREGULAR` 에 넣고, nk 의 n 은 /ŋ/ 로 다룬다.
