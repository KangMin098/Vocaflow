# 교재 원작 게이트 O1~O6

> 근거: [segment-design.inbox](../proposals/segment-design.inbox.md) 「판정 — SQL 적용 · 교재 원작 게이트 (검수 세션 · 2026-12-05 18:10)」 1~3.
> 실행기 `scripts/compose/original-gates.mjs`(순수 부분 `original-gates-core.mjs` · 테스트 `scripts/compose/__tests__/original-gates-core.test.mjs`).
> 트리거 SQL `supabase/migrations/20261205290000_original_gates_trigger.sql`(승인 대기).

## 왜 따로 두나

I12~I16 은 취재 소스·사실 원장이 있는 **재저작** 글의 검사다. 사실 원장이 없는 자작 교재 글에 그대로 걸면 「재료 없음 = 차단」으로 영원히 발행할 수 없고, 통과로 적으면 거짓이다. 그래서 교재 원작에는 O 묶음을 따로 정의한다. 재저작 글의 I 묶음 조건은 바꾸지 않는다.

## 대상(트리거와 실행기가 같은 조건)

`library_articles` 중 다음을 **모두** 만족하는 글:

- `source = 'original'` · `adapted_from_id IS NULL`
- `composed_spec->>'written_by' = 'claude_code_drain'`(교재 집필 드레인 · `low_rung_reading` 포함)
- `compose_batch_id` 있음, 그 묶음에 `article_compose_sources` 0건 **그리고** `article_fact_ledger` 0건

하나라도 어긋나면 재저작/적응 글이다 — I 묶음 경로(`drain-gates.mjs` · `drain-adapt`). 다른 생성 경로(`claude_code_seed_rewrite` 등)는 이 정의를 쓰지 않는다.

## 공통 규칙

- 결과는 `article_compose_gates(article_id, invariant, severity, verdict, detail, content_hash)` 한 행. invariant 는 아래 표의 문자열 그대로, severity 는 모두 `critical`.
- verdict: `PASS` · `WARN`(차단 안 함 · 사람이 볼 것) · `FAIL`(차단) · `NA`(해당 없음 — **O2 에서만**, 사유 필수).
- **재료·검수가 없으면 FAIL**, detail 은 `미실행 — <이유>` 로 시작한다. 통과로 적지 않는다.
- `content_hash` 는 `library_articles.content_hash` 이고 `sha256(content)` 와 같아야 한다(다르면 실행기가 그 글을 멈춘다). 본문이 바뀌면 모든 행이 낡아(stale) 트리거가 막는다.
- 발행 조건(트리거): O1~O6 여섯 행이 현재 해시로 다 있고, stale 0, critical FAIL 0.

## 정의

| 검사 | 입력 | PASS | FAIL | NA | 증거 행 |
|---|---|---|---|---|---|
| **O1 저작·라이선스** | `source` · `license` · `composed_spec.written_by` · `compose_batch_id` · `adapted_from_id` | `source='original'` · `license='CC0-1.0 (Vocaflow Original)'` · `written_by='claude_code_drain'` · 배치 있음 · 적응 아님 | 하나라도 빠짐(빠진 항목을 detail 에) | — | `O1 저작·라이선스` (detail: 라이선스 · 생성 경로 · 배치 id) |
| **O2 사실 주장** | 독립 에이전트 검수 파일(아래) | 글의 검증 가능한 사실 주장을 모두 확인했고 근거(`evidence`)를 남김 | 틀린·확인 불가 주장이 있음 / 검수 파일 없음·다른 해시(미실행) | 검증 가능한 사실 주장이 없는 이야기글 — 사유(`reason`) 기록 | `O2 사실 주장` (detail: 검수자/모델 · 사유 · 근거 수) |
| **O3 유사도** | 본문 + 대조군(발행 글 전부 + ready/published 원작 전부, 자기 제외) | I17 정의(`checkShelfDuplication`)로 겹치는 어절 구간 없음 | 겹침 ≥ `COMPOSE_THRESHOLDS.verbatimHardRunWords` / 대조군 0(미실행) | — | `O3 유사도` (detail: 대조군 수 · 가장 긴 겹침과 상대 글). 짧은 겹침은 `WARN` |
| **O4 연령 적합성** | `library_articles.age_band`(본문 판정 · [AGE_BAND_CRITERIA](./AGE_BAND_CRITERIA.md)) · `composed_spec.track` | 트랙 허용값 안: `low_rung_reading` → kids·all, `csat_korean` → all·teen | 허용값 밖 / `age_band` 없음(미실행) / 트랙 정의 없음(미실행) | — | `O4 연령 적합성` (detail: age_band · 허용값) |
| **O5 읽히는 칸 일치** | `readable_from_v`(DB 자) · `retargeted_v_level` · `composed_spec.target_v_level` | 서가 칸 = 잰 칸: `retargeted_v_level` 이 있으면 `= readable_from_v`, 없으면 `readable_from_v − target_v_level ≤ 1` | `retargeted_v_level ≠ readable_from_v` / 다시 정하지 않고 목표 칸으로 냄(차이 ≥ 2) / 자·목표 없음(미실행) | — | `O5 읽히는 칸 일치` (detail: 서가 칸·잰 칸·목표와의 차이) |
| **O6 문법·자연스러움** | 독립 에이전트 검수 파일 | 문법 오류·부자연스러운 표현 없음(사소한 것은 reason 에) | 고쳐야 할 오류 있음 / 검수 파일 없음·다른 해시(미실행) | 없음(모든 글에 적용) | `O6 문법·자연스러움` (detail: 검수자/모델 · 사유) |

O5 는 목표보다 **쉬운** 쪽(음수 차이)은 막지 않는다. 2칸 이상 높게 나온 글은 목표를 덮지 않고 `library_articles.retargeted_v_level = readable_from_v` 를 더해 잰 칸 서가로 낸다(PASS · 목표와의 차이는 detail) — 판정 2026-12-05 18:55. 서가·공급 지도·추천은 언제나 `readable_from_v` 로만 내며, 교재 은행 단원 배치(목표 칸)는 이 게이트가 바꾸지 않는다. 막는 낱말 1~3개 글은 낱말 교체로 목표 칸에 맞출 수 있다.

## O2·O6 독립 검수 — 청크와 검수 파일

독립성: 그 글을 쓴 세션·에이전트가 아닌 에이전트가 본문을 직접 읽고 판정한다. 검수 파일의 `reviewer`·`model` 은 실제 AI 검수자를 적고 사람 검수로 적지 않는다.

**청크**(실행기가 만든다 · DB 쓰기 없음): `node … original-gates.mjs --from-plan … --low-rung --chunks 6` → `scripts/compose/original-gates/chunks/chunk-NN.json`

```json
{ "chunk": "01", "gates": ["O2","O6"], "definition": "docs/curriculum/ORIGINAL_GATES.md",
  "output": "scripts/compose/original-gates/reviews/chunk-01.review.json",
  "items": [{ "article_id": "uuid", "content_hash": "64hex", "title": "…", "track": "csat_korean",
              "target_v_level": 4, "age_band": "all", "body": "…" }] }
```

**검수 파일**(검수 에이전트가 쓴다): `scripts/compose/original-gates/reviews/*.json`

```json
{ "reviewer": "o-review-chunk-01", "model": "<실제 모델>", "reviewed_at": "2026-12-05T20:00:00+09:00", "chunk": "01",
  "reviews": [
    { "article_id": "uuid", "content_hash": "64hex", "gate": "O2", "verdict": "NA",
      "reason": "이야기글 — 검증할 사실 주장 없음" },
    { "article_id": "uuid", "content_hash": "64hex", "gate": "O2", "verdict": "PASS",
      "reason": "사실 주장 3개 확인", "evidence": [{ "claim": "…", "source": "URL 또는 서지", "ok": true }] },
    { "article_id": "uuid", "content_hash": "64hex", "gate": "O6", "verdict": "FAIL",
      "reason": "2문단 'He go' 시제 오류 — 고쳐 쓰기" }
  ] }
```

규칙: 글마다 O2·O6 각 한 항목. `content_hash` 는 청크의 값을 그대로 옮긴다(다르면 낡은 검수로 미실행). `reason` 필수, O6 의 `NA` 와 형식이 틀린 항목은 버려지고 실행기 출력에 형식 오류로 보인다. 같은 글·게이트에 검수가 여럿이면 하나라도 FAIL 이면 FAIL.

## 실행 순서

1. 검수 청크 생성(위) → 청크마다 독립 검수 에이전트 → `reviews/` 에 파일.
2. dry-run: `pnpm dlx tsx scripts/compose/original-gates.mjs --from-plan scripts/segment/publish-candidates/publish-plan.json --low-rung --out <요약.json>` — 검사별 PASS/WARN/NA/FAIL/미실행 수.
3. 트리거 SQL 승인·적용 뒤에만 `--commit`(NA 는 verdict CHECK 확장 뒤에만 저장된다). 재실행 안전 — (article_id, invariant) 로 덮어쓴다.
4. O 묶음 통과분만 발행.
