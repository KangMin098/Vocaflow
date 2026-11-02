// scripts/qa/r0-article-goal-receipt-preflight/lib/collector.mjs
// Synthetic event collector + journey verifier (pure). It judges a recorded/synthetic event list for the journey
//   selected goal/revision → ONE goal-bound submit → attempt_id == receipt.attemptId → read by that same id → repeated read, 0 writes.
// It never performs a call. A synthetic verdict is NOT live QA, UI, rights approval, independent performance or learning effect.
//
// Event shapes (all fields plain JSON; ids are opaque strings):
//   { kind: 'select_goal', goalId, revision }
//   { kind: 'call', rpc, args, outcome: { type: 'ok', result } | { type: 'sql_error', message } | { type: 'transport_unknown' } }
//   { kind: 'writes', attempts, goalUpdates, receipts }   // synthetic write counters snapshot (cumulative)
import { READY_KEYS, RPC, SCHEMA } from './pins.mjs'

/** SQL errors the frozen interface declares (known rejection) — anything else that is not ok is unknown. */
export const KNOWN_SQL_ERRORS = Object.freeze(['Forbidden', 'Bad request', 'Bad choice', 'Item not available', 'Article not available',
  'Text not available', 'Stale copy', 'Presentation changed', 'Receipt capture failed', 'Goal not available', 'Goal revision stale',
  'Goal not active', 'Grade receipt invalid'])
const MISSING_RPC = /function .* does not exist|could not find the function|PGRST202/i

export const VERDICTS = Object.freeze(['SYNTHETIC_JOURNEY_OK', 'REJECTED_KNOWN_SQL', 'UNKNOWN_OUTCOME', 'MISSING_RPC', 'FAIL'])

export function verifyJourney(events) {
  const problems = []
  const fail = (p) => { problems.push(p) }
  if (!Array.isArray(events) || events.length === 0) return { verdict: 'FAIL', problems: ['no_events'], notLiveQa: true }

  const selects = events.filter((e) => e?.kind === 'select_goal')
  const calls = events.filter((e) => e?.kind === 'call')
  const writes = events.filter((e) => e?.kind === 'writes')
  for (const c of calls) if (!Object.values(RPC).includes(c.rpc)) return { verdict: 'MISSING_RPC', problems: [`unknown_rpc:${c.rpc}`], notLiveQa: true }
  for (const c of calls) {
    if (c.outcome?.type === 'sql_error' && MISSING_RPC.test(String(c.outcome.message))) return { verdict: 'MISSING_RPC', problems: [`missing_rpc:${c.rpc}`], notLiveQa: true }
  }

  if (selects.length !== 1) fail('goal_selection_not_exactly_one')
  const sel = selects[0] ?? {}
  const submits = calls.filter((c) => c.rpc === RPC.submitGoal || c.rpc === RPC.submitUnbound)
  if (submits.some((c) => c.rpc === RPC.submitUnbound)) fail('unbound_submit_after_goal_selection')
  if (submits.length === 0) fail('no_submit')
  if (submits.length > 1) fail('retry_or_second_submit')
  const s = submits[0]

  if (s) {
    const a = s.args ?? {}
    if (a.p_goal_id !== sel.goalId || a.p_goal_revision !== sel.revision) fail('alternate_goal_or_revision')
    if (!Number.isInteger(a.p_choice) || a.p_choice < 1 || a.p_choice > 5) fail('choice_out_of_range')
    if (!a.p_presented || typeof a.p_presented !== 'object') fail('presented_missing')
    if (s.outcome?.type === 'transport_unknown') {
      // Unknown outcome: never guess a latest attempt; no follow-up submit or read of a guessed id is acceptable
      const later = calls.slice(calls.indexOf(s) + 1)
      return { verdict: 'UNKNOWN_OUTCOME', problems: later.length ? ['follow_up_after_unknown_outcome'] : [], notLiveQa: true }
    }
    if (s.outcome?.type === 'sql_error') {
      const known = KNOWN_SQL_ERRORS.some((k) => String(s.outcome.message).includes(k))
      return known ? { verdict: 'REJECTED_KNOWN_SQL', problems: [], notLiveQa: true } : { verdict: 'UNKNOWN_OUTCOME', problems: ['unrecognised_sql_error'], notLiveQa: true }
    }
    if (s.outcome?.type !== 'ok') return { verdict: 'FAIL', problems: [...problems, 'submit_outcome_malformed'], notLiveQa: true }
  }

  const res = s?.outcome?.result ?? {}
  const attemptId = res.attempt_id
  if (typeof attemptId !== 'string' || !attemptId) fail('attempt_id_missing')
  if (res.receipt?.attemptId !== attemptId) fail('receipt_attempt_mismatch')
  if (res.goal?.goalId !== sel.goalId || res.goal?.revision !== sel.revision) fail('returned_goal_mismatch')

  const reads = calls.filter((c) => c.rpc === RPC.read)
  if (reads.length < 2) fail('repeated_read_missing')
  for (const r of reads) {
    if (r.args?.p_attempt_id !== attemptId) { fail('read_foreign_or_guessed_id'); continue }
    if (r.outcome?.type !== 'ok') { fail('read_not_ok'); continue }
    const v = r.outcome.result ?? {}
    if (v.state !== 'ready') { fail(`read_state:${v.state}`); continue }
    if (Object.keys(v).sort().join(',') !== [...READY_KEYS].sort().join(',')) fail('ready_keys_not_exact')
    if (v.schema !== SCHEMA) fail('schema_mismatch')
    if (v.attemptId !== attemptId) fail('read_identity_mismatch')
    if (v.correct !== res.correct) fail('read_correct_mismatch')
    if (v.submittedChoiceIndex !== (s?.args?.p_choice ?? 0) - 1) fail('choice_index_conversion')
    const ret = v.returned ?? {}
    if (v.correct === true && 'answerIndex' in ret) fail('invented_answer_index_on_correct')
    if (v.correct === false && res.answer_key && 'answer' in res.answer_key && ret.answerIndex !== res.answer_key.answer - 1) fail('answer_index_conversion')
    if (v.correct === true && res.answer_key && 'answer' in res.answer_key) fail('grade_returned_answer_on_correct')
  }

  // ── order (F01): the one goal selection precedes the submit; every read of the returned id comes after the submit.
  //    A supplied id is never inferred as received earlier — position in the recorded list is the only evidence.
  const at = (e) => events.indexOf(e)
  if (s && selects.length === 1 && at(sel) > at(s)) fail('selection_not_before_submit')
  if (s && reads.some((r) => at(r) < at(s))) fail('read_before_submit')

  // ── writes (F02): every counter snapshot must be finite nonnegative integers; NaN/strings/missing never prove 0.
  //    Submit: exactly +1/+1/+1 between the snapshot right before it and the snapshot right after it (before any read).
  //    Each read: its own snapshot after the previous operation and before it, and one after it before the next
  //    operation — with a known 0 change in all three counters. A final total alone is not evidence.
  const KEYS = ['attempts', 'goalUpdates', 'receipts']
  const validSnap = (w) => KEYS.every((k) => Number.isSafeInteger(w?.[k]) && w[k] >= 0)
  if (writes.some((w) => !validSnap(w))) fail('write_counter_invalid')
  const good = writes.filter(validSnap)
  const lastIn = (lo, hi) => good.filter((w) => at(w) > lo && at(w) < hi).at(-1)
  const firstIn = (lo, hi) => good.filter((w) => at(w) > lo && at(w) < hi).at(0)
  const delta = (x, y) => KEYS.map((k) => y[k] - x[k])
  if (s) {
    const ops = [s, ...reads.filter((r) => at(r) > at(s))].sort((x, y) => at(x) - at(y))
    const bounds = (i) => [i === 0 ? -1 : at(ops[i - 1]), i + 1 < ops.length ? at(ops[i + 1]) : events.length]
    ops.forEach((op, i) => {
      const [lo, hi] = bounds(i)
      const pre = lastIn(lo, at(op))
      const post = firstIn(at(op), hi)
      if (i === 0) {
        if (!pre || !post) fail('write_counters_not_around_submit')
        else if (delta(pre, post).some((d) => d !== 1)) fail('submit_write_delta_not_1_1_1')
      } else if (!pre || !post) fail('read_write_snapshot_missing')
      else if (delta(pre, post).some((d) => d !== 0)) fail('read_wrote_rows')
    })
  }

  return problems.length ? { verdict: 'FAIL', problems, notLiveQa: true } : { verdict: 'SYNTHETIC_JOURNEY_OK', problems: [], notLiveQa: true }
}
