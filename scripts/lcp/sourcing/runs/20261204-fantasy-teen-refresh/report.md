# 재실증 — 2026-12-04 판타지 · 청소년 · 인기순 3권 `--refresh` (원본 run: ../20261204-fantasy-teen/)

같은 request(request.in.json = 원본 request.json)를 새 폴더로 다시 돌렸다. 선정·적재는 하지 않았다.

## 소스 상태 (2026-12-04 오전 재확인)

| 소스 | 결과 |
|---|---|
| Gutendex | HTTP 503 (22초) → 본가 HTML 폴백도 503 — **여전히 장애** |
| gutenberg.org | HTTP 503 |
| Lit2Go | HTTP 500 (`/lit2go/genres/1/fantasy/`) — **여전히 장애** |
| Standard Ebooks | 60건 정상 |
| Open Library(메타) | 9건 조회 · 7건 찾음 |
| 그림책 소스(StoryWeaver·GDL·Book Dash·Bloom) | kind=book 이라 건너뜀(새 라우팅) |

이미 보유 25작품(P1 의 3권 포함) · 보류 35 · 통과 0.

## 재실증 결과
PG 가 죽어 있어 실 응답으로는 ①②를 보이지 못했다. 대신 Gutendex 공개 스키마대로 만든 응답 픽스처로 테스트한다
(`apps/web/src/lib/library/sourcing/__tests__/sourcing-p2.test.ts` — 「Gutendex 픽스처」):
1. download_count → popularity_rank → 소스 안 백분위 → 점수(인기순 가중 0.7) — 9120/1450/40 다운로드가 pop 1/0.5/0 으로 들어간다.
2. SE `The Lost World — Arthur Conan Doyle` 와 PG `The Lost World — Doyle, Arthur Conan` 이 한 작품 키(`lost world|doyle`)로 묶이고 본문은 SE, PG 는 other_editions, 인기 신호는 판본 최댓값.
   - 이 테스트로 P1 결함을 하나 찾았다: SE 판본은 사망연도가 없어 보류, PG 판본은 통과라 판본 우선순위가 뒤집혀 PG 가 본문이 됐다. 같은 작품의 다른 판본이 준 사망연도를 빌려 쓰도록 고쳤다.
3. PG 머리말/꼬리말 제거: `packages/library-pipeline/src/normalize/boundary.test.ts`. 구형 텍스트의 「End of the Project Gutenberg EBook …」 줄이 본문 끝에 남던 결함을 고쳤다(끝 표지 중 가장 앞의 것에서 자름).

## Open Library 메타 관찰
보류 상위 9작품 중 7작품의 저자 사망연도를 찾았다(Burroughs 1950 · Hopkins 1940 · Dunsany 1957 · MacDonald 1905 · Morris 1896).
단, 제목이 일반적인 `Short Fiction — George MacDonald` 는 **1992 (동명이인)** 를 돌려줬다 — 그래서 OL 값은 메타데이터로만 두고 권리 판정에는 쓰지 않는다(S5 에서 Wikidata 로 확인).
