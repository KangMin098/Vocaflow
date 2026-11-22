# 원천 자리표 규칙 (source-slots-1.0 · 2026-11-22 · 작업 S 0단계)

정본 코드: `apps/web/src/lib/factory/source-slots/definition.ts` · 시험 `__tests__/definition.test.ts`. 이 문서와 코드가 다르면 코드가 맞고 이 문서를 고친다.

## 자리
- **학년 수준** = 원장 띠 `source_ledger_span_band.exam_band`: `hak1` 고1 학평(지도 기준 g1) · `hak2` 고2 학평(g2) · `top` 고3 · 수능(kice3) · `below` 중학/기초(따로 · 지도 기준 없음).
- **유형** = 공장 `FACTORY_TYPE`(`lib/csat/map/v5/bank.ts`) 이름 16개: topic main_point claim title summary blank implication content_match vocab_choice grammar_choice irrelevant order_choice insert long_reference purpose mood. 새 이름을 만들지 않는다.

## 필요량
`칸 수 × 2권 × 16문항 ÷ K1 통과율`(올림).
- 칸 수 = 그 기준에서 그 유형(평가원 id)이 실제 기출로 나온 학습지도 칸 수(`cell-type-mix.data.json`).
- 통과율 = K1 admitted ÷ 적재(`K1_PASS` · STATUS_A · `_f/N_SOURCE_SLOTS.md` 표 1). 글 종류 둘로 나눈다(④ · 2026-11-22):
  - **일반 글**(general · 원장 구간을 잘라 씀) — `read` 판정과 「통과율 < 20% → `write`」 판정에 쓴다.
  - **설계 글**(designed · 작업 E 가 유형에 맞춰 쓴 글) — 설계 글 유형(`write` 칸)의 필요량에 쓴다. 나눌 근거가 없는 유형은 전체 값을 일반 글에 두고 설계 글은 비운다(그때 필요량도 일반 글).
  - 지금 나뉜 유형: 순서(일반 la-20261121-k3ord 0/18 · 설계 k3ord3 · g2ord2 · k3ord2 3/33) · 지칭(일반 la-20261120-ref 1/5 · 설계 k3ref2 · k3ref3 17/19).
  - 칸에 **표본 n**(쓴 통과율의 적재 수)을 적는다. 기록이 없거나 표본 20 미만이면 「어림」. 통과 0% 는 필요량을 셀 수 없어 50% + 「어림」.

## 보유량
원장 띠 안(`band_fit` in · edge · 최신 자) 구간 가운데 아직 교재에 안 쓴 것.
- 유형 적합 표시(`fits_types`, 2단계)가 있으면 그 유형만. 지금은 없으므로 `as_type` 으로 세고 「유형 미확인」 표시.
- 어휘 · 어법(`vocab_choice` · `grammar_choice`)은 아무 설명문으로 서므로 띠 안 전체로 센다.
- **써서 채움 진행**(따로 보임 · 보유 아님) = 그 자리의 끝난(done) write 주문 통과 글 합(`result.passed` → `result.done` → `progress.done`). 쓴 글은 원장 · 띠에 들어가지 않아(원장 길 밖) 보유 · 모자람에 더하지 않는다.

## 판정(닫힌 값 · 위에서부터 첫 일치)
1. `out` 대상 밖 — `below` 띠, 또는 기출 칸이 0~1.
2. `write` 고정 — 원장 구간으로 서지 않는다고 판정된 유형(지금 함축 · FIT_RULES 시범 결과). 보유와 무관.
3. `enough` 충분 — 보유 ≥ 필요.
4. `neighbor` 함께 씀 — 이웃 유형(제목 · 요약 ← 주제 · 요지, 주장 ← 요지) 보유를 더하면 필요 이상.
5. `write` 써서 채움 — 설계 글 유형(순서 · 넣기 · 지칭 · 목적 · 심경 · 함축 · 무관한 문장) 또는 일반 글 통과율 < 20%.
6. `read` 읽어서 채움 — 그 밖.

## 갈래 차원(?view=genre · 17:45)
- 필요(갈래) = 자리 필요량 × 그 유형 기출(csat_item_genre · in_scope)의 갈래 묶음 비율(올림). 묶음 = 도표 · 실용 · 전기 · 서사·이야기 · 기사 · 에세이 · 학술(`genre-shortfall.ts` · `_shortfall.mjs` 와 같은 규칙).
- 보유(갈래) = 원장 보유의 지금 genre 를 보정 혼동표(`BUNDLE_CONFUSION` · 표본 299 · `work/ledger-300-bundle-confusion.json`) 비율로 나눈 값. 칸 숫자 = Σ min(보유, 필요).
- 판정: 위 판정이 `enough` 라도 갈래 하나라도 보유 < 필요면 충분이 아니다 — 설계 글 유형은 `write`, 그 밖은 `read`. 칸에 「갈래 모자람: 학술 n · 에세이 n」. 기출 대응 유형이 없으면 판정 그대로.

## 원천 정책 값
`keep` 유지 · `below_pool` 중학/기초 재료로 따로 · `reduce` 줄임 · `hold` 보류(학술 논문 — 자리가 모자랄 때만).

## DB(1단계 · 읽기 전용 RPC)
`admin_source_slot_counts` · `admin_source_slot_spans` · `admin_source_yield` · `admin_source_ledger_gaps` — 마이그레이션 `20261122160000_source_slot_rpcs.sql`.

## 화면 머리
모자람 = `read` · `write` · `neighbor` 칸의 max(0, 필요 − 보유) 합 — 「읽어서 n · 써서 n · 함께 씀 n」.
