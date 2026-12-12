# V0 칸 분석 — V0 계열 30편이 왜 readable_from_v=1 인가 (2026-12-06, 읽기 전용)

## 결론: (b) 구조적 — 자가 V0 을 아예 내지 않는다
- `article_coverage_from_words` 는 `generate_series(1, 10)` 으로 키 "1"~"10" 만 만든다. 키 "0" 이 없다.
- `readable_from_cov`(트리거 `trg_set_readable_from_v`, 95/98)도 `generate_series(1, 10)` 에서 최소값을 찾는다.
- 따라서 어떤 본문이든 readable_from_v 의 하한은 1. 낱말 교체로는 V0 이 절대 나오지 않는다.
- V0 낱말의 정의 자체는 있다: `shared_dictionary.v_level` 에는 0 이 없지만(1~11), `coverage_calc_v` 가
  `coverage_kid_core_independent.tier`(0: 289낱말 · 1: 23 · 2: 59)로 낮춰 0 을 돌려준다. 즉 낱말 쪽은 0 을 주는데 자가 버린다.

## 필요한 변경 (함수 — 승인 필요, 이번 작업은 쓰기 없음)
1. `article_coverage_from_words`: `generate_series(1, 10)` → `generate_series(0, 10)`.
2. `readable_from_cov`: `generate_series(1, 10)` → `generate_series(0, 10)`.
3. 대상 글 `compute_article_coverage` 재실행(트리거가 readable/comfortable 재계산).
- 영향: 키 "0" 추가는 다른 글의 1~10 값을 바꾸지 않는다. tier-0 낱말만으로 95% 넘는 글만 V0 으로 내려온다
  (`curriculum_supply` 는 이미 0~11 을 센다). `select_article_vocab` 의 `least(6, readable+1)` 하한은 V0 글에서 1 이 된다 — 확인 필요.

## 고쳐도 V0 이 되는 글 (같은 규칙으로 V0 커버리지 재계산, 사전 미등재 낱말 제외 = 함수와 동일)
| 글 | V0 커버리지 | V0 을 막는 낱말(calc_v) |
|---|---|---|
| Big Pig and Little Duck-1 | 94.1 | pink(2) |
| Big Pig and Little Duck-2 | 87.5 | feet(1) happy(1) |
| Big Pig and Little Duck-3 | 93.3 | bag(1) |
| Big Pig and Little Duck-4 | **100** | — |
| Big Pig and Little Duck-5 | 93.3 | sad(1) |
| Big Pig and Little Duck-6 | 71.4 | step(1) swim(1) |
| Big Pig and Little Duck-7 | 91.7 | sky(1) |
| Big Pig and Little Duck-8 | 78.6 | strong(1) hat(1) |
| Big Pig and Little Duck-9 | **100** | — |
| Big Pig and Little Duck-10 | 87.5 | afternoon(1) comes(1) |
| Kitty and the Squirrel-1 | **100** | — |
| Kitty and the Squirrel-2 | 92.9 | slowly(1) |
| Kitty and the Squirrel-3 | 84.6 | sky(1) comes(1) |
| Kitty and the Squirrel-4 | **100** | — |
| Kitty and the Squirrel-5 | 88.2 | food(1) comes(1) |
| Kitty and the Squirrel-6 | **100** | — |
| Kitty and the Squirrel-7 | 83.3 | wall(1) comes(1) |
| Kitty and the Squirrel-8 | **100** | — |
| Kitty and the Squirrel-9 | 94.1 | food(1) |
| Kitty and the Squirrel-10 | 77.8 | food(1) spring(1) comes(1) |
| Sky and Little Dog-1 | 76.9 | sky(1) |
| Sky and Little Dog-2 | 80.0 | sky(1) happy(1) |
| Sky and Little Dog-3 | 82.4 | nose(2) sky(1) |
| Sky and Little Dog-4 | 87.5 | sky(1) |
| Sky and Little Dog-5 | 71.4 | comes(1) sky(1) |
| Sky and Little Dog-6 | 85.7 | sky(1) |
| Sky and Little Dog-7 | 75.0 | sky(1) hear(1) |
| Sky and Little Dog-8 | 66.7 | sky(1) hat(1) feet(1) |
| Sky and Little Dog-9 | 70.6 | bit(1) sky(1) |
| Sky and Little Dog-10 | 83.3 | sky(1) room(1) |

- 함수만 고치면 **6편**(30 중)만 V0. 글이 14~17 토큰으로 짧아 막는 낱말 1개가 5~8%p 를 깎는다 — 대부분 0 개만 허용.
- 30편 달성은 함수 수정 + 다음 중 하나가 함께 필요:
  - (데이터) 반복되는 막는 낱말을 kid-core tier 0 에 넣는 판단: `sky`(제목 주인공 이름 — 10편), `comes`(=come 활용형이 tier 0 을 못 받음 — 굴절 기준 처리 확인), `food`, `happy`, `feet`(=foot), `hat`, `sad`, `bag`, `pink`, `nose`, `wall`, `room`, `hear`, `swim`, `step`, `strong`, `slowly`, `afternoon`, `spring`, `bit`.
  - (본문) 발행 글이라 이번에 고치지 않음. 고친다면 위 낱말을 tier-0 낱말로 바꾸거나 주인공 이름 Sky 를 고유명사로 빼야 한다.
- 참고: 현재 V1 기준으로는 30편 모두 ≥95% (최저 95.2) — V1 칸에는 문제 없음.
