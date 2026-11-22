# 들어올 때 판정(W6) — 새 글이 적재될 때 띠 · 갈래가 같이 붙는 길 (2026-11-22 · 작업 S)

목표: 새 지문이 원장에 들어오는 순간 **띠(band)** 와 **갈래(mode · field · register)** 가 함께 붙어, 자리표(유형 × 띠 × 갈래)가 다음 셈에서 바로 그 글을 센다. 나중에 따로 모아 판정하는 일괄 드레인을 줄인다.

## 첫 조각 — 집필 글(P4 · P4R)

W 의 `finish-order.sh` 차례: 결과 → 적재 → 원장 1.1 → 띠 2.1 → **갈래 붙이기**(`scripts/source-genre/attach-genre.mjs --ids-file … --commit`).

| 갈래 칸 | 어디서 오나 |
|---|---|
| mode · field | 원장 1.1 의 genre · domain(`_ledger-map`) — 이미 있음 |
| register | 아래 차례로 처음 맞는 것 |

register 정하는 차례(`_attach-genre.mjs` `decideSpan`):
1. 유형 규칙 — 목적 → `notice` · 심경 · 장문 → `story`
2. 1.1 genre 대응 — narrative → `story` · letter_notice → `notice` · news_report → `news` · research_report → `academic`
3. P4R 씨앗 카드에 판정자가 붙인 register
4. 그 밖(설명 · 논증의 academic / essay 갈림) — 판정 청크 → 판정자 → `register-import --run <run> --commit`

넣는 곳은 `source_span_register`(구간 내용 해시에 묶임). 빈 칸만 넣고 재실행 안전하다.

## 판정 규칙

- 판정자는 **구간 본문 전체**를 읽는다. 앞부분만 읽고 매긴 판정은 감사 일치율이 55% 였다(2026-11-22 · 186행 재판정 대상).
- 기준 정본은 [GENRE_RULES](./GENRE_RULES.md). 청크 지시에 기준을 다시 쓰지 않는다.

## 다음 조각

- **④ 줄이기**: 집필 주문 규격(composed_spec)에 목표 register(academic / essay)를 적으면 ① 규칙으로 바로 들어간다. 판정 청크는 규격에 없는 글만 남는다.
- **골라 읽기 길(P2)**: `order-run --import` 가 띠를 붙인 뒤 같은 차례로 갈래를 붙인다 — 집필과 같은 `decideSpan` 을 쓴다.
- **띠 · 갈래 결과의 되먹임**: 주문 결과 표(`source_slot_order_result`)가 라운드마다 통과 · 탈락 까닭을 남기므로, 「수요」 탭 길별 통과율이 다음 주문의 길 선택에 쓰인다.
