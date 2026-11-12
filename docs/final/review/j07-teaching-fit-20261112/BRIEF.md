# J07 교수 적합성(축 D) AI 검수 지시서 — 2026-11-12

대상: `items.json` 의 두 문항(팩 `r5-central-meaning.v1.json` · set `r5-central-meaning.v4.2` · 파일 sha256 은 items.json `pack_sha256`). 이 파일의 바이트만 판정한다. 팩·다른 파일을 고치지 않는다.
- `r5-cm-teach-1` 역할 model_explanation(모델 설명 — 단계별 풀이 시범)
- `r5-cm-guided-1` 역할 guided_practice(안내 연습 — 학습자가 풀며 hints 로 단서)

문장 번호: `body.sentences`·`gold.*` 의 숫자는 0-based. 학습자에게 보이는 문구(teach.text·hints)의 「N번」은 1-based 화면 번호(팩 proseNumbering 규약)다.

## 축 D 정의(FQ1.1)
D = 교수 적합성: 설명·힌트·피드백을 교수 역할로 공급해도 되는가. 정답·내용 정확성(B·C)과 Gold(E)는 이미 별도 검수됐다 — 여기서는 **교수 역할 수행 적합성**만 본다. 근거: FQ1.1 fq_role_ok(교수 역할은 D pass 필수) · AI-VALIDATION-ROLES(목표-활동-응답-평가 정렬, 의미 왜곡, 정오답 근거) · 학습 화면 상호작용 원칙(텍스트 덤프 금지, 근거 추적·판단 유발).

## 기준(각 pass/fail)
- D1 목표 정렬: 교수 내용이 TASK r.central_meaning(글의 중심 판단=요지 찾기) 기능을 직접 가르친다.
- D2 근거 정확성: teach[].sentences / hints 가 가리키는 문장과 설명이 gold(claim·claimRestated·support·opposed·distractors)와 일치하고, 화면 번호(1-based)가 실제 문장과 맞다.
- D3 역할 적합: model_explanation 은 추론 과정(신호→주장→근거→재진술→정답/오답 설계)을 보이며 결론만 말하지 않는다. guided_practice 의 hints 는 단계적으로 사고를 유도하되 첫 단서가 정답 선택지를 그대로 누설하지 않는다.
- D4 전이 가능성: 이 지문 밖에서도 쓸 수 있는 일반 전략(담화 신호·주장/근거 구분 등)을 제시하며, 과잉 일반화("항상 ~")로 오개념을 만들지 않는다.
- D5 언어·인지 부하: 한국 고등학생 수준의 명확한 한국어, 단계당 한 개념, 불필요한 덤프 없음.
- D6 오개념·왜곡 없음: 지문 의미·논리 관계(예: Yet 문장, 예시/이유 구분)를 잘못 설명하지 않는다.

severity: P0 = 잘못 가르침/정답 누설로 사용 불가 · P1 = 고쳐야 공급 가능 · P2 = 개선 제안(공급 막지 않음).
문항 verdict = "pass" ⇔ D1~D6 모두 pass 이고 P0·P1 결함 0. 아니면 "fail".

## 출력(UTF-8 JSON 한 파일, 다른 텍스트 없음)
```json
{"schema":"vocaflow.j07-teaching-fit-review/1","agent":"codex|claude","model":"<실제 모델>","session_note":"<독립 세션 설명>",
 "pack_sha256":"<items.json 값 그대로>","human_review_claimed":false,
 "items":[{"id":"r5-cm-teach-1","role":"model_explanation","verdict":"pass|fail",
   "criteria":{"D1":"pass|fail","D2":"pass|fail","D3":"pass|fail","D4":"pass|fail","D5":"pass|fail","D6":"pass|fail"},
   "defects":[{"criterion":"D1..D6","severity":"P0|P1|P2","location":"teach[i]|hints[i]|...","issue":"<한국어>","proposed_fix":"<대체 문구 전문>"}],
   "note":"<직접 읽은 범위>"}, {"id":"r5-cm-guided-1", ...}]}
```
