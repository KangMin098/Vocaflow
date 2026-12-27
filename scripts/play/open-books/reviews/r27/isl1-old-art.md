# 27차-6 섬 1 유닛 맞춤 이야기 31편 — 옛 그림 다시 셈

> 2026-12-25 21:41 KST(`made_at` 2026-12-25T12:41:12.100Z) · 도구 [isl1-old-art.mts](./isl1-old-art.mts)(읽기만 · 쓰기 0) · 행 상세 [isl1-old-art.json](./isl1-old-art.json)(sha256 `3e1a5a145ef8770c33ef8ac1a8cad0a99ea4676d9c33cb16d4de7b0673c00037`)

## 근거

- DB(개발 `jajenrevcbmrpaliomxv`): `library_books.illustrations`(source `manual` · `own-unitfit-*`) 쪽마다 url·sha256 · 최신 `play_book_bundles` revision · Storage 바이트 sha 208쪽 전수(불일치 0).
- 그래픽 가지 `feat/play-papercut` HEAD `6e59faa63`(읽기만 · 커밋된 것만): `art-src/game/story/manifest.json` sha256 `9de21ae9585551b09655da555a8af1433407171ddb0678dcbc4105a9ac0d8811` — 25차 기준 `3dd243192` 와 **같다**. 그 뒤 26커밋은 섬 3 이야기·조각·도구뿐이고 **섬 1 manifest 변화 0**.
- 그래픽이 요청을 받아 착수함(커밋 안 된 것 — 셈에 넣지 않음): `db13e4a16` `_prompts9.json` = 섬 1 16권 110쪽(요청 표 619–634 그대로) · 작업 트리 `_wip/` 에 first-picnic p1–p6 · everyday-review p1–p8 · animal-homes p1–p5 첫 그림, `_wip/_codexwait.txt` 에 섬 1 16쪽 둘째 판정(Codex) 대기 — Codex 주간 한도 초기화 2026-12-27 07:33 KST 뒤.
- 판정 규칙: 새 = r23 `build.mts` R17 넷(출처 그래픽 · manifest sha = DB sha · pass · 커밋 webp 바이트 = DB sha · Storage 바이트 = DB sha). 바꿈 후보 = `swap-pages-r9.mts` 책 단위 규칙(한 책의 모든 쪽이 그래픽 pass + 두 AI 쪽 판정 pass 여야 그 책을 바꿈).

## 요약

이야기 31 · 쪽 208 · **새 그림 다 됨 15편(97쪽)** · **옛 그림 남음 16편(111쪽)** — 25차(`55c76a8df`) 셈과 같다.

- 그래픽에 새 그림(pass)이 있는데 DB 에 안 바꾼 쪽: **1** — Bread and Milk(유닛 23) p1. 그 책의 다른 쪽은 p2 fail · p3–p6 pending 이라 책 단위 규칙으로 **바꿈 후보 아님(남은 쪽 기다림)**. → 바꿈 후보 책 **0** · 바꾸기 계획 없음.
- 정말 없는 쪽(그래픽 요청): **110쪽 · 16편**(15편 전 쪽 + Bread and Milk p2–p6).
- 쪽 바꾼 10편(24차 `3ca2bca22` · 유닛 1·3·5·9·10·13·15·16·19·20)은 DB 그대로 새 그림 다 됨.

## 표

| 유닛 | 이야기 | story_id | 쪽 | 새 | 옛 | 그래픽 manifest(옛 쪽) | 그래픽에 있고 안 바꿈 | 정말 없음 | 판정 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | The Sun, the Moon, and My Egg | unit-fit-sky-things | 8 | 8 | 0 | — | — | — | 새 다 됨 |
| 2 | Pip Is Pink | unit-fit-colors | 7 | 7 | 0 | — | — | — | 새 다 됨 |
| 3 | One, Two, Three | unit-fit-numbers | 6 | 6 | 0 | — | — | — | 새 다 됨 |
| 4 | Is It a Bird? | unit-fit-animals | 7 | 7 | 0 | — | — | — | 새 다 됨 |
| 5 | Here Is My Box | unit-fit-my-room | 6 | 6 | 0 | — | — | — | 새 다 됨 |
| 6 | Pip and the Yellow Bag | unit-fit-first-picnic | 6 | 0 | 6 | pending 6 | — | p1–p6 | 그래픽 요청 |
| 7 | This Is My Head | unit-fit-body-friends | 7 | 7 | 0 | — | — | — | 새 다 됨 |
| 8 | We Are a Family | unit-fit-my-family | 6 | 6 | 0 | — | — | — | 새 다 됨 |
| 9 | Here Is My Bread | unit-fit-breakfast | 7 | 7 | 0 | — | — | — | 새 다 됨 |
| 10 | I Run and I Sit | unit-fit-move-together | 6 | 6 | 0 | — | — | — | 새 다 됨 |
| 11 | A Horse and a Mouse | unit-fit-big-small | 7 | 7 | 0 | — | — | — | 새 다 됨 |
| 12 | The Sun and the Moon | unit-fit-everyday-review | 8 | 0 | 8 | pending 8 | — | p1–p8 | 그래픽 요청 |
| 13 | My Hat and My Shoe | unit-fit-dress-up | 6 | 6 | 0 | — | — | — | 새 다 됨 |
| 14 | I See a Mouse and My Shoe | unit-fit-animal-homes | 6 | 0 | 6 | pending 6 | — | p1–p6 | 그래픽 요청 |
| 15 | A Hot Cup | unit-fit-warm-cold | 6 | 6 | 0 | — | — | — | 새 다 됨 |
| 16 | Rain or Sun, I Am Happy | unit-fit-feelings | 6 | 6 | 0 | — | — | — | 새 다 됨 |
| 17 | My Yellow Shoe | unit-fit-garden-trip | 6 | 0 | 6 | pending 6 | — | p1–p6 | 그래픽 요청 |
| 18 | Sun, Rain, and Me | unit-fit-outside-review | 8 | 0 | 8 | pending 8 | — | p1–p8 | 그래픽 요청 |
| 19 | This Is My Arm | unit-fit-hands-help | 6 | 6 | 0 | — | — | — | 새 다 됨 |
| 20 | My Leg and Me | unit-fit-feet-go | 6 | 6 | 0 | — | — | — | 새 다 됨 |
| 21 | Is This My Leg? | unit-fit-look-listen | 7 | 0 | 7 | pending 7 | — | p1–p7 | 그래픽 요청 |
| 22 | The Sun and the Moon | unit-fit-night-day | 6 | 0 | 6 | pending 6 | — | p1–p6 | 그래픽 요청 |
| 23 | Bread and Milk | unit-fit-snack-party | 6 | 0 | 6 | pass 1 · fail 1 · pending 4 | p1 | p2–p6 | 그래픽 요청(p2–p6) · p1 책 단위로 기다림 |
| 24 | My Happy Family | unit-fit-together-review | 7 | 0 | 7 | pending 7 | — | p1–p7 | 그래픽 요청 |
| 25 | My Yellow Shoe | unit-fit-color-room | 7 | 0 | 7 | pending 7 | — | p1–p7 | 그래픽 요청 |
| 26 | One, Two, Three | unit-fit-count-picnic | 7 | 0 | 7 | pending 7 | — | p1–p7 | 그래픽 요청 |
| 27 | My Family and Our Car | unit-fit-family-trip | 8 | 0 | 8 | pending 8 | — | p1–p8 | 그래픽 요청 |
| 28 | My Ear | unit-fit-animal-sounds | 7 | 0 | 7 | pending 7 | — | p1–p7 | 그래픽 요청 |
| 29 | Big and Small | unit-fit-opposite-play | 7 | 0 | 7 | pending 7 | — | p1–p7 | 그래픽 요청 |
| 30 | The Sun and the Moon | unit-fit-island-review | 8 | 0 | 8 | pending 8 | — | p1–p8 | 그래픽 요청 |
| 31 | I Can Run | unit-fit-colors-race-01 | 7 | 0 | 7 | pending 7 | — | p1–p7 | 그래픽 요청 |

## 다음

- 그래픽이 섬 1 쪽을 커밋(manifest pass)하면 이 도구를 다시 돌린다. 책의 옛 쪽이 전부 pass 가 된 책만 두 AI 쪽 판정(`_PAGE_ART_REVIEW_PROMPT.md` · 새 쪽 sha 결속) → `swap-pages-r9.mts --require-sha` 계획 sha → 승인 뒤 적용(r23 isl1-swap README 3–4 절차).
- 계약 §45 값은 바뀌지 않았다(새 그림 다 됨 15 · 셋 다 14).
