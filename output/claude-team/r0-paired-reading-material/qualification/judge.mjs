// output/claude-team/r0-paired-reading-material/qualification/judge.mjs
// rubric.json 의 단일 MC 단위를 D2 rev1.2 §5 배타 순서로 판정하는 순수 함수. 저장·DB·네트워크 없음.

// 판정 어휘는 D2 문서 언어이지 DB enum 이 아니다.
export const VERDICT = { UNCONFIRMED: 'UNCONFIRMED', HOLD: 'HOLD', SUCCESS: 'TASK_SUCCESS', FAILURE: 'TASK_FAILURE' };

// 한 시도(attempt) 판정. unit = rubric.units[i], a = 시도 근거(합성 fixture 형식).
export function judgeAttempt(unit, a) {
  // 1. 시도/제출 또는 같은 단위에 결속된 유효 결과가 없으면 미확인(C04/C05). 방문은 시도가 아니다.
  if (!a || (!a.attempt_record && !a.bound_result)) return { verdict: VERDICT.UNCONFIRMED, reasons: ['NO_RELIABLE_ATTEMPT_OR_RESULT'] };
  // 2. 시도가 확인되면 적격성·필수 근거를 먼저 본다. 하나라도 빠지면 보류(C06–C09, C11).
  const r = [];
  if (a.draft_id !== unit.draft_id) r.push('UNIT_IDENTITY_MISMATCH');
  if (!a.person_bound) r.push('PERSON_BINDING_MISSING');
  if (a.excerpt_sha256 !== unit.excerpt_sha256_utf8) r.push('SOURCE_REVISION_MISMATCH');
  if (a.rubric_revision !== unit.rubric_revision) r.push('RUBRIC_REVISION_MISMATCH');
  if (a.rights !== 'VERIFIED_FOR_USE') r.push('RIGHTS_NOT_VERIFIED');
  if (a.prior_exposure === 'UNKNOWN' || a.prior_exposure == null) r.push('EXPOSURE_UNKNOWN');
  else if (a.prior_exposure !== 'NONE_VERIFIED') r.push(`PRIOR_EXPOSURE_${a.prior_exposure}`);
  if (a.help_during !== 'NONE') r.push(`HELP_OR_ANSWER_EXPOSURE_${a.help_during ?? 'UNKNOWN'}`);
  if (a.procedure !== 'AS_SPECIFIED') r.push('PROCEDURE_NOT_AS_SPECIFIED');
  if (a.response_lost) r.push('REQUIRED_RESPONSE_LOST');
  else if (!Number.isInteger(a.response) || a.response < 1 || a.response > 5) r.push('REQUIRED_RESPONSE_INVALID_OR_BLANK');
  if (r.length) return { verdict: VERDICT.HOLD, reasons: r };
  // 3–5. 단일 구성요소 = 전체 기준이므로 부분 달성은 이 단위에서 생기지 않는다.
  return a.response === unit.key
    ? { verdict: VERDICT.SUCCESS, reasons: ['KEYED_CHOICE'] }
    : { verdict: VERDICT.FAILURE, reasons: [`VALID_NON_KEY_CHOICE_${a.response}`] };
}

// 같은 사람·단위의 이벤트 묶음. attempt_id 별로 하나씩 판정해 보존하고(C12/C13), 같은 시도 안 재열람은 새 시도가 아니다.
export function judgeSeries(unit, events) {
  const by = new Map();
  for (const e of events) {
    if (!e.attempt_id) continue; // 시도에 결속되지 않은 방문은 시도 근거가 아니다
    const cur = by.get(e.attempt_id) ?? { attempt_id: e.attempt_id, views: 0, evidence: null };
    if (e.kind === 'view') cur.views += 1;
    if (e.kind === 'submit') cur.evidence = cur.evidence ? { ...cur.evidence, conflict: true } : e.evidence;
    by.set(e.attempt_id, cur);
  }
  const attempts = [...by.values()].map((x) => {
    const res = x.evidence?.conflict
      ? { verdict: VERDICT.HOLD, reasons: ['CONFLICTING_SUBMISSIONS_SAME_ATTEMPT'] }
      : judgeAttempt(unit, x.evidence ?? { attempt_record: true, draft_id: unit.draft_id, response_lost: true });
    return { attempt_id: x.attempt_id, views: x.views, ...res };
  });
  if (!attempts.length) return { attempts: [], series: VERDICT.UNCONFIRMED, aggregation: 'AGGREGATION_UNDETERMINED' };
  return { attempts, series: null, aggregation: 'AGGREGATION_UNDETERMINED' };
}
