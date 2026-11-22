# 교재 원천 수요원 목록

정본 코드: `apps/web/src/lib/factory/source-slots/demand-sources.ts` (`demand-sources-1.0`, 2026-11-22). 계획 값이 없으면 「미정」(null)이며, 값을 지어내지 않는다.

| 수요원 | 종류 | 권수 · 권당 지문 · 권당 문항 | 수준 · 유형 | 근거 |
|---|---|---|---|---|
| learning_map 학습지도 | map | 칸×2권(권수 미정) · 16 · 16 | 4수준 · 전 유형 | definition.ts:53-54 · F1_DESIGN_bank-skeleton.md:29 · bank_product.kind = type_practice |
| series_reading Vocaflow Reading | series | 7 · 미정 · 60 | below~top · 독해 16유형 | series.ts:160-330 · series-catalog.ts:28,162 |
| series_vocab Vocaflow Vocab | series | 6 · 미정 · 60 | below~top · vocab_choice(+자리표 밖 2유형) | series-catalog.ts:112-122 |
| series_syntax Vocaflow Syntax | series | 6 · 미정 · 60 | below~top · grammar_choice(+자리표 밖 3유형) | series-catalog.ts:129-139 |
| other_pipeline 기타 파이프라인 · 시중 교재 전체를 덮는 교재 | pipeline | 미정 · 미정 · 미정 | 미정 | N_SOURCE_SLOTS.md:18 · F0_PROGRAM:61 |

- 수요원 5개: (가) 학습지도 1, (나) 시리즈 3과 기타 파이프라인 1(N_SOURCE_SLOTS.md 의 (가)(나) 나눔에 맞춤). 브랜드는 시리즈와 1:1이어서 따로 세지 않았다. 학습지도 품목은 DB `bank_product` 에 open 41 · draft 4 · closed 84 건이 있다(N 조사). 갈래 요구와 중복 사용 가능 여부는 근거가 없어 모두 미정이다.
- 권수와 권당 지문 수가 모두 정해진 수요원은 0개다. 권수가 정해진 것은 시리즈 3개(19권, 1,140문항)이고, 권당 지문 수가 정해진 것은 학습지도(16)뿐이다.
- 어림식: 필요 지문 = Σ(권수 × 권당 지문) ÷ 0.5(DEFAULT_PASS_RATE). 계획 값이 모두 있는 항이 없어(시리즈의 판 수 · 권당 지문 · 유형별 몫이 코드와 DB 에 없음) 지금은 **0편이다(계산 불가)**. 학습지도 쪽은 칸 수 × 2권 × 16 ÷ 0.5 = 칸당 64편이며, 칸 수는 definition.ts 의 `cellsForSlot` 이 준다. 시리즈는 권당 지문 수가 정해지기 전까지 어림에서 뺀다.
