# M3 공통 지침 — 기준 v2 (모든 기준조가 따른다)

- 근거: `docs/csat-learner/CSAT_LEARNER_TASK_11_METHOD.md` §M3 · §5 · `method/M2_ROOTS.md` · `method/m2/roots.json` · `method/m2/myths.md` · `method/M1_DISTRIBUTION.md` · `apps/web/src/lib/csat/method/item-design.json` · `m1-vocab.json`.
- 분포는 573문항만 쓴다: 2차 holdout 후보 `2023` · `M2409` · `2018` 은 세지 않는다. 1차 holdout `2026` · `M2706` · `M2609` · `2019` · `M2106` 은 어떤 파일도 열지 않는다(지문 · 분석 · 강의 · 묶음 포함).
- 옛 기준(v1)은 `apps/web/src/lib/csat/takeaway.ts` · `teaching-contract.ts` 에서 읽어 나란히 적기만 한다. 고치지 않는다.
- 지문을 봐야 하면 `scripts/csat/bundle-drain/<회차>/input.json`(없으면 `<회차>/src/input.json`) — 위 허용 회차만.
- 화법 · 강의 · 화면 코드는 건드리지 않는다. 커밋 · DB 금지. 실존 강사 이름 · 구호 금지. 학습 효과 주장 금지. 조건 없는 단정(요령 · 찍기 규칙) 금지.

## 유형 한 개의 꼴 (`method/m3/criteria-<조>.json` 의 값)
```
"<type_id>": {
  "n": 문항 수(573 기준), "recent_n": 최근5 문항 수,
  "essence": { "text": "이 유형에서 출제자가 하는 일 — 한 문장", "basis": "M1 다수 방식과 비율(예: what 주장 문장 35/37)" },
  "method": ["동사로 끝나는 걸음 1", "걸음 2", "(걸음 3)"],        // M1 must_do 에서. 손이 움직여야 한다
  "conditions": [ { "when": "이 꼴이면", "n": 0, "pct": 0.0, "then": "그때는 …" } ],  // M1 소수 방식에서. 「이 유형의 n%는 …」
  "neighbor": { "types": ["옆 유형"], "split": "선지에서 갈리는 자리" },
  "lure_questions": ["오답 걸러 내는 물음(M1 오답 방식 상위에서)", "…"],
  "roots": ["R1", …], "branch": "A|B|C|D",
  "v1": { "core": "…", "method": "…", "but": "…" },
  "why_changed": "v1 과 다른 점 · 분포 근거 한 줄(같으면 「유지」와 근거)",
  "weak": "받침이 약한 곳(표본 적음 · 두 조 경계 다름 등) 또는 「없음」"
}
```
- 숫자는 모두 `item-design.json` 에서 다시 셀 수 있어야 한다. 쓴 계산은 `method/m3/criteria-<조>.mjs` 에 남긴다.
- 학생이 읽는 문장(essence.text · method · conditions.then · lure_questions)은 한국어 평서문, 한 문장 40자 안팎, 전문어 대신 손 동작.
