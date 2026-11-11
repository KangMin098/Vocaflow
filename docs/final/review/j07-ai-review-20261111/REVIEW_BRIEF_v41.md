# J07 R5 1팩 — 독립 전문 검수 지시서 (2026-11-11)

당신은 Vocaflow 의 **독립 검수자**다. 제작자(Claude Opus 5.5, 2026-10-18)·Team Lead 의 판단을 보지 않았고, 이 폴더의 원자료만 읽는다.
결과는 **AI 검수**(ai_review)로 기록된다 — 사람 검수(human-reviewed)가 아니다. 통과시키는 것이 목표가 아니다. 결함을 찾는 것이 목표다.

## 입력(이 파일만)

- `input-v41/r5-central-meaning.v4.1.json` — 세트 `r5-central-meaning.v4.1`(v3 의 독립 검수 결함 24건 반영) · SHA-256 `8b4b50d0145dd5bfee2ff0082bcda8429f442119e39baf5532fa00afefb81bb1`
- 검수 대상 8문항: `r5-cm-teach-1`, `r5-cm-guided-1`(교수용 — 권리·사실성만), `r5-cm-ind-1`, `r5-cm-ind-2`, `r5-cm-transfer-1`, `r5-cm-transfer-2`, `r5-cm-ind-3`, `r5-cm-ind-4`(평가용 — 전 항목).
- `r5-cm-guided-2`, `r5-cm-delayed-1`, `r5-cm-delayed-2` 는 이번 팩이 아니다 — 판정하지 않는다.

## 자료 구조(정의표)

- `body.sentences[]` 영어 지문 문장(배열 0-based). 화면은 1-based 로 보이지만 **gold 의 번호는 0-based 배열 인덱스**다.
- `body.stem` 발문(한국어) · `body.choices[]` 선택지 5개(0-based).
- `gold.answer` 정답 선택지 인덱스(0-based).
- `gold.claim` 필자 주장 문장 인덱스 · `gold.claimRestated[]` 주장 재진술 문장 · `gold.support[]` 뒷받침 문장 · `gold.opposed[]` 반대 견해 문장.
- `gold.supportDisputed[]` **뒷받침 판정 유보 문장** — 제품 채점기(lib/knowledge/claim-support.ts) 정의: 「두 판정자가 갈린 문장 — 학습자가 뒷받침으로 골라도 · 안 골라도 채점하지 않는다」. 이견/통념을 뜻하지 않는다(2026-11-11 정정 — 앞선 지시서 문구가 틀렸다). B 항목에서 이 필드는 「뒷받침으로 읽힐 수도, 아닐 수도 있는 경계 문장인가」로 판정한다. 명백한 뒷받침이거나 명백히 무관하면 결함이다.
- `gold.relationProbe` = `{ sentence, relation }` — 그 문장이 주장과 맺는 관계. relation 값: `example`(예시) · `reason`(이유/원인) · `opposed`(반대 견해) · `restated`(재진술) · `contrast`(대조).
- `gold.gist` 요지 한 줄(한국어).
- `gold.distractors[]` = `{ choice, design, why }` — 오답 설계. design 값 정의:
  - `opposed_view` 필자가 반박·문제 삼는 견해를 그대로 옮김
  - `distorted` 글의 진술을 다른 결론·다른 목표로 비틂
  - `too_narrow` 근거 하나·세부 하나를 글 전체의 요지/제목/주제로 격상
  - `off_text` 글에 없는 내용
  - `reversed` 필자의 판단·본문 관계를 정반대로 뒤집음(제품 DISTRACTOR_DESIGNS 정본 · too_broad 는 정본에 없음)

## 판정 항목 (평가용 6문항 전부 · 교수용은 F·G 만)

A. **정답 유일성** — 정답이 유일하게 옳은가. 다른 선택지 중 정답으로도 읽힐 수 있는 것이 있으면 번호와 이유.
B. **주장·뒷받침 번호 정확성** — claim/support/supportDisputed/opposed 인덱스가 실제 문장과 맞는가(각 문장을 직접 읽고 판단). 틀린 인덱스는 무엇이 맞는지.
C. **관계 확인** — relationProbe 의 relation 이 그 문장의 실제 기능과 맞는가.
D. **오답 품질** — 각 distractor 의 design 분류와 why 가 정확한가 · 오답이 「너무 쉽게 배제」되거나 「정답과 구분 불가」한가 · 학습자 피드백 문장으로 쓸 만한가.
E. **사실 서술** — 지문 안의 실험·수치·인명·제도 서술이 사실과 다르거나 검증 불가한 단정이 있는가(지문은 창작이라 가상 사례는 허용. 단, 실제 연구·통계를 사실처럼 쓰면서 틀린 것은 결함).
F. **창작·권리 근거** — 지문이 알려진 기출(평가원·EBS)·출판물 지문의 번역·요약·개작으로 보이는가. 의심되면 어떤 출처와 어떤 점이 닮았는지(소재·구조·고유 표현). 소재가 흔한 것과 문장이 같은 것을 구분한다.
G. **언어 품질** — 영어 문장의 문법·자연스러움·난이도 일관성, 한국어 선택지의 모호성.

## 출력 — 정확히 이 JSON 모양으로 `codex-review.json`(또는 지정된 파일)에 쓴다. 모든 필드 이름을 그대로 쓴다.

```json
{
  "reviewer": "<모델/도구 이름>",
  "reviewedAt": "2026-11-11T..Z",
  "inputSha256": "8b4b50d0145dd5bfee2ff0082bcda8429f442119e39baf5532fa00afefb81bb1",
  "readEvidence": { "sentencesCounted": { "r5-cm-ind-1": 6, "...": 0 }, "note": "각 문항의 문장 수를 실제로 세어 적는다" },
  "items": [
    {
      "id": "r5-cm-ind-1",
      "verdict": "pass | fix | reject",
      "answerUnique": { "ok": true, "competingChoices": [], "reason": "..." },
      "indices": { "ok": true, "corrections": [ { "field": "support", "expected": [2,3,4], "found": [2,3], "reason": "..." } ] },
      "relationProbe": { "ok": true, "expectedRelation": "example", "reason": "..." },
      "distractors": [ { "choice": 0, "designOk": true, "whyOk": true, "quality": "good | weak | broken", "reason": "..." } ],
      "facts": { "ok": true, "issues": [] },
      "rights": { "originalityRisk": "none | low | medium | high", "suspectedSource": null, "reason": "..." },
      "language": { "issues": [] },
      "requiredChanges": [ "구체적 수정 제안(없으면 빈 배열)" ]
    }
  ],
  "summary": { "pass": 0, "fix": 0, "reject": 0, "blocking": [ "..." ] }
}
```

## 금지

- 지문 원문 30자 이상을 이유에 베껴 쓰지 않는다. 문장은 번호로 가리킨다.
- 같은 이유 문장을 여러 문항에 반복하지 않는다.
- 「대체로 적절」 같은 상투 판정 금지 — 근거 없는 pass 는 reject 보다 나쁘다.
- 파일을 수정하지 않는다(읽기 전용). 출력 파일 하나만 만든다.
