# 27차 섬 3 소리 범위 계획 — 클립 없는 9어 + `in`

> 2026-12-25 · **계획만** — 대기열 넣기 0 · TTS 0 · DB 쓰기 0. 자료 `isl3-sound-scope-plan.json`(sha 는 `../APPROVAL_QUEUE.md` 4번).
> 다시 셈: `isl3-clips.mts`(apps/web 에서 tsx) → `isl3-sound-scope-sim.mjs` → `isl3-sound-front-sim.mjs`. 대기열·장부·차례 파일은 main-serving `scripts/kids/voice/queue/` 를 읽기만 했다.

## 1. 9어가 섬 3 범위 안에 있나 — 낱말마다 확인

- 범위 파일: `reviews/r21/isl3dict/isl3base-audio-scope.json`(바이트 sha `8652ce9f…`, 범위 `scope_sha_clips d03dcf90…`). 자주 쓰는 100 포함판은 `isl3plus-audio-scope.json`(`6598f7c9…`, 범위 `1c041eae…`)이다. 원본은 `phonics-island.ts` sha `cbd899a9…` 다.
- 범위 파일에는 클립 목록 전부가 없고 표본 10개만 있다. 그래서 admin worktree 의 `phonicsIslandAudioManifest()` 로 567클립을 다시 뽑았다. 범위 sha 가 **`d03dcf90…` 와 똑같이** 나왔다. main-serving 의 `phonics-island.ts` 는 CRLF 체크아웃이라 바이트 sha 가 `25f4d083…` 이지만, HEAD 블롭 sha 는 `cbd899a9…` 로 같다.

| 낱말 | 범위 안 | 클립 id · 주소 | 장부(같은 열쇠) | 대기열 | 파일 |
| --- | --- | --- | --- | --- | --- |
| cash | 예 | `phonics-island-words-cash` · `/kids/media/phonics-island/words/cash.wav` | 없음 | 없음 | 없음 |
| climb | 예 | `…-climb` · `…/words/climb.wav` | 없음 | 없음 | 없음 |
| fresh | 예 | `…-fresh` · `…/words/fresh.wav` | 없음 | 없음 | 없음 |
| rich | 예 | `…-rich` · `…/words/rich.wav` | 없음 | 없음 | 없음 |
| ship | 예 | `…-ship` · `…/words/ship.wav` | 없음 | 없음 | 없음 |
| sick | 예 | `…-sick` · `…/words/sick.wav` | 없음 | 없음 | 없음 |
| staff | 예 | `…-staff` · `…/words/staff.wav` | 없음 | 없음 | 없음 |
| thank | 예 | `…-thank` · `…/words/thank.wav` | 없음 | 없음 | 없음 |
| track | 예 | `…-track` · `…/words/track.wav` | 없음 | 없음 | 없음 |
| **in** | **아니오** | 섬 3 범위 밖. 게시판 9 의 voice-g1 낱말 `word/in` → `/kids/media/voice-g1/word/in.wav` | 없음 | 없음 | 없음 |

- 9어는 모두 범위 안 낱말(`role word`)이다. 책 쪽 · 퀴즈 · 문장 원고에는 나오지 않는다.
- 장부에는 같은 열쇠(글 · 목소리 Sulafat · 낱말 말투 · gemini-3.8-flash-tts)가 없고, 대기열에도 살아 있는 조각이 없다. 그래서 10조각 모두 새로 만들어야 한다.

## 2. 조각과 요청 수

- 조각은 10개다. 모두 kind `word` · group `word` · 생산 길 · 우선순위 2 · Sulafat 이고, 말투는 기존 낱말(`word/more` 등)과 같다.
- `config.mjs` 의 `words_per_request` 는 25다. 조각 10개가 한 무리(같은 길 · 우선순위 · 목소리 · 말투)라서 **1요청**이 된다. 요청 id 는 `1a8e830ca7d2b4e4` 이고 예상 23초다.
- 하루 몫은 생산 70 가운데 1, 낱말 하루 6요청(`word_daily_max`) 가운데 1을 쓴다.

## 3. 대기열 차례 — 메모리 사본 모의(가장 좋은 경우)

| 안 | 어떻게 | 보내는 날 | 밀리는 것 |
| --- | --- | --- | --- |
| **기본(권함)** | 차례 파일 그대로. 책 없는 조각이라 `nonbook_rank 3000` 이고 front 는 없다 | **2027-01-04** | 없음. 섬 2 와 고침 7(front)은 모두 12-26 그대로다 |
| front 끝 | `book-order` front 의 고침 7 뒤에 이 요청 id 를 붙인다(공식 차례 도구로만) | 2026-12-26 | 낭독 4요청이 하루씩 밀린다(da80 Come stay with me · The Birthday Present, ra80 Brushing Is No Fun!, other Listen to my body). 섬 2 와 고침 7 은 그대로다 |

- 기본 안이 늦는 까닭이 있다. 낱말 무리 하루 6요청 상한 앞에 **승인된 낱말 고침 요청 36개**가 먼저 대기 중이다. 이것들이 12-26~01-03 의 낱말 몫을 쓴다.
- 섬 3 은 그림이 0이라 장면도 0이다. 낱말 소리가 급하지 않으므로 기본 안을 권한다.
- 모의에는 실패 되돌림 · 새 요청 · 429 가 빠져 있다. 실제 날은 더 늦어질 수 있다.

## 4. 넣는 길 — 승인 뒤 명령

- **공식으로 넣는 길이 아직 없다.**
  - `cli.mjs enqueue` 는 연출표 · 수 · 이끎 · 확인 · inbox(도서)만 넣는다.
  - `enqueue-probe` 는 시험 길의 `phoneme_probe` 전용이다.
  - queue.json 을 손으로 고치지 않는다.
- 소리 도구 담당 세션이 계획 파일 넣기 명령을 더해야 한다. 조건은 다섯이다: 생산 길, kind word 만, 계획 파일 sha 대조, 조각 key 다시 셈, 대기열 잠금. 그 뒤에 돌릴 명령(가칭)은 다음과 같다.

```
cd D:/workspace/Vocaflow-main-serving
node scripts/kids/voice/queue/cli.mjs enqueue-plan --file D:/workspace/Vocaflow-play-method-admin/scripts/play/open-books/reviews/r27/isl3-sound-scope-plan.json --confirm-sha <APPROVAL_QUEUE 4번 sha> --dry
node scripts/kids/voice/queue/cli.mjs enqueue-plan --file <같은 파일> --confirm-sha <같은 sha>
node scripts/kids/voice/queue/cli.mjs approve --confirm-sha <approve 가 출력하는 대기 범위 sha> --by user-chat-<날짜>
```

- 보내기는 평소 run 이 한다(한국 17시 뒤, `VOICE_GEN_APPROVED=1`).
- 받아 적기 관문은 그대로 거친다. `in` 은 `inn` · `and` 로 들릴 수 있으니 그 판정만 눈여겨본다.

## 5. 남은 것

- **대안: 섬 3 소리 범위 전부를 승인하는 길**(27요청 · 100 포함판 30요청)도 있다. 9어가 그 안에 들어 있으므로, 이 길을 고르면 이 계획의 9어는 필요 없고 `in` 만 따로 넣으면 된다.
- 장부에 같은 열쇠로 있는 14어(bring · catch · class · drink · hold · kick · plan · shop · sing · soft · song · stop · swim · think)가 걸린다.
  - 이 14어는 dedupe 로 재사용돼 새로 만들지 않는다.
  - 그런데 섬 3 코스 주소 `/kids/media/phonics-island/words/<w>.wav` 에 파일을 두는 단계가 대기열에 없다.
  - 그래서 앱이 voice-g1 `word/<w>` 를 쓰게 하거나, 복사 단계를 따로 정해야 한다(검증 안 함).
- 장부의 `word/drink` · `word/go` 는 디스크 파일 sha 가 장부와 다르다(`voice-word-map-proposal.md` DRY-RUN).
