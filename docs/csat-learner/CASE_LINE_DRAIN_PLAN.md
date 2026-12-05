# 「이번 문항」 한 줄 드레인 계획 (계획서 · 생성·DB 쓰기·커밋 없음)

> 대상: 분석 완료 802문항 중 묶음 밖 ~775문항. 묶음 안 ~27문항은 `apps/web/src/lib/csat/bundles/*-01.json` 의
> `itemNotes[<id>].cue` 가 이미 있다 — 이것을 **정답 표본(골드)** 으로 쓴다.
> 이 줄은 유형의 가져갈 한 줄(`apps/web/src/lib/csat/takeaway.ts` 26유형 `core`+`method`)이 이 문항에서 어떻게 일어나는지를 말한다.
> 절차는 AGENTS.md 「LLM 판단이 필요한 일」의 3단(export → 에이전트가 `chunk-NN.out.json` → import)을 따른다.

## 1. 문항별 입력 (export 가 청크에 담을 것)

`apps/web/scripts/csat-lecture/drain-export.mts` 의 조회를 그대로 재사용한다(`csat_items` in_scope · `csat_item_analyses` status=published 최신 version).

| 출처 | 필드 | 쓰임 |
|---|---|---|
| csat_items | `id`, `type_id`, `stem`, `passage`(문장 번호 매김), `choices`, `answer` | 사실 근거 · 인용 후보 |
| csat_item_analyses | `id`, `version`, `answer_locus`{sentence_index[], quote, reasoning} | 근거 문장 번호(검사 기준) |
| 〃 | `design_intent`, `measured_ability`, `solve_procedure`, `choice_analysis`(정답·대표 오답의 trap/how_to_reject) | 장면의 재료 |
| takeaway.ts | 그 유형의 `core`, `method`, `but` | 줄의 틀(사례형) |
| bundles `itemNotes` | 같은 유형 골드 `cue` 2~3개 | few-shot 표본 |
| 결속 | `analysis_id`, `version`, `passage` SHA-256 앞 12자 | import 시 대조(분석이 바뀌면 거부) |

`answer_unknown=true` 문항은 export 에서 제외하고 건수를 출력한다.

## 2. 작성 지침 (초안)

- **한 문장.** 「(이 문항의 단서)이므로/라서, (core 가 말한 답을 정하는 것)이 (method 의 행동 결과)」 꼴 — 유형 한 줄의 **사례형**이다.
  예(골드): 「빈칸 문장이 cannot be 로 끝나므로, 지문이 거부하는 생각(법은 자유를 가둔다)이 빈칸에 들어간다」.
- **이 문항의 사실만.** 지문·선지·분석에 있는 것만 쓴다. 다른 문항·일반론·「이런 유형은」 금지.
- **영어 인용은 6낱말 이하, 지문 글자 그대로**(대소문자·구두점 제외). 인용은 0~2개.
- **판단 전 노출되는 자리**(화면이 풀기 전에 보여 주는 유형: 빈칸·순서·삽입·요지 등)에서는 정답 선지 번호·정답 선지 문구를
  쓰지 않는다 — 근거 문장과 그 결론(우리말 의역)까지만. 풀이 뒤에만 보이는 자리면 허용(유형별 노출 시점은 export 에 `reveal` 로 표시).
- 틀 낱말(「기준」「누적」「관계」「흐름」「단서」「포인트」 등)만으로 된 마디 금지 — 구체 명사·동사.
- 길이 25~80자(한글 기준, 인용 포함). 존댓말·감탄·「~해 보자」 금지. 숫자 표기는 기존 `speakable` 규칙을 따른다.
- 반드시 `answer_locus.sentence_index` 의 문장 중 하나 이상을 가리킨다(인용 또는 내용으로) — 출력에 `evidence:[n]` 을 함께 낸다.

출력 형식: `{ "lines": { "<item_id>": { "cue": "...", "evidence": [5], "quotes": ["cannot be"] } } }`

## 3. 자동 검사 (import 가 건마다 판정 · 실패는 건너뛰고 사유·건수 출력)

1. 한 문장: 종결 1회, 줄바꿈 없음, 길이 25~80자.
2. `evidence` ⊆ `answer_locus.sentence_index` 이고 비어 있지 않음.
3. `quotes` 각각 ≤ 6낱말 · 지문(또는 그 유형에서 허용된 선지)에 정규화 후 부분 문자열로 존재 · 본문 안 영문 연속 구간은 모두 `quotes` 에 있음.
4. 틀 낱말 목록만으로 된 마디 없음(쉼표로 나눈 각 마디에 틀 목록 밖 명사 ≥ 1).
5. 누설: `reveal=before` 이면 정답 번호(①~⑤·「n번」)·정답 선지 6자 이상 공통 구간 없음.
6. 표절 방지: `core`·`method` 문자열을 그대로 포함하지 않음(사례형이어야 한다), 같은 유형 안 다른 cue 와 완전 일치 없음.
7. 결속: `analysis_id`·`version`·passage 해시가 현재 DB 와 같음(아니면 `stale` 로 거부).
8. 기존 값 보호: 이미 값이 있으면 `--overwrite` 없이는 건너뜀(묶음 골드 27건 포함).

## 4. 저장 위치 · 마이그레이션 여부

- 코드로 확인한 열(`supabase/migrations/20260902055354_csat_analysis_pipeline.sql` · `drain-export.mts` 조회):
  `csat_item_analyses.answer_locus jsonb` = `{sentence_index, quote, reasoning}`. 근거 번호와 같은 자리이므로 여기에
  **키 `case_line` 하나를 더한다** → `{..., case_line: {cue, evidence, quotes, model, drafted_at}}`. **마이그레이션 불필요.**
- 쓰기는 기존 값을 읽어 키 하나만 합친다(`answer_locus || jsonb_build_object('case_line', …)` 또는 JS 병합 후 update) — 통째로 덮지 않는다.
- 공개 게이트 트리거 `csat_guard_published_trg` 는 `status` 갱신에만 걸리므로 이 update 로 published 가 바뀌지 않음을 확인했다(코드). 적용 직전 `to_regclass`·열 존재를 SELECT 로 한 번 더 확인한다.
- 화면: 묶음 밖 문항은 `answer_locus.case_line.cue` 를 읽고, 묶음 `itemNotes.cue` 가 있으면 그것이 우선(묶음 강의 후렴과 맞춘 값).
- DB 실데이터 쓰기이므로 **L4**: import `--commit` 전 대상 건수·SQL 형태·복구 방법을 보여 주고 사용자 승인 후 실행.
- 대안(승인이 늦을 때): 같은 내용을 `apps/web/src/lib/csat/case-lines/<exam>.json` 파일로 두는 경로(강의 데이터 `lecture-data` 와 같은 방식). 기본안은 jsonb 키.

## 5. 청크 · 비용 · 시간 (에이전트 드레인)

- 작업 폴더 `scripts/csat/case-line-drain/` · 청크당 **25문항**(지문 전체를 읽어야 하므로 강의 드레인보다 작게) → 775 ÷ 25 ≈ **31청크**.
  청크는 **유형별로 묶는다**(같은 유형 골드·takeaway 를 한 번만 싣는다).
- 입력 토큰: 문항당 지문+분석 ≈ 2.5k → 청크당 ≈ 65k(+공통 지침 4k). 출력 문항당 ≈ 100토큰.
- 실행: 서브에이전트 6개 병렬 × 약 6회전. 청크당 5~10분 → **전체 약 1~1.5시간**(검사·재작성 회전 포함 2시간). 별도 API 비용 없음(구독 사용량만 소모 — 총 입력 ≈ 2.1M 토큰 수준).
- 재작성: 자동 검사 실패분만 모아 `chunk-retry-NN` 으로 다시 export(1~2회전 예상 실패율 10~15%).

## 6. 파일럿 20문항 (전량 전에)

- **선택**: 26유형 중 문항 수 상위 유형 + 누설 위험 유형(빈칸·순서·삽입·요지·어법·무관 문장)을 우선해 **14유형 × 1~2문항 = 20**.
  연도(최근/과거)·난도(`difficulty.predicted` 상·하) 섞기. 묶음 골드 문항 중 4건을 **블라인드로 섞어** 재작성(골드와 비교용).
- **채점 루브릭**(문항당 0~2점 × 5축, 10점): ① 사실 정확(지문·분석과 어긋남 없음) ② 사례형(takeaway 의 core/method 가 이 문항에서 보임)
  ③ 근거 지목(근거 문장이 정확) ④ 누설 없음(노출 시점 기준) ⑤ 읽힘(한 번에 뜻이 서고 틀 낱말 없음).
- 채점자: 작성 에이전트와 **다른 세션**의 AI 검수(정책상 독립 AI 리뷰, `ai_review` 로 기록) + 사람 표본 확인은 선택.
- **통과 기준**: 자동 검사 20/20 통과 · 평균 ≥ 8.5 · 0점 축 있는 문항 0건 · 누설(④) 0건 · 골드 4건 중 3건 이상이 골드와 같은 근거·같은 결론.
  미달 시 지침(§2)을 고쳐 파일럿 재실행(최대 2회 — 동일 원인 두 사이클 후 차단 보고).

## 7. 재실행 안전 · 복구

| 단계 | 재실행 | 근거 |
|---|---|---|
| export | 안전 | `case_line` 이 이미 있는 문항·이미 있는 `chunk-NN.out.json` 항목은 건너뜀 |
| 에이전트 작성 | 안전 | 청크 단위 덮어쓰기, DB 무관 |
| import (검사만) | 안전 | 파일·DB 안 고침 · 통과/건너뜀 수 출력 |
| import `--commit` | 안전(멱등) | 같은 값이면 update 생략(jsonb 는 키별 비교 — `JSON.stringify` 비교 금지) · 결속 불일치는 거부 |

- **복구**: `--commit` 전 대상 행의 `id, answer_locus` 를 `scripts/csat/case-line-drain/backup-<날짜>.json` 에 저장.
  되돌리기 = `update csat_item_analyses set answer_locus = answer_locus - 'case_line' where id = any(<이번 배치 id>)` (키만 제거 · 다른 키 보존).
- 분석 version 이 새로 올라가면 새 행에는 `case_line` 이 없다 → 다음 export 가 자동으로 다시 집는다(낡은 줄을 새 분석에 옮기지 않음).
- 실행마다 `run-log.jsonl` 에 청크·통과·건너뜀·실패 사유 건수를 남긴다.
