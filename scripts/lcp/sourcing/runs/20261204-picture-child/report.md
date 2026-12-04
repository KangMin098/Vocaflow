# 소싱 요청 보고 — 2026-12-04 그림책 · 초등 · 5권 (선정까지, DB 적재 안 함)

주문: 「초등학생용 짧은 그림책 5권」
해석: `kind:picture_book · genres:[] (장르 무관) · audience:child · rank:fit · count:5` (request.json)
— P1 에서는 장르가 필수라 이 주문을 받을 수 없었다. 그림책은 장르 생략 가능, 그림책 소스만 탐색(StoryWeaver 레벨 1·2 / GDL / Book Dash / Bloom), 장편 소스는 건너뛴다.

## 소스

| 소스 | 결과 |
|---|---|
| StoryWeaver | 100건 (레벨 1·2) |
| Global Digital Library | 100건 (content-api, 책별 라이선스) — plan 전용 |
| Book Dash | 100건 (English 214권 중, 전권 CC BY 4.0) — plan 전용 |
| Bloom Library | **오류** — OPDS API 키(BLOOM_API_KEY) 없음 |
| SE·PG·Lit2Go 등 | 그림책 소스가 아니라 건너뜀 |

권리 탈락 24건(CC NC 17 · 라이선스 표기 없음 7) · 보류 15(CC BY-SA) · 통과 234 · 이미 보유 1(Ammachi's Amazing Machines).
GDL·Book Dash 는 인기 신호가 없어(popularity=null → 0) 상위가 StoryWeaver 로 채워졌다. 두 소스는 source CHECK 제약 밖이라 지금은 어차피 적재 불가(`committableSources`).

## 고른 5권 — 전부 StoryWeaver 레벨 1, Pratham Books, CC BY 4.0

| 책 | 근거 | 표시 문구(CC BY 4.0 필수) |
|---|---|---|
| Too Big! Too Small! | 크기 비교 반복 문형, 레벨 1 최다 읽힘(184k) | “Too Big! Too Small!” by Lavanya Karthik (text & illustrations), © Pratham Books, via StoryWeaver (https://storyweaver.org.in/stories/16411-too-big-too-small), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). |
| Watch Out! The Tiger is Here! | 동물 경고 소리 의성어 반복, 점수 1위 | “Watch Out! The Tiger is Here!” written by Sejal Mehta, illustrated by Rohan Chakravarty, © Pratham Books, via StoryWeaver (https://storyweaver.org.in/stories/21602-watch-out-the-tiger-is-here), licensed under CC BY 4.0. |
| Gappu Can't Dance | 자기효능감 주제, 동작 동사 반복(110k) | “Gappu Can't Dance” written by Menaka Raman, illustrated by Krishna Chandran, © Pratham Books, via StoryWeaver (https://storyweaver.org.in/stories/48016-gappu-can-t-dance), licensed under CC BY 4.0. |
| The Race | 비교·순서 표현(89k) | “The Race” written by Kanchan Bannerjee, illustrated by Kavya Singh and Natasha Mehra, © Pratham Books, via StoryWeaver (https://storyweaver.org.in/stories/12294-the-race), licensed under CC BY 4.0. |
| Lost and Found | 장소 전치사 반복(89k) | “Lost and Found” by Sukhada Rahalkar (text & illustrations), © Pratham Books, via StoryWeaver (https://storyweaver.org.in/stories/356-lost-and-found), licensed under CC BY 4.0. |

작가·그림 작가·읽힘 수는 `GET /api/v1/stories/<slug>`(2026-12-04) 실측. **점수 순위를 뒤집었다** — 3위 Wild Cat! Wild Cat! 은 1위와 같은 작가·시리즈라 6위 Lost and Found 로 교체.

## 주의 — 적재 전 확인

- **StoryWeaver `/stories/<slug>/read` 가 2026-12-04 모든 책에 401**(“You are not authorized to read this story.”). LCP 적재기(`ingestFromStoryWeaver`)는 이 API 의 뒷장으로 책별 라이선스를 확정하므로, 지금 commit/process 하면 적재가 실패한다. 위 라이선스는 소스 기본값(CC BY 4.0)이며 뒷장 확인 전이다.
- 저자 없는 작품 키(`race|`·`lost and found|`)는 제목만으로 보유 대조한다 — 흔한 제목은 오대조 가능.
