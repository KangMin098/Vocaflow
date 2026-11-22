# 교재 원천 수요 조사 (W1 · 2026-11-22)

이 문서는 근거 설계 `SOURCE_DESIGN_demand-first.md` §1 · §9 를 따른다. 수요원 목록과 첫 제안값은 [DEMAND_SOURCES.md](./DEMAND_SOURCES.md)에 이미 있으므로, 여기서는 **새로 확인한 값과 차이만** 적는다.

값의 꼬리표는 셋이다.
- **확정**: 코드나 DB 에서 직접 읽은 값.
- **제안**: 설계 문서나 S21 조사에서 읽은 값.
- **미정**: 근거가 없는 값. 지어내지 않았다.

## 수요원별 값

| 수요원 | 값 | 꼬리표 | 근거 |
|---|---|---|---|
| D1 학습지도 | 받는 칸: 고1 26 · 고2 26 · 고3 25 = 77칸. 칸마다 2권 · 권당 16문항 · 권당 지문 16 | 확정(칸 규칙) · 제안(칸 수) | `definition.ts:53-54` · `F1_DESIGN:29` · 칸 수는 `SOURCE_DESIGN §1-1`(16:40 자리표 실값) |
| D1 | `source_demand_plan` 에 행이 없다. 지금은 화면이 `definition.ts` 에서 계산한다 | — | DB 조회(4행 · learning_map 없음) |
| D2 Reading | 7권(1~7단) · 권당 10단원 · 60문항 | **확정** | DB `textbook_volume_renders` reading 7행(units 10 · items 60) |
| D2 | 권당 지문 60(상한 쪽) | 제안 | `compose-unit.ts:3,20,410` — 「문항 자체가 지문」 · 한 단원 안 원글은 서로 다름 |
| D2 | 판 수 · 유형 몫 · 1~2단(초등)이 띠 밖인지 | 미정 | — |
| D3 Vocab · D4 Syntax | **6권(2~7단) · 권당 20단원 · 120문항** | **확정** | DB `textbook_volume_renders` vocab 6 · syntax 6행(units 20 · items 120) |
| D3 · D4 | 지문형 문항 비율 · 권당 지문 · 판 수 | 미정 | 단원 문항(`unit_vocab` · `blank_word` · `grammar_fix` · `word_order`)은 문장 단위다(`_c/SURVEY.md:99`) |
| D5 시중 교재를 덮는 교재 | 아래 교재군 표 | 제안 · 미정 | — |
| D6 기출분석 · 그 밖 | 아래 기능 표 | 제안 · 미정 | — |

> **차이 — 고쳐야 할 값.** `series-catalog.ts:28` 의 `ITEMS_PER_VOLUME = 60` 은 Reading 에만 맞다. 실제로 찍힌 Vocab · Syntax 권은 120문항이다. 그런데 `source_demand_plan` 의 series_vocab · series_syntax 는 `items_per_book` 을 60 으로 두고 있다(그 근거는 S 의 앞선 제안값이었다).

## D5 · 교재군 (시장 코퍼스 실측 → 우리 쪽 제안)

시장 쪽 시리즈 수는 `docs/reports/textbook-market-series.json` 에서 읽었다(2026-09-06 생성 · 문서 75 · 시리즈 22 · 출판사 6). 이 수는 시장의 실측이지 우리 계획이 아니다.

| 교재군 | 시장 시리즈 수 | 우리 쪽 | 권수 제안 | 근거 |
|---|---|---|---|---|
| 유형서(유형독해) | 독해 16 안에 섞여 있음(예: 「빠른독해 바른독해 - 유형독해」) | D1 의 유형 연습 품목(`type_practice`)이 이 쓰임이다 | D1 과 같음 — 따로 세지 않는다 | `C2_DESIGN` §7 · `F1_DESIGN:29` |
| 주제별 · 기본 독해 | 독해 16 | D2 Reading | D2 와 같음 | `series-catalog.ts:162` |
| 실전 모의(모의고사형) | 독해 16 안에 섞여 있음(「수능실전」 · 「EBS 수능특강」) | 없음 | **미정** — 권수의 근거가 없다 | `F0_PROGRAM:61` 은 교재 종류 이름만 든다 |
| 어휘 | 3 | D3 Vocab | D3 와 같음 | 앞 표 |
| 구문 | 2 | D4 Syntax | D4 와 같음 | 앞 표 |
| 내신 | 1 | 만들지 않는다 | **0권(확정)** | `series-catalog.ts:229` `SCHOOL_SERIES_BLOCKED` — 교과서 본문이 출판사 저작물이다 |
| 듣기 | 코퍼스에 없음 | 자리만 둔다 | 0권(지금) | `C2_DESIGN:83` · `_c/SURVEY.md:56` — 재고 0 · 음원 권리 대기 |

D5 의 결론: 따로 원천을 더 부르는 교재군은 실전 모의 하나뿐이고, 그 권수는 미정이다. 다른 교재군은 D1~D4 와 겹치거나 0권이다.

## D6 · 지문을 쓰는 다른 기능 (apps/web grep)

| 기능 | 위치 | 원천 수요 | 꼬리표 |
|---|---|---|---|
| 공장 납품 · 재사용(DCP 주문) | `lib/csat/map/v62/factory-bridge/dcp-request.ts` · `dcp-reuse.ts` · `lib/csat/factory.ts` · `/csat/factory/[deliveryId]` | D1 과 같은 재고(`csat_dcp_items`)를 쓴다. 따로 더 세지 않는다 | 확정(코드) |
| 교재 화면 연습 | `/library/textbooks/[series]/[step]` | D2~D4 재고에서 뽑는다. 따로 더 세지 않는다 | 확정(`_c/SURVEY.md:134`) |
| 읽기 속도 확인 | `lib/csat/check-tools/material.ts` | 새로 쓴 글: 지문 2벌 × 2 = 4편(+ 예비). 시범 지문은 아직 통과 0 | 제안(`_s/check-tools/RESULT_FORMAT.md:93` · `FEASIBILITY.md:162`) |
| 원인 진단 문항 | `_s/cause-evidence` (화면 코드는 아직 없음) | 새 지문 70~110낱말 · 문항마다 지문 1편 · 원인 5개에 45~75문항 | 제안(`_s/cause-evidence/ORDER_LIST.md:8`) |
| 기출 문항 보기 · 연습 | `/csat/item/[slug]` · `/csat/practice/[slug]` | 기출 지문이다. 원천 수요가 아니다 | 확정 |
| 글 읽기 · 기사 연습 | `/text/[id]` · `lib/learner/article-practice-activity.ts` | `library_articles` 를 그대로 쓴다. 교재 원천 수요가 아니다 | 확정 |

## 사용자가 정할 값

1. D2~D4 의 판 수와 권당 지문 수. Vocab · Syntax 에서는 지문형 문항의 비율도 정해야 한다.
2. Reading 1~2단(초등)이 수요에 드는가. 지금 띠(`SLOT_BANDS`)는 중학 · 기초까지만이다.
3. D5 실전 모의형을 만들지, 만든다면 몇 권인지.
4. D6 원인 진단 문항의 규모(45~75 가운데 어디)와, 그 문항들을 공장 원천에서 받을지.
5. 수요원끼리 같은 글을 겹쳐 써도 되는지(`overlap_rule`). 지금은 모든 수요원이 미정이다.
6. `SOURCE_DESIGN §9` 의 여유 계수(기본 1.2)와 칸마다 권수 목표(기본 2).

## DB 에 넣을 행 (넣기는 리드)

`source_demand_plan` 에 넣거나 고칠 행이다.

| demand_id | 바꿀 값 | status | evidence |
|---|---|---|---|
| series_vocab | `items_per_book` 60 → **120** | confirmed | `textbook_volume_renders` vocab 6행 · units 20 · items 120 |
| series_syntax | `items_per_book` 60 → **120** | confirmed | `textbook_volume_renders` syntax 6행 · units 20 · items 120 |
| series_reading | status 는 proposed 그대로 두고 books 7 · items 60 만 확정으로 근거에 적는다 | proposed | `textbook_volume_renders` reading 7행 · units 10 · items 60 · 지문 60 은 제안 |
| learning_map (새 행 · 쓸 경우) | books null · passages_per_book 16 · items_per_book 16 | confirmed | `definition.ts:53-54` · `F1_DESIGN:29` |

D6 의 두 기능(읽기 속도 · 원인 진단)은 아직 `DEMAND_SOURCES` 에 id 가 없다. 행을 넣기 전에 수요원으로 더할지부터 정해야 한다(위 4번).
