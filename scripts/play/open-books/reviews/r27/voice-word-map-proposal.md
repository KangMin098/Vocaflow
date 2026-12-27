# 27차 voice-g1 낱말 색인(word 맵) — 제안과 구현

> 2026-12-25 · 가지 `feat/play-method-admin`. main-serving 의 `apps/web/src/lib/play-content/voice-g1.json` 은 고치지 않았다. 다른 세션이 커밋하지 않은 고침(+1370줄)이 그 파일에 있어서다.
> DB 쓰기 0 · 대기열 쓰기 0 · 색인 쓰기 0(DRY-RUN 만).

## 1. 지금 상태

- `lib/play-content/voice.ts` 의 `wordClipSrc(id)` 는 `voice-g1.json` 의 `word` 맵만 본다. 그런데 이 맵이 어느 판에도 없다.
  - main HEAD 판은 거의 비었다.
  - main-serving 의 고치는 중인 판에는 swap 88 · guide 76 · clips 164 가 있고, `word` 와 `sha256` 은 없다.
- 그래서 `wordClipSrc('word/more')` 는 null 이다. 이 값을 쓰는 곳은 셋이다: 책 읽기 낱말 눌러 듣기(`GuideBookReader`), 미리 만나기(`guide-server`), 책 평가(`open-book-eval`).
- 장부 `ledger.json` 에는 낱말 클립 781개(`word/<w>`)가 있다.
  - publish 와 같은 판정(대기열 최신 시도가 그 장부 요청이고 통과)으로 거르면 **777 id** 가 남는다.
  - 그 가운데 2개(`word/drink` · `word/go`)는 디스크 파일 sha 가 장부와 다르다.
- `publish.mjs` 에는 색인 `word` 맵을 쓰는 단계가 없다. `publish --index` 는 수 이어 세기 clips 와 `sha256` 맵만 쓴다.

## 2. 안

| 안 | 무엇 | 다른 세션 고침과 섞임 | 그 밖 |
| --- | --- | --- | --- |
| A. `voice-g1.json` 에 `word` 키 넣기(`publish --index` 에 단계 더함) | 한 파일 | **섞인다.** 지금 넣으면 커밋 안 된 1370줄과 한 파일이 된다 | 그 세션이 커밋할 때까지 기다려야 한다. 그 뒤에도 같은 파일을 둘이 쓰는 일이 이어진다 |
| B. 다른 세션 커밋 뒤 `word` 키만 덧대는 패치 | 한 파일 · 키 하나 | 커밋 뒤라면 섞이지 않는다 | 기다림이 남는다. 색인 하나를 두 길(publish --index · 낱말 패치)이 쓴다 |
| **C. 따로 만든 생성물 `voice-g1-words.json` + 함께 읽기(권함)** | 새 파일 둘(생성물 · 생성기) + `voice.ts` 몇 줄 | **섞이지 않는다.** `voice-g1.json` 을 건드리지 않는다 | 판(revision)이 같을 때만 합친다. 같은 키는 `voice-g1.json` 이 먼저다. 장부에서 다시 만들어도 같은 결과(sha)가 나온다 |

## 3. 권함 = C (구현함)

| 파일 | 무엇 |
| --- | --- |
| `scripts/kids/voice/queue/word-index.mjs`(새) | 순수 `wordIndex(ledger, queue, { fileSha })` 와 명령. 통과 판정은 `publish.mjs indexSha256` 을 그대로 쓰고(한 곳), 나머지 조건은 세 가지다: ① id 가 `word/` 로 시작 ② 주소가 `/kids/media/voice-g1/` 아래 ③ **디스크 파일 바이트 sha256 = 장부 sha256**. 빠진 것은 까닭(`not_passed` · `file_missing` · `sha_mismatch` · `out_outside_revision`)을 남긴다. 기본은 DRY-RUN 이다. 쓰려면 `--commit` + `--confirm-sha <계획 sha>` + `VOICE_PUBLISH_APPROVED=1` 이 모두 있어야 한다. 결과가 같으면 쓰지 않는다 |
| `apps/web/src/lib/play-content/voice-g1-words.json`(새) | 생성물. 지금은 **빈 씨앗**(`word {}` · `sha256 {}`)이라 동작이 바뀌지 않는다 |
| `apps/web/src/lib/play-content/voice.ts` | `withWordIndex(base, words)` 로 두 색인을 합친다. 판이 같고 낱말 맵이 비어 있지 않을 때만 합치며, 같은 키는 `voice-g1.json` 이 먼저다. `sha256` 도 같은 규칙이라 `voiceHashIndex()` 대조에 들어간다. main-serving 에서 이 파일은 고치는 중이 아니다 |
| `apps/web/src/lib/play-content/__tests__/voice-words.test.ts`(새) | 합치기 · 우선 · 판 다름 · 빈 씨앗 · 들어 있는 파일의 모양(id · 주소 · sha 짝) |
| `scripts/kids/voice/queue/__tests__/word-index.test.mjs`(새) | 통과/실패/파일 없음/sha 다름 까닭 · 같은 입력 같은 sha · 쓰기 잠금(승인 env · sha 대조 · 같은 결과면 안 씀) |

- 고치지 않은 파일: `voice-g1.json`(두 worktree 모두), `cli.mjs`, `publish.mjs`. admin 가지의 cli · publish 는 main 보다 135커밋 뒤라 손대면 부딪친다. 그래서 생성기는 따로 선 명령으로 두었다. 나중에 소리 도구 담당 세션이 `cli.mjs publish --words` 로 감싸도 된다(선택).
- main-serving 자료로 DRY-RUN 을 돌렸다(읽기만 · 파일 쓰기 0).
  - 결과: 넣음 **775** · 빠짐 2(`sha_mismatch` `word/drink` · `word/go`).
  - 결과 sha `dc9504c7d31cce2075b9fe8d1a29dbd647f747e2cbd53b800879180190d97460`.
  - 읽은 근거: ledger `5349e905…` · queue `c37af4b1…`. 대기열은 계속 바뀌므로 승인 때 다시 셈한다.

## 4. 승인 뒤 돌릴 것(APPROVAL_QUEUE 5번)

1. 이 가지를 로컬 main 에 통합한다(단일 writer · WORKTREE §2).
2. main-serving 에서 계획 sha 를 다시 본다.

```
cd D:/workspace/Vocaflow-main-serving
node scripts/kids/voice/queue/word-index.mjs
VOICE_PUBLISH_APPROVED=1 node scripts/kids/voice/queue/word-index.mjs --commit --confirm-sha <위에서 나온 sha>
pnpm --filter web exec vitest run src/lib/play-content/__tests__/voice-words.test.ts
```

3. `voice-g1-words.json` 을 커밋한다.
   - **넘길 것:** 앱이 가리키는 `voice-g1/word/*.wav` 797파일은 main-serving 에서 git 밖(미추적)이다. 3000 서빙에서는 들리지만, 다른 가지나 배포에서는 파일이 없다. 파일을 커밋할지는 따로 정한다.
4. 되돌리기: `voice-g1-words.json` 을 빈 씨앗으로 되돌리면 지금과 같다. 코드는 그대로 둔다.

## 5. 검증

- `node --test scripts/kids/voice/queue/__tests__/word-index.test.mjs`: 3/3 통과.
- `pnpm --filter web exec vitest run` 네 파일: 17/17 통과. 대상은 `voice-words` · `voice` · `guide-reader-words` · `guide-premeet` 이다.
- `tsc --noEmit -p apps/web`(heap 12GB): 오류 9건, 모두 이 변경과 관계없는 기존 파일이다(csat auto-reading route · play-motion.test · genre-shortfall.test · scriptquiz/questions · e2e play-expansion). voice · 생성물 · 새 시험에는 0건이다. 첫 실행은 기본 heap 에서 메모리 부족(134)으로 멈췄다.
- `eslint` voice.ts · voice-words.test.ts: 0건.
