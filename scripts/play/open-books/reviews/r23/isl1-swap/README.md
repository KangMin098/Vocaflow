# 23차 섬1 쪽 바꾸기 — 유닛 1·3·5·9·10·13·15·16·19·20 (계획 보류)

> 2026-12-25 · 쓰기 0(DB·Storage 손대지 않음) · 근거 [isl1-story-motion/table.md](../isl1-story-motion/table.md)

## 그림 근거

- 그래픽 가지 `feat/play-papercut`(읽기만) `art-src/game/story/manifest.json` — 커밋 `a7dae0f02` 와 지금 HEAD `d19169d23` 의 manifest 가 바이트까지 같다(sha256 `9de21ae9585551b09655da555a8af1433407171ddb0678dcbc4105a9ac0d8811` · 작업 트리 변경 없음). 대상 10편 모든 쪽이 그래픽 판정 `pass`.

## 결과 — 계획에 든 이야기 0 · 보류 10 · 계획 sha 없음

`swap-pages-r9.mts` 는 두 AI 글그림 대조(`own-stories/_PAGE_ART_REVIEW_PROMPT.md` · claude.json + codex.json)를 **이야기 id·쪽 번호로만** 맞춘다(판정 파일에 쪽 sha 가 없다). 그래서 옛 그림을 본 판정을 넣으면 다시 그린 쪽도 통과로 잘못 계획된다. 있는 두 AI 판정은 모두 지금 쪽보다 앞 그림을 봤다:

| 유닛 | 이야기 | 있는 두 AI 판정(본 manifest) | 그 뒤 다시 그린 쪽(지금 manifest round) |
| --- | --- | --- | --- |
| 1 | unit-fit-sky-things | r9 `page-art-{claude,codex}.json` (`e3b467d0e`) | p4·p5·p6·p8 (r8-redraw) |
| 3 | unit-fit-numbers | r9 (`e3b467d0e`) | p1·p4·p5·p6 (r8-redraw) · p3 (r9-fix) |
| 5 | unit-fit-my-room | r9 (`e3b467d0e`) | p5·p6 (r9-fix) |
| 9 | unit-fit-breakfast | r11 `page-art-{claude,codex}.json` (`d45ddeed9`) | p6·p7 (r11-fix) |
| 10 | unit-fit-move-together | r11 (`d45ddeed9`) | p3 (r11-fix) |
| 13 | unit-fit-dress-up | r11 (`d45ddeed9`) | p1 (r10-fix) |
| 15 | unit-fit-warm-cold | r11 (`d45ddeed9`) | p4 (r11-fix) |
| 16 | unit-fit-feelings | r11 (`d45ddeed9`) | p3 (r11-fix) |
| 19 | unit-fit-hands-help | r11 (`d45ddeed9`) | p2 (r11-fix) |
| 20 | unit-fit-feet-go | r11 (`d45ddeed9`) | p2 (r10-fix) |

(본 manifest 는 r9·r11 `page-art-plan/swap-plan.json` 의 `manifest_sha256` 과 같은 그래픽 커밋으로 찾았다.)

그래픽 가지 `art-src/game/judge/story-unit-fit-*-p*-r*.json` 은 쪽마다 **그림 생성 판정자 한 명**(codex-cli-independent)의 판정이라 대조 지시의 「그림 생성 판정자가 아닌 서로 다른 두 AI」 조건에 맞지 않는다. 섬 1 권 판정(`book-unit-fit-*`)은 없다(섬 3 만 있음). 새 쪽 sha 를 본 두 AI 판정을 만드는 승인된 스크립트도 없다 → 판정을 만들거나 지어 넣지 않고 10편 모두 보류.

## 풀려면

1. 두 AI(서로 다른 세션·서로 답 못 봄)가 지금 manifest 10편 63쪽 전부를 `_PAGE_ART_REVIEW_PROMPT.md` 대로 판정 → 이 폴더에 `page-art-claude.json` · `page-art-codex.json`.
2. 계획(apps/web · 쓰기 0):
   ```
   node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-stories/swap-pages-r9.mts \
     --art D:/workspace/Vocaflow-play-papercut \
     --reviews ../../scripts/play/open-books/reviews/r23/isl1-swap/page-art-claude.json,../../scripts/play/open-books/reviews/r23/isl1-swap/page-art-codex.json \
     --stories unit-fit-sky-things,unit-fit-numbers,unit-fit-my-room,unit-fit-breakfast,unit-fit-move-together,unit-fit-dress-up,unit-fit-warm-cold,unit-fit-feelings,unit-fit-hands-help,unit-fit-feet-go \
     --round "23차 섬1 쪽 바꾸기" --tag r23 --out ../../scripts/play/open-books/reviews/r23/isl1-swap/
   ```
   → `swap-plan.json`(plan_sha) · `uploads.json` · `rollback.sql`.
3. **승인 뒤에만** 적용(`<PLAN_SHA>` · `<DEV_PRODUCER_UID>` · `<BACKUP>` 은 승인 때 채움):
   ```
   node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local --tls-max-v1.2 ../../scripts/play/own-stories/upload-pages.mjs ../../scripts/play/open-books/reviews/r23/isl1-swap/uploads.json --commit
   node --env-file=D:/workspace/Vocaflow-main-serving/apps/web/.env.local --tls-max-v1.2 ../../node_modules/tsx/dist/cli.mjs --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/own-stories/swap-pages-r9.mts \
     <2 의 옵션 그대로> --commit --confirm-sha <PLAN_SHA> --actor <DEV_PRODUCER_UID> --backup ../../scripts/play/open-books/reviews/r23/isl1-swap/<BACKUP>.json
   ```
   upload 는 덮지 않음(재실행 안전) · commit 은 Storage 객체가 다 있어야 진행한다.
4. 적용되면 책마다 꾸러미 **새 revision**(read_aloud.text_picture_judges = 새 쪽 sha 의 두 AI 판정)이 저장되고, 개발에 열려 있던 책(10편 모두 `dev`)은 `setDevRelease` 로 **관문을 다시 돌려 다시 연다** — 걸리면 닫힌 채 남는다(rollback.sql ②).
