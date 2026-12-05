# LCP Story 판본 커버리지 파일럿 — 2026-12-05

지시함 `docs/proposals/segment-design.inbox.md` ③-4.

## 추가한 합격 기준

`coverage-gate.ts` — 「대상 칸 학습자가 낱말의 95% 이상을 안다」.

- `judgeTargetCoverage(cov, targetV)` 순수 판정: 대상 칸의 누적 커버리지 ≥ 95% 면 통과. V0 = 0%, V11 = V10 값, 커버리지 없음 = 불통과(통과로 처리하지 않는다).
- `checkEditionTargetCoverage(edition, targetV, provider)` — 판본 본문 → 표면형 빈도(문장 중간 대문자 낱말 제외) → **주입한 provider** → 판정. 패키지 안에서 DB 를 부르지 않는다. 웹·스크립트는 DB `article_coverage_from_words(p_words, p_freqs)` 를 provider 로 넘긴다.
- 정의는 `apps/web/src/lib/library/readable-level.ts`(95%)와 같다. 독서의 재미 검수(`requiredChecks`)는 바꾸지 않았다 — 기존 검수 계약(REVIEW_CHECKS·review_sha)을 건드리지 않으려고 별도 관문으로 두었다.
- 테스트 `coverage-gate.test.ts` 5건 통과.

## 작품: `doyle-red-headed-league`(발행, 철회 안 됨)

기존 발행 판본 두 개를 측정했다(DB 읽기 전용: `story.release_units.body` → 같은 고유명사 규칙 → `article_coverage_from_words` → `readable_from_cov`).

| 판본 | 토큰(고유명사 뺀 뒤 / 원) | 낱말 종류 | V1 | V2 | V3 | V4 | V5 | V6 | V7 | 95% 칸 | 98% 칸 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| easy-b1 (8 단원) | 2,994 / 3,328 | 848 | 80.5 | 89.6 | 91.8 | 94.1 | 97.0 | 98.3 | 99.4 | **V5** | V6 |
| story-b2 (16 단원) | 7,722 / 8,374 | 1,666 | 76.5 | 86.1 | 88.0 | 90.7 | 93.9 | 96.5 | 98.0 | **V6** | V7 |

새 관문을 V2·V4 대상에 걸면:

- V2 대상: easy-b1 89.6% · story-b2 86.1% → 둘 다 **불통과**.
- V4 대상: easy-b1 94.1% · story-b2 90.7% → 둘 다 **불통과**(easy-b1 은 0.9%p 모자람).
- 현재 판본이 통과하는 가장 낮은 칸: easy-b1 V5, story-b2 V6.

## V2·V4 판본을 만들지 않은 이유

- 로컬 CLI(`export·validate·plan·measure`)는 DB·네트워크 없이 돈다. 그러나 **판본 본문 자체는 CLI 가 만들지 않는다** — 원천 스냅숏·편집 정책을 내보낸 뒤 제작자(에이전트)가 판본을 새로 쓰고, 독립 검수(`requiredChecks`, 재미 기준 포함)와 권리·발행 RPC(`story_admin_submit_edition`·`story_admin_publish`)를 거친다.
- 이번 작업 범위는 DB 쓰기 금지·관문 추가와 측정이었다. 새 판본 제작(16 단원 재작성 × 2)과 독립 검수는 제작 작업이라 여기서 하지 않았다. 대신 위 측정이 기준선이다: V4 판본은 easy-b1 에서 V5 낱말 약 1%p, V2 판본은 V3+ 낱말 약 10%p 를 바꿔야 한다.
- 다음 단계: 같은 작품을 `story export` 로 새 작업 이름(`…-v2`, `…-v4`)에 내보내고, 제작 뒤 `checkEditionTargetCoverage(edition, 2|4, dbProvider)` 로 통과 확인 → 기존 검수.

## 한계

- 토큰화는 SQL 정규식(영문자+아포스트로피)이고 고유명사는 「소문자로 한 번도 안 나온 낱말」로 뺐다. 패키지 함수는 WLP 토크나이저 기준이라 수치가 소수점 단위로 다를 수 있다.
- 커버리지는 사전 v_level 기반 어휘 지표다. 실제 학습자 이해도는 측정하지 않았다.
