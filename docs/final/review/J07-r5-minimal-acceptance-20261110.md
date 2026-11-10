# J07 최소 수용 패킷 — R5 중심 의미 1팩 (2026-11-10)

> **상태: 승인 요청 준비.** 이 문서는 승인이 아니다. DB 쓰기·발행·RPC 호출은 사용자가 대상별로 승인하기 전에는 실행하지 않는다.
> 사람 Gold(B)·권리(C) 결정은 사람이 직접 기록한다(`content_human_decision_record` 는 `p_attest = 'human-reviewed'` 가 아니면 거부). 에이전트가 대신 기록하지 않는다.

## 0. 대상 1팩

| 항목 | 값 |
|---|---|
| 파일 | `apps/web/src/lib/knowledge/authored/r5-central-meaning.v1.json` (로컬 main `2ce0b0cc3` 의 바이트 · 인덱스 LF) |
| 파일 SHA-256 | `682dfbd97fa8c2317315f3458d11d24033364afee980d78331c03da5563e2846` (manifest `FINAL_CONTENT_DECISION_MANIFEST_20261022.json` 의 값과 동일) |
| 내부 revision | `r5-central-meaning.v3` · TASK `r.central_meaning` · task_key `authored-central-meaning` · Workspace `ws.central-meaning` |
| 문항 전문·제안 Gold·오답 설계·사람 결정 기록란 | [`r5-authored-gold-packet.md`](./r5-authored-gold-packet.md) §6 (문항 8개 전문 · body/gold JS canonical SHA-256 포함) |
| DB 현재(2026-11-10 읽기 전용 SELECT) | authored_item 0 · content_human_decision 0 · content_release_approval 0 — 등록·결정·발행 모두 없음 |

### 승인 대상 문항 8 (파일 안 11개 중 `delayed-1`·`delayed-2`·`guided-2` 는 제외 — 간격·도구 기준 미확정)

| # | ID | role | 단계 | 사람 Gold | 권리 작업(scope) | 출시 범위 |
|---|---|---|---|---|---|---|
| 1 | `r5-cm-teach-1` | model_explanation | 바로잡기 — 원리 설명 | 해당 없음(교수) | store · display · transmit | public |
| 2 | `r5-cm-guided-1` | guided_practice | 바로잡기 — 안내 연습 | 해당 없음(교수) | store · display · transmit | public |
| 3 | `r5-cm-ind-1` | independent_check | 초기 확인 | **필요** | store · display · transmit · **assess** | public · assessment |
| 4 | `r5-cm-ind-2` | independent_check | 초기 확인 | **필요** | 같음 | public · assessment |
| 5 | `r5-cm-transfer-1` | transfer | 적용(전이) | **필요** | 같음 | public · assessment |
| 6 | `r5-cm-transfer-2` | transfer | 적용(전이) | **필요** | 같음 | public · assessment |
| 7 | `r5-cm-ind-3` | independent_check | 새 확인(다른 지문) | **필요** | 같음 | public · assessment |
| 8 | `r5-cm-ind-4` | independent_check | 새 확인(다른 지문) | **필요** | 같음 | public · assessment |

문항별 body/gold 해시는 gold packet §1 표와 §6 각 절에 전체 64자가 있다(예: `r5-cm-ind-1` body `66a0e4c6…eb8f3` · gold `ee52e461…9946`).

## 1. 사람 Gold(B) — 판정 대상과 기준

- 대상: 평가 문항 6개(ind-1 · ind-2 · transfer-1 · transfer-2 · ind-3 · ind-4). 교수 문항 2개는 Gold 결정 없음(권리만).
- 각 문항에서 사람이 확정할 값(gold packet §6 「제안 Gold」 를 보고 선택·거절·보류):
  1. **정답 선택지**(5지선다 요지·제목·주제) — 다른 선택지가 방어 가능하지 않은지.
  2. **주장 문장(claim)·재진술(claimRestated)** — 본문에서 요지를 직접 말하는 문장 번호.
  3. **뒷받침(support)·이견(supportDisputed)·반대 견해(opposed)** — 문장 번호 집합.
  4. **관계 확인(relationProbe)** — 지정 문장의 역할(example · contrast · cause 등).
  5. **오답 설계(distractors)** — 유형(opposed_view · distorted · off_text · partial …)과 피드백 문구가 본문과 맞는지.
- 판정 기준: ① 정답이 유일하게 방어 가능 ② claim/support 가 본문 문장 번호와 일치(1-based 표시 · raw index 괄호) ③ 오답 피드백이 본문의 실제 문장을 가리킴 ④ 사실 서술(실험·수치)이 지어낸 것이 아닌지(v3 에서 미추적 통계·발명된 실험은 이미 제거됨 — provenance revisionNote).
- 참고(사람 승인 아님): AI 맹검 검토 A·B·C·D 와 오답 근거 감사 기록은 `docs/final/review/r5-authored-blind-*.json` · `r5-authored-distractor-audit-v2.json`. 사람 Gold 를 대체하지 않는다.
- 결정 기록 형식: manifest `decision_form` 의 `gold: { decision, reviewer, notes }` + 문항 ID 목록. 거절·보류 문항은 이번 팩에서 빼고 나머지로 진행할 수 있다(최소 1팩 요건은 「평가 문항이 있는 1 TASK」).

## 2. 권리(C) — 원본·출처·권리 범위 증거

- 원자료 provenance(파일 안 그대로): author `Claude Opus 5.5 (Claude Code agent, Vocaflow FINAL session)` · method 「Vocaflow 자체 창작 — 기출 지문을 옮기거나 고쳐 쓰지 않았다. 형식만 따랐다」 · `derivedFrom: []` · createdAt `2026-10-18` · rights `pending`.
- 사람이 확인할 것: ① 지문 8편이 기존 출판물·기출과 실질적으로 같지 않은지(표본 대조) ② AI 생성물을 서비스 저작물로 쓰는 회사 방침과 맞는지.
- 확인되면 basis `self_authored_original`(DB CHECK 가 허용하는 값: self_authored_original · licensed · written_permission · legal_opinion), scope 는 교수 문항 `{store,display,transmit}` · 평가 문항 `{store,display,transmit,assess}`(gold 결정은 `assess` 가 scope 에 있어야 유효 — DB CHECK).
- 기출 원문(2020#24 등)은 이번 팩 대상이 아니다.

## 3. 승인 뒤 실행 순서와 정확한 인자(승인된 단계만 · 각 단계 전 대화 재확인)

실행 세션: **관리자/큐레이터 로그인**(모든 RPC 가 `is_admin_or_curator()` 요구 · service_role 로 대체하지 않음). 개발 계정 구성 `VFC_STORY_DEV_REVIEWER`(expected_role admin) 또는 `VFC_STORY_DEV_PRODUCER`(curator).

| 단계 | RPC | 인자(문항마다) | 승인 종류 |
|---|---|---|---|
| ① 등록 | `authored_item_register` | `registrationArgs(set, item)` = `p_ref: authoredRef(id)` · `p_task: 'r.central_meaning'` · `p_task_key: 'authored-central-meaning'` · `p_role_class: 평가면 'assessment' 아니면 'instruction'` · `p_intended_role: role` · `p_group: passageGroup` · `p_body` · `p_gold` · `p_annotation_ref: annotationRefOf(set,item)` · `p_provenance: {...set.provenance, set, item}` | DB 쓰기(authored_item 8행) |
| ② 사람 결정 — 권리 | `content_human_decision_record` | `p_kind 'rights'` · `p_artifact_kind 'authored_item'` · `p_ref authoredRef(id)` · `p_revision 'r5-central-meaning.v3'` · `p_subject_hash = body canonical sha` · `p_basis 'self_authored_original'` · `p_scope` 위 표 · `p_evidence_ref 'docs/final/review/J07-r5-minimal-acceptance-20261110.md#2'` · `p_attest 'human-reviewed'` · `p_note` 결정자 메모 | **사람이 직접 호출** · 8행 |
| ③ 사람 결정 — Gold | 같은 RPC | `p_kind 'gold'` · `p_subject_hash = authored_item_gold_hash(ref)`(DB 가 대조 · 불일치 거부) · `p_basis 'human_gold_review'` · `p_scope {assess}` · `p_attest 'human-reviewed'` | **사람이 직접 호출** · 평가 6행 |
| ④ 자격 | `content_qualification_record` | `p_rules_version 'FQ1.1'` · `p_kind 'authored_item'` · `p_ref` · `p_revision 'r5-central-meaning.v3'` · `p_task 'r.central_meaning'` · `p_role` · `p_axes`(aiQualificationAxes 와 같은 모양) · `p_source_revision 'r5-central-meaning.v3'` · `p_source_hash body sha` · `p_analysis_revision null` · `p_gold_revision 'r5-central-meaning.v3'` · `p_gold_hash gold sha` · `p_annotation_ref/hash` · `p_defects {}` · `p_evidence_ids {'human_rights:<②uuid>','human_gold:<③uuid>','js_gold:<gold sha>'}` · `p_method 'human_review'` | DB 쓰기 8행 |
| ⑤ 발행 | `content_release_approve` | `(p_qualification, 'public')` 8회 · `(p_qualification, 'assessment')` 평가 6회 — DB 가 `content_human_decision_ok('gold', …, {assess})` 를 대조하므로 ③ 없이는 assessment 거부 | DB 쓰기 14행 |
| ⑥ V0 수용 | 학습자(검증 계정) | 지도 → 「자료 받기」(`workspace_delivery_record`) → `/csat/learn/*` 풀이 → `workspace_delivery_attempt_record` → 영수증 → 지도 복귀 → 재진입 | 학습자 DB 쓰기(납품·시도) |

- 복구: ①~⑤ 는 행 추가만이며 삭제는 하지 않는다. 잘못된 결정은 `content_human_decision_revoke(p_decision, p_reason)` 로 **철회 행**을 남긴다(삭제 아님). 발행 철회는 별도 승인.
- 실패 시: 각 RPC 는 트랜잭션 단위이므로 부분 적용 없음. ⑤ 에서 `human decision missing` 류 예외가 나면 ②③ 기록을 다시 확인한다.
- AI 경로(`content_ai_decision_record` · `authored_ai_qualify`)는 설치돼 있으나 **이 팩에는 쓰지 않는다**(FINAL 결정: 사람 Gold·권리).

## 4. 요청하는 승인(대상별)

1. B — 평가 6문항 사람 Gold 결정(선택/거절/보류 + reviewer + notes).
2. C — 8문항 권리 결정(basis `self_authored_original` · scope).
3. ①④⑤ DB 쓰기 실행 승인(위 인자 그대로, 승인된 문항만).
4. ⑥ 학습자 검증 계정으로 V0 1회 실행 승인(납품·시도 행 생성).

E01(권리·Gold 출시 적격)·E02(배포)는 출시 게이트이며 이 V0 와 별개다.
