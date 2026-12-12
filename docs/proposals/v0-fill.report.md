# V0 채우기 제안 (보고서만 · 값은 바꾸지 않음) — 2026-12-05

지시함 ④-5. `shared_dictionary.v_level` 은 이번 작업에서 바꾸지 않는다(공통 규칙). 아래는 옮길 경우의 후보와 영향이다.

## 사실 (dev DB 실측)

- V0 표제어 0개. V1 893개는 빈도 순위로 정해져 기능어·추상어가 많다. V1 빈도 상위 150개의 실제 목록은 is · are · been · have · do · but · will · say · know · think · problem · system · question 따위다. 그림·소리로 가르칠 「첫 단어」가 아니다.
- 미취학 주제 단어(색·동물·몸·가족·음식·수·사물·인사·기본 동사) 102개를 직접 넣어 칸을 확인했다. 결과는 V1 65 · V2 19 · V3 13 · V4 4 · V5 1이다. 다음 그림 단어가 빈도 자로는 높은 칸에 있다.
  - apple · banana · duck · elephant · frog · lion · rabbit → V3
  - nose · pig · flower · jump → V4
  - monkey → V5

## 제안

V0은 「소리와 첫 단어」로 둔다. 빈도 대신 **그림으로 보일 수 있는 주제 낱말**로 채운다. 아래 1·2를 합쳐 100~150어이고, 확정 목록은 검수 뒤에 정한다.

1. 위 102개 가운데 V1~V2 84개를 V0으로 옮긴다. 목록: arm baby bag bear bed big bird black blue book brother brown bye car cat dad door down eat egg eye family fish five foot four green hair hand happy hat head hello hi horse leg mom mouth nine no one play please rain red run sad seven shoe sister sit six sleep small sorry sun ten thank three tree two up water white yes box bread cake cold cow cup dog ear eight face hot milk moon mouse orange pink rice star yellow
2. V3~V5에 있는 그림 단어 18개(apple … monkey)는 칸을 옮기지 않는다. 대신 미취학 단어장의 「그림 주제 묶음」(②-4 청사진)에서 칸과 관계없이 쓴다. 빈도 자의 칸을 낮추면 도서·글 커버리지가 흔들리기 때문이다.

## 옮기면 다시 계산할 것

다음 수치는 위 150개 기준의 상한이다.

| 대상 | 행 수 | 이유 |
|---|---|---|
| `shared_words`(v_level 복사본) | 1,974행 · 단어장 59개 | 단어의 칸 값 |
| `shared_word_sets.set_v_level` 등 | 59개 묶음 | 75% 지점 |
| `library_books.lexical_coverage` · `readable_from_v` | 360권 | 칸 1 누적이 줄고 칸 0이 생긴다. 지금 정의는 칸 1~10이라 V0을 쓰려면 정의를 넓혀야 한다 |
| `library_articles.lexical_coverage` | 1,034편 | 같은 이유 |
| `vocaflow_levels.dict_cumulative_count` | 12행 | 누적 수 |
| 진단 문항·`user_level_snapshots` | 확인 필요 | 칸별 문항 표본 |

이 표대로 하면 V0 행이 생겨도 95% 문턱에 미치는 영향은 작다. 읽히는 칸은 V3 이상에서 정해지고, 칸 0과 1의 합은 바뀌지 않기 때문이다. 다만 이것은 추정이며 재계산 전에는 확인되지 않는다.
