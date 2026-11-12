# J07 teach-1 v4.3 교정 제안 — 2026-11-12 (PROPOSAL_ONLY · DB 쓰기 없음)

결속 팩 `apps/web/src/lib/knowledge/authored/r5-central-meaning.v1.json`(sha `b16b1451…`, set v4.2)은 **수정하지 않았다**.
제안본 `r5-central-meaning.v4.3.proposed.json` (sha256 `f1a767ea0c17daf64864b6dd344a6109d244e0386d994e3df523dd5600a636f7`) — 원본과 차이는 `v4.3.diff`(5줄: set · revisionNote · teach-1 teach[1]·[2]·[5].text). answer·claim·sentences·gold·다른 10문항 바이트 불변.

## 고친 것(r5-cm-teach-1 만)
- teach[1](codex D6 P1): Yet(3번)을 「이유 없는 예고」가 아니라 앞 태도(쉬운 과제만 실수 없이 반복)를 반박하는 실질 판단으로 설명, 무엇이 쓸모 있는지는 4번이 답한다고 연결, 신호어 뒤 문장 내용을 읽으라는 전략 추가.
- teach[2](D5 P2 ×2): 「이유가 되는 대상」 제거 → 5·6번이 이유·예시로 뒷받침. 'some of the most useful' → 「가장 쓸모 있는 정보 가운데 하나」로 정확화.
- teach[5](claude D4 P2): 「본문 표현 그대로 쓰지 않고」 단정 → 「…경우가 많으니, 같은 말이 아니라 같은 뜻을 찾자」.

## 검수(ai_review · 사람 검수 아님) — 사이클 1에서 종료
| 검수자 | 모델 | 판정 | 결함 |
|---|---|---|---|
| codex exec(별도 세션) | GPT-6 | pass(D1~D6) | 없음 |
| claude -p(별도 세션) | claude-opus-5-5 | pass(D1~D6) | P2 2건(teach[2] 강화·전환 명시 제안, teach[6] 오답② 출처 1~2번 표기) — 공급 비차단, 미반영 |
검증기 `validate.mjs`(원 검증기 규칙, 1문항·제안본 sha 로 경로 조정) 둘 다 ok — `*.validate.json`.
스키마: `validateAuthoredSet` 를 tsx 로 원본·제안본에 실행 → 둘 다 errors 0 (`schema-check.jsonl`).

## 발행에 필요한 것(정확한 승인 목록)
1. **사람 권리·내용 결정(새로)**: v4.3 teach-1 한 문항 — 사용자(사람)가 바뀐 teach 문구를 보고 rights/내용 결정. AI 로 대체 불가.
2. **register 1행**: teach-1 v4.3 판본 등록(DB 쓰기 — SQL·sha 제시 후 사용자 승인).
3. **qualify 1행**: D 근거 = 이 폴더의 두 ai_review(codex+claude pass). 주의: AI 경로 `authored_ai_qualify` 는 model_explanation 의 D pass 를 금지하므로 사람 경로(c-bundle `content_qualification_record`) 사용, 그리고 c-bundle 이 method 를 'human_review' 로 고정하는 문제(DB-PATH.md)를 먼저 보정해 method 에 AI D 근거를 정직하게 표기해야 한다(코드 수정 + 사용자 승인).
4. **release public 1행**(사용자 승인).

## 팩 바이트 결속 문제와 권장안
팩 파일을 v4.3 으로 교체하면 파일 sha 가 바뀌어 `j07-c-bundle.ts` `J07_FILE_SHA256`(b16b1451…) 결속이 깨진다 → 같은 팩의 다른 7문항(이미 v4.2 로 결정·기록된 것 포함) 기록·화면 경로가 모두 「결정 뒤 바뀐 바이트」로 막히고, set 판본이 v4.3 이 되어 annotationRef 가 전 문항에서 바뀐다(재등록·재검수·재결정 범위가 11문항으로 확대).

- **A(권장) 별도 단일 문항 세트**: 새 파일(예: `r5-central-meaning-teach1.v4.3.json`, teach-1 만)을 추가하고 기존 팩은 그대로 둔다. 영향 = teach-1 한 문항만. 단, `validateAuthoredSet` 는 일반 세트에 역할 5종을 요구하므로 `SUPPLEMENTAL_SETS` 에 `roles:['model_explanation']`·sha 로 등록하는 코드 변경이 필요(현재 등록 보충 세트는 평가 역할만 — 교수 역할 보충을 허용하는 리뷰 필요). v4.2 teach-1 은 미발행 상태로 남고 v4.3 가 대체.
- **B 팩 교체 + 재결속**: v1.json 을 제안본으로 교체, `J07_FILE_SHA256`·`J07_SET_REVISION` 갱신, 이미 기록된 v4.2 결정·자격은 새 판본으로 다시 결정·등록·자격·발행(최대 8문항 분량의 DB 행과 사람 결정 재실행). 기록 이력은 보존되지만 승인·쓰기 부담이 크다.

## 구현(2026-11-12 · 방안 A) — 코드 완료, DB 쓰기 없음
- 새 세트 `apps/web/src/lib/knowledge/authored/r5-central-meaning.teach1-v4.3.json`(set `r5-central-meaning-teach1.v4.3` · sha256 `9c3824470ec676792e0ffc48ebf3314cbaca002a45b3e07f7b0943c934f82b66`) — 제안본 teach-1 본문·Gold 그대로, id `r5-cm-teach-1-v43` · 지문 묶음 `r5cm-t1-v43`. 결속 팩 v1.json 바이트 불변.
- **정체성 결정**: DB `authored_item` 은 `ref` 가 PK 이고 `authored_item_register` 는 같은 ref 에 다른 body 를 주면 `23505 'register a new ref'` 로 거부한다(revision 행을 새로 만들거나 대체하지 않음 — 20261021175340 마이그레이션 L150-157). 그래서 v4.3 는 **새 ref `authored:r5-cm-teach-1-v43`**. 같은 문장 본문이라 passage_key 가 같고 역할군(instruction)이 같아 등록은 허용되며, 노출 묶음(`authored_group_refs`)도 v4.2 teach-1 과 한 묶음으로 계산된다.
- 학습자 화면 중복 방지: `SUPPLEMENTAL_SETS['r5-central-meaning-teach1.v4.3'].replaces` → `SUPERSEDED_AUTHORED_REFS`(`authored:r5-cm-teach-1` → `-v43`). 공급 재고(`server.ts authoredStock`)와 `authoredItemsFor` 가 대체된 ref 를 뺀다 — v4.2 teach-1 이 나중에 승인돼도 학습자에게 나가지 않는다(authored-flow PGlite 시험이 둘 다 승인된 상태로 v4.3 하나만 공급됨을 확인).
- **사람 결정은 관리자 화면에서** `/admin/csat/j07-human-decision?set=teach1-v4.3` — 사람 본인 관리자 계정으로 로그인 → 바뀐 teach 문구 요약 · AI 검수 2건 판정 확인 → 「내가 직접 검토·결정했다」 체크 → 「사람 결정 1건 기록」(rights 1건 · 터미널 불필요). **register 가 먼저**다(미등록이면 화면이 막고 API 는 409). 개발 검수·AI 계정은 403. 아래 CLI `--stage human --commit` 은 대체 경로로 남는다(같은 인자).

## 실행 명령(저장소 루트 · 각 단계 dry-run 먼저 → 사용자 승인 → --commit)
```bash
export TSX_TSCONFIG_PATH=apps/web/tsconfig.json
R='node --tls-max-v1.2 --import tsx scripts/csat/j07/c-bundle.mjs --set teach1-v4.3'
FIT='r5-cm-teach-1-v43=ai_review:docs/final/review/j07-teach1-v43-20261112#codex-review.c1+claude-review.c1'
$R --stage register                      # dry-run: authored_item_register 1행
$R --stage register --commit             # 개발 검수 계정(VFC_STORY_DEV_REVIEWER) · authored_item +1
$R --stage human                         # dry-run: rights 1행(gold 없음 — 교수 역할)
# 사람 결정: 관리자 화면 /admin/csat/j07-human-decision?set=teach1-v4.3 (사람 본인 로그인 · 확인 체크 · 1건 기록)
# (대체) J07_HUMAN_EMAIL=… J07_HUMAN_PASSWORD=… $R --stage human --commit   # content_human_decision +1
$R --stage qualify --teaching-fit "$FIT"           # dry-run: D=pass(ai_review 근거) · method 'human_decisions+ai_teaching_fit_review(codex+claude)'
$R --stage qualify --teaching-fit "$FIT" --commit  # fq_role_ok 미러 사전 거부 0 이어야 실행 · content_qualification +1
$R --stage release                       # dry-run: content_release_approve public 1행
$R --stage release --commit              # content_release_approval +1
```
dry-run 계획값(현재 바이트): revision `e11a78a00468f66bb8d5734df7a25cdf353ccad860f62e27f81dca06ba1b9cd8` · gold_hash `90973a8903d3177784554460ec569218c7adab83ba8635e0269a58a2492db5b5`. 단계 상한은 모두 1행(초과 시 러너가 중단).

## 필요한 승인(정확히)
1. 사람 권리·내용 결정 1건 — 사용자 본인이 v4.3 teach 문구를 보고 rights(`self_authored_original`, scope store·display·transmit) 결정. AI 대체 불가.
2. DB 쓰기 register 1 · qualify 1 · release(public) 1 — 각 단계 dry-run 출력을 보고 사용자 승인(삭제 · 철회 없음).

## 실행 결과 (2026-11-12)

- register 1(authored:r5-cm-teach-1-v43) → 사용자 본인 관리자 화면 권리 결정 1(04:05 UTC) → qualify 1(D=pass · method `human_decisions+ai_teaching_fit_review(codex+claude)`) → release public 1. 발행 총 14. 삭제 0.
- 학습자 화면 단일 노출은 코드 테스트(authoredItemsFor · authoredStock 대체 제외)로 확인 — 실화면 V0 는 이번에 실행하지 않음(추가 학습자 쓰기 범위 없음).
