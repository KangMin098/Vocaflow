# 이야기 그림 책 화면 — 앱 세션용 한 쪽 메모 (그래픽 가지 → 통합 가지)

> 2026-12-24 · 그래픽 가지 `feat/play-papercut`. 이 가지에서는 스위치를 켜지 않는다 — 학습자 책 자료와 제품 경로는 그대로다. 켜는 일은 앱 세션이 통합 가지에서 한다.
> 근거 커밋: `6e79dac42`(책 화면) · `37cbc0db0`(캡처 도구) · 그림은 11회차 다시 그린 쪽까지(목록 `032742321` · `2f98906f4`) 진행 기록 「11회차」의 커밋 해시를 따른다.

## 1. 구성 요소가 받는 값

`PaperBook`(`apps/web/src/components/kids/papercut/PaperBook.tsx`)은 `BookActivity` 가 넘기는 값을 그대로 받는다. 이야기 그림을 위해 **새 prop 은 없다**.

| 값 | 어디서 | 이야기 그림일 때 |
|---|---|---|
| `image` (쪽 그림 주소) | `activity.pages[i].image` → `flatArt()`(대응표에 없으면 그대로) | `/kids/papercut/story/<책 id>/p<n>.webp` |
| `imageAlt` | `pages[i].imageAlt` | 쪽 문장 그대로 |
| `tokens` · `narrating` | `pages[i].line`(문장·낱말 시각) | 쪽 문장. 낱말 시각은 실제 낭독 클립 시각을 써야 한다(고정 화면은 등간격 가짜) |
| `spots` | `pages[i].hotspots` | **없음(빈 배열)** — 이야기 그림에는 낱말 자리 자료가 아직 없다 |
| `page` · `pageCount` | 책 상태 | 쪽 리본의 잎 수 = 쪽 수(6~8) |

**비율 판정**: `PaperBook` 은 `image.startsWith('/kids/papercut/story/')` 일 때만 `.pb-scene` 에 `data-book-art="story"` 를 단다. 그림이 Storage 주소 등 다른 경로로 오면 이 판정이 꺼져 옛 4:3 틀로 잘린다 → 그때는 판정을 넓히거나 `pages[i]` 에 비율 값을 실어 넘기는 쪽으로 바꿔야 한다(이 가지는 계약을 바꾸지 않았다).

## 2. 비율과 자리 (`paper-book.css` 끝 「10회차 ④」 묶음)

| 항목 | 옛 평면 그림(기본) | 이야기 그림(`data-book-art=story`, 게임 그림 켬) |
|---|---|---|
| 쪽 비율 `--pb-ratio` | 0.75 (4:3) | 0.6667 (3:2) — 그림 원본 1536×1024 와 같아 잘림 없음 |
| 책 너비 `--pb-w` | `min(60cqw, 70cqh)` | `min(64cqw, 80cqh)` |
| 책 위 여백 `--pb-top` | `12cqh` | `12.5cqh` |
| 그림 결 덧칠 | 종이 결 필터·덧칠 | 끔(`filter:none`, `::before` 배경 없음 — 안쪽 그림자만) |
| 쪽 리본 `.pb-leaves` | **모든 책**: 표지 오른쪽 바깥 `right: calc(50% - var(--pb-w)/2 - 70px)`, `top: calc(var(--pb-top) - 6px)` | 같음 |
| 앞 발자국 `.pb-back` · 다음 `.kids-next` | 책 아래 모서리 위 | 책 **아래**: `top: calc(var(--pb-top) + var(--pb-w)*var(--pb-ratio) + 26px)` |
| 글 띠 `.pb-line` | 제한 없음 | `max-width: calc(var(--pb-w) - 190px)` (긴 문장은 두 줄) |

주의: 쪽 리본 자리 규칙은 **옛 책에도 걸린다**(채점 r10 지적). 옛 평면 그림 책 화면의 리본 새 자리와 960 폭 캡처는 아직 없다 — 켤 때 함께 찍는다.

## 3. 그림 파일과 목록

- 그림: `apps/web/public/kids/papercut/story/<책 id>/p<n>.webp` 97장(15권). `art-src/game/story/export-web.mjs` 가 manifest 의 webp sha256 을 대조해 복사한다(손으로 넣지 않는다).
- 목록: `story-books.ts` 의 `STORY_BOOKS` — `{ id, unitNo, pages: [{ page, text, src, width, height }] }`. 생성물이라 고치지 않는다. 지금은 캡처 고정 화면(`tests/e2e/fixtures/play-storybook-entry.tsx`)만 읽는다.
- 쪽 소리·낱말 자리는 이 목록에 없다 — 어드민 꾸러미의 클립 색인과 이어 붙이는 일은 앱 세션 몫이다.

## 4. 확인 방법

`cd apps/web && node tests/e2e/play-storybook.shots.ts [--books <id,…>]` — 서버·DB 없이 실제 `KidsCoursePlayer → BookActivity → PaperBook` 경로를 1194×834·1366×1024 로 찍고, 쪽마다 그림·글 띠·누를 것의 겹침과 문장 일치를 `output/play-papercut/storybook/index.json` 에 적는다. 마지막 실행: 194장 · 종이 책 194 · 문제 0. 「다음」 발자국은 194장 어디에도 보이지 않았다(나오는 조건은 이 가지에서 확인하지 않았다 — 켤 때 그 상태를 따로 찍는다).

## 5. 덧붙임 — 섬 2 색·수 낱말 그림 칸(`da7967008`)

`apps/web/public/kids/papercut/words/isl2-extra.json` 이 19낱말(색 9 · one~ten)을 `{ src, x, y, columns: 4, rows: 4 }` 로 준다 — `letterIslandWordArt()` 의 `LetterIslandPicture` 와 같은 모양이라 `picture` 값으로 그대로 넣을 수 있다. 시트는 `isl2-extra-1.webp`(16칸) · `isl2-extra-2.webp`(첫 줄 3칸). 그림 꾸러미(`picture-packet-isl2.mts`)나 `PLAY_WORDS` 에 붙이는 일은 앱 세션 몫이다.
