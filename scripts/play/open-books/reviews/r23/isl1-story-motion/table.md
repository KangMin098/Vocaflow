# 섬 1 유닛 맞춤 이야기 31편 — 보는 이야기 낭독 넘김표

> 23차-2 · 만든 때 2026-12-25T07:52:59.306Z · 도구 `build.mts`(읽기만) · 문장별 시간표 [timetable.json](./timetable.json) · 행 상세 [rows.json](./rows.json)

- 그림 근거: 그래픽 가지 `feat/play-papercut` 커밋 `3dd243192` 의 `art-src/game/story/manifest.json` + 커밋된 webp 바이트 + Storage 바이트 sha
- 낭독 근거: `scripts/play/open-books/audit-records/<bundle_id>.json` → `narrationAuditGate`
- 시각 기준: start·end = clear 쪽 소리(elements.narration[set=clear, page] 의 audio wav) 안의 초. start 는 narration_v2.sentences[].start(publish.mjs nextElementsV2 가 그 쪽 소리 sentence_starts 에서 옮김), end = 같은 쪽 다음 문장 start · 마지막 문장은 쪽 소리 seconds. starts_match_page_audio = 쪽 소리의 sentence_starts 와 같은지. 문장 클립(clear·story) 기준: 각 클립 파일 0 .. seconds. seq_clear·seq_story = 같은 벌 클립을 문장 차례대로 틈 0 으로 이은 줄의 시각(클립이 빠지면 거기서 null). 쪽 소리 wav 는 R14 듣기 판정(auditClips = 문장 클립만)에 들어 있지 않다 — 검증된 낭독만 쓰려면 문장 클립을 쓴다. story 벌은 쪽 소리가 없다.

요약: 이야기 **31** · 새 그림 다 됨 **15** · R14 통과 **20** · 문장 시각 다 있음(문장 클립 기준) **30** · 쪽 소리 기준까지 다 있음 **6** · R14+시각 **20** · 셋 다(R14·R17·시각) **4**

그림 칸: 새 = 지금 그래픽 커밋과 sha·바이트·판정 pass 가 같은 쪽 · 앞 판 = 그래픽 앞 커밋에 pass 로 있었으나 그 뒤 다시 그려 지금 manifest 와 sha 가 다른 쪽 · 옛 = 그래픽 출처 없는 낱말 카드 나란히 그림.

| 유닛 | 이야기 | 꾸러미 rev | 새/쪽 | 앞 판 | 옛 | R14 | 문장 | clear 클립 | 쪽 소리 시각 | clear 합(초) | story 클립 | R14+시각 | 셋 다 | 못 쓰는 까닭 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | The Sun, the Moon, and My Egg | 3 dev | 8/8 | 0 | 0 | audit_stale | 8 | 8 | 5 | 15.64 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 2 | Pip Is Pink | 2 dev | 7/7 | 0 | 0 | 통과 | 7 | 7 | 5 | 23.06 | 0 | 예 | 예 | — |
| 3 | One, Two, Three | 3 dev | 6/6 | 0 | 0 | audit_stale | 6 | 6 | 5 | 17.71 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 4 | Is It a Bird? | 2 dev | 7/7 | 0 | 0 | 통과 | 7 | 7 | 6 | 18.84 | 0 | 예 | 예 | — |
| 5 | Here Is My Box | 3 dev | 6/6 | 0 | 0 | audit_stale | 6 | 6 | 3 | 15.09 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 6 | Pip and the Yellow Bag | 1 dev | 0/6 | 0 | 6 | 통과 | 6 | 6 | 4 | 19.71 | 0 | 예 | 아니오 | 새 그림 0/6 — 옛 낱말 카드 그림 6 |
| 7 | This Is My Head | 2 dev | 7/7 | 0 | 0 | 통과 | 7 | 7 | 2 | 17.01 | 0 | 예 | 예 | — |
| 8 | We Are a Family | 2 draft | 6/6 | 0 | 0 | audit_missing | 6 | 4 | 4 | 10.59 | 0 | 아니오 | 아니오 | R14 audit_missing · clear 클립 없는 문장 2/6 |
| 9 | Here Is My Bread | 2 dev | 7/7 | 0 | 0 | audit_stale | 7 | 7 | 6 | 13.93 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 10 | I Run and I Sit | 2 dev | 6/6 | 0 | 0 | audit_stale | 6 | 6 | 6 | 14.68 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 11 | A Horse and a Mouse | 2 dev | 7/7 | 0 | 0 | 통과 | 7 | 7 | 7 | 20.9 | 0 | 예 | 예 | — |
| 12 | The Sun and the Moon | 1 dev | 0/8 | 0 | 8 | 통과 | 8 | 8 | 2 | 23.17 | 0 | 예 | 아니오 | 새 그림 0/8 — 옛 낱말 카드 그림 8 |
| 13 | My Hat and My Shoe | 3 dev | 6/6 | 0 | 0 | audit_stale | 6 | 6 | 6 | 19.63 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 14 | I See a Mouse and My Shoe | 1 dev | 0/6 | 0 | 6 | 통과 | 6 | 6 | 6 | 24.07 | 0 | 예 | 아니오 | 새 그림 0/6 — 옛 낱말 카드 그림 6 |
| 15 | A Hot Cup | 2 dev | 6/6 | 0 | 0 | audit_stale | 6 | 6 | 6 | 20.1 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 16 | Rain or Sun, I Am Happy | 2 dev | 6/6 | 0 | 0 | audit_stale | 6 | 6 | 6 | 20.81 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 17 | My Yellow Shoe | 1 dev | 0/6 | 0 | 6 | 통과 | 6 | 6 | 5 | 18.4 | 0 | 예 | 아니오 | 새 그림 0/6 — 옛 낱말 카드 그림 6 |
| 18 | Sun, Rain, and Me | 1 dev | 0/8 | 0 | 8 | 통과 | 8 | 8 | 7 | 20.97 | 0 | 예 | 아니오 | 새 그림 0/8 — 옛 낱말 카드 그림 8 |
| 19 | This Is My Arm | 3 dev | 6/6 | 0 | 0 | audit_stale | 6 | 6 | 5 | 19.41 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 20 | My Leg and Me | 3 dev | 6/6 | 0 | 0 | audit_stale | 6 | 6 | 4 | 16.72 | 0 | 아니오 | 아니오 | R14 audit_stale |
| 21 | Is This My Leg? | 1 dev | 0/7 | 0 | 7 | 통과 | 7 | 7 | 3 | 15.75 | 0 | 예 | 아니오 | 새 그림 0/7 — 옛 낱말 카드 그림 7 |
| 22 | The Sun and the Moon | 1 dev | 0/6 | 0 | 6 | 통과 | 6 | 6 | 4 | 21.26 | 0 | 예 | 아니오 | 새 그림 0/6 — 옛 낱말 카드 그림 6 |
| 23 | Bread and Milk | 1 dev | 0/6 | 0 | 6 | 통과 | 6 | 6 | 5 | 15.12 | 0 | 예 | 아니오 | 새 그림 0/6 — 옛 낱말 카드 그림 6 |
| 24 | My Happy Family | 1 dev | 0/7 | 0 | 7 | 통과 | 7 | 7 | 4 | 19.03 | 0 | 예 | 아니오 | 새 그림 0/7 — 옛 낱말 카드 그림 7 |
| 25 | My Yellow Shoe | 1 dev | 0/7 | 0 | 7 | 통과 | 7 | 7 | 2 | 19.11 | 0 | 예 | 아니오 | 새 그림 0/7 — 옛 낱말 카드 그림 7 |
| 26 | One, Two, Three | 1 dev | 0/7 | 0 | 7 | 통과 | 7 | 7 | 6 | 20.77 | 0 | 예 | 아니오 | 새 그림 0/7 — 옛 낱말 카드 그림 7 |
| 27 | My Family and Our Car | 1 dev | 0/8 | 0 | 8 | 통과 | 8 | 8 | 5 | 22.88 | 0 | 예 | 아니오 | 새 그림 0/8 — 옛 낱말 카드 그림 8 |
| 28 | My Ear | 1 dev | 0/7 | 0 | 7 | 통과 | 7 | 7 | 4 | 23.24 | 0 | 예 | 아니오 | 새 그림 0/7 — 옛 낱말 카드 그림 7 |
| 29 | Big and Small | 1 dev | 0/7 | 0 | 7 | 통과 | 7 | 7 | 4 | 19.78 | 0 | 예 | 아니오 | 새 그림 0/7 — 옛 낱말 카드 그림 7 |
| 30 | The Sun and the Moon | 1 dev | 0/8 | 0 | 8 | 통과 | 8 | 8 | 5 | 23.1 | 0 | 예 | 아니오 | 새 그림 0/8 — 옛 낱말 카드 그림 8 |
| 31 | I Can Run | 1 dev | 0/7 | 0 | 7 | 통과 | 7 | 7 | 2 | 22.08 | 0 | 예 | 아니오 | 새 그림 0/7 — 옛 낱말 카드 그림 7 |
