# 원천 자리표 규칙 (source-slots-1.0 · 2026-11-22 · 작업 S 0단계)

정본 코드: `apps/web/src/lib/factory/source-slots/definition.ts` · 시험 `__tests__/definition.test.ts`. 이 문서와 코드가 다르면 코드가 맞고 이 문서를 고친다.

## 자리
- **학년 수준** = 원장 띠 `source_ledger_span_band.exam_band`: `hak1` 고1 학평(지도 기준 g1) · `hak2` 고2 학평(g2) · `top` 고3 · 수능(kice3) · `below` 중학/기초(따로 · 지도 기준 없음).
- **유형** = 공장 `FACTORY_TYPE`(`lib/csat/map/v5/bank.ts`) 이름 16개: topic main_point claim title summary blank implication content_match vocab_choice grammar_choice irrelevant order_choice insert long_reference purpose mood. 새 이름을 만들지 않는다.

## 필요량
`칸 수 × 2권 × 16문항 ÷ K1 통과율`(올림).
- 칸 수 = 그 기준에서 그 유형(평가원 id)이 실제 기출로 나온 학습지도 칸 수(`cell-type-mix.data.json`).
- 통과율 = K1 admitted ÷ 적재(`K1_PASS` · STATUS_A · `_f/N_SOURCE_SLOTS.md` 표 1). 기록이 없으면 50% + 「어림」.

## 보유량
원장 띠 안(`band_fit` in · edge · 최신 자) 구간 가운데 아직 교재에 안 쓴 것.
- 유형 적합 표시(`fits_types`, 2단계)가 있으면 그 유형만. 지금은 없으므로 `as_type` 으로 세고 「유형 미확인」 표시.
- 어휘 · 어법(`vocab_choice` · `grammar_choice`)은 아무 설명문으로 서므로 띠 안 전체로 센다.

## 판정(닫힌 값 · 위에서부터 첫 일치)
1. `out` 대상 밖 — `below` 띠, 또는 기출 칸이 0~1.
2. `enough` 충분 — 보유 ≥ 필요.
3. `neighbor` 이웃 품목 — 이웃 유형(제목 · 요약 ← 주제 · 요지, 주장 ← 요지) 보유를 더하면 필요 이상.
4. `write` 써서 채움 — 설계 글 유형(순서 · 넣기 · 지칭 · 목적 · 심경 · 함축 · 무관한 문장) 또는 통과율 < 20%.
5. `read` 읽어서 채움 — 그 밖.

## 원천 정책 값
`keep` 유지 · `below_pool` 중학/기초 재료로 따로 · `reduce` 줄임 · `hold` 보류(학술 논문 — 자리가 모자랄 때만).

## DB(1단계 · 읽기 전용 RPC)
`admin_source_slot_counts` · `admin_source_slot_spans` · `admin_source_yield` · `admin_source_ledger_gaps` — 마이그레이션 `20261122160000_source_slot_rpcs.sql`.
