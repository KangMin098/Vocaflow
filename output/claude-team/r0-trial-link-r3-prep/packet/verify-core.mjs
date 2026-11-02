// output/claude-team/r0-trial-link-r3-prep/packet/verify-core.mjs
//
// R3 — R2 verify.pilot.mjs 의 판정을 순수 함수로 옮기고, 중간 멈춤을 전체 흐름 PASS 와 따로 보고한다.
//   전체 흐름(브라우저 흐름 PASS)일 때: R2 와 같은 정확 경계(새 표 ins5 · upd8 · del0, funnel ≤ 7, 다른 표 0).
//   중간 멈춤일 때: 관측 가능한 불변식만 상한 · 0 으로 검사하고(partial_bound), 관측하지 못한 것은 NOT_RUN 으로 둔다.
//     결코 PASS_BOUNDED_LOOPBACK_PILOT 이 되지 않는다. 실패한 · 관측 못 한 불변식을 느슨하게 만들지 않는다.
//   시각 규칙: before.taken_at ≤ started_at, after.taken_at ≥ finished_at + 5 s — 둘 다 없으면 실패.

import { canonicalPhase } from './terminal-evidence.mjs'

const ZERO = { ins: 0, upd: 0, del: 0 }

export function verifyCore({ scope, before, after, run }) {
  const bounds = scope.db_bounds_new_tables_only
  const NEW = Object.keys(bounds).filter((k) => k !== 'total')
  const d2 = before.d2_link_events_allowed === true
  const eventMax = d2 ? 7 : 3
  const delta = (t) => {
    const a = before.stats?.[t] ?? ZERO
    const b = after.stats?.[t] ?? ZERO
    return { ins: b.ins - a.ins, upd: b.upd - a.upd, del: b.del - a.del }
  }
  const checks = []
  const ck = (name, pass, detail, kind = 'exact') => checks.push({ name, kind, pass: Boolean(pass), detail })
  const full = run.status === 'BROWSER_FLOW_PASS_AWAIT_DB_VERIFY'

  ck('before snapshot taken before the run started', typeof run.started_at === 'string' && Date.parse(before.taken_at) <= Date.parse(run.started_at), { before: before.taken_at, started_at: run.started_at ?? null }, 'timing')
  ck('after snapshot taken >= finished_at + 5 s', typeof run.finished_at === 'string' && Date.parse(after.taken_at) >= Date.parse(run.finished_at) + 5000, { after: after.taken_at, finished_at: run.finished_at ?? null }, 'timing')
  ck('terminal counters retained', run.counts !== null && typeof run.counts === 'object' && Number.isInteger(run.counts.events_total), null, 'evidence')

  const tot = { ins: 0, upd: 0, del: 0 }
  for (const t of NEW) {
    const d = delta(t)
    tot.ins += d.ins
    tot.upd += d.upd
    tot.del += d.del
    if (full) ck(`${t} ins=${bounds[t].ins} upd=${bounds[t].upd} del=0`, d.ins === bounds[t].ins && d.upd === bounds[t].upd && d.del === 0, d)
    else ck(`${t} ins<=${bounds[t].ins} upd<=${bounds[t].upd} del=0 (partial bound)`, d.ins >= 0 && d.ins <= bounds[t].ins && d.upd >= 0 && d.upd <= bounds[t].upd && d.del === 0, d, 'partial_bound')
  }
  if (full) ck('new tables total ins=5 upd=8 del=0', tot.ins === bounds.total.ins && tot.upd === bounds.total.upd && tot.del === 0, tot)
  else ck('new tables total ins<=5 upd<=8 del=0 (partial bound)', tot.ins <= bounds.total.ins && tot.upd <= bounds.total.upd && tot.del === 0, tot, 'partial_bound')

  if (full) {
    ck('fit_trial rows: +1 chain +1 record +1 claim, 0 owned after withdraw, +1 withdrawn claim',
      after.fit_trial_rows.chains - before.fit_trial_rows.chains === 1 &&
      after.fit_trial_rows.records - before.fit_trial_rows.records === 1 &&
      after.fit_trial_rows.records_owned - before.fit_trial_rows.records_owned === 0 &&
      after.fit_trial_rows.claims - before.fit_trial_rows.claims === 1 &&
      after.fit_trial_rows.claims_withdrawn - before.fit_trial_rows.claims_withdrawn === 1)
  } else {
    // R3 F02: owned-record bound is phase-specific. Before CLAIM: 0. From CLAIM until the withdraw is confirmed (CLAIM · B · WITHDRAW_A): <= 1
    //   (a stop after claim but before withdraw legitimately leaves A's one record owned). After the confirmed withdraw (RESULT_A · BUDGET) and unknown phases: 0.
    const stopPhase = canonicalPhase(run.stop?.phase) ?? 'UNKNOWN'
    const ownedMax = ['CLAIM', 'B', 'WITHDRAW_A'].includes(stopPhase) ? 1 : 0
    const ownedDelta = after.fit_trial_rows.records_owned - before.fit_trial_rows.records_owned
    ck(`fit_trial owned records delta in [0, ${ownedMax}] for stop phase ${stopPhase}; withdrawn claims <= 1 (partial bound)`,
      ownedDelta >= 0 && ownedDelta <= ownedMax &&
      after.fit_trial_rows.claims_withdrawn - before.fit_trial_rows.claims_withdrawn <= 1, { owned_delta: ownedDelta, owned_max: ownedMax }, 'partial_bound')
  }

  const fe = delta('funnel_events')
  const observedEvents = Number.isInteger(run.counts?.events_total) ? run.counts.events_total : null
  if (full) ck(`funnel_events ins <= ${eventMax}, upd=0, del=0`, fe.ins >= 0 && fe.ins <= eventMax && fe.upd === 0 && fe.del === 0, fe)
  else ck(`funnel_events ins <= collector-allowed events (${observedEvents ?? 'unknown'}) <= ${eventMax}, upd=0, del=0 (partial bound)`,
    observedEvents !== null && fe.ins >= 0 && fe.ins <= observedEvents && observedEvents <= eventMax && fe.upd === 0 && fe.del === 0, { ...fe, collector_events_total: observedEvents }, 'partial_bound')

  const others = Object.keys({ ...before.stats, ...after.stats }).filter((t) => !NEW.includes(t) && t !== 'funnel_events')
  const moved = others.map((t) => [t, delta(t)]).filter(([, d]) => d.ins || d.upd || d.del)
  ck('every other public table (learning records included) ins=upd=del=0', moved.length === 0, moved.map(([t, d]) => ({ table: t, ...d })), full ? 'exact' : 'partial_bound')

  if (!full) {
    const g = run.counts?.auth_password_grants
    const loginNotRun = notRunIncludes(run, 'LOGIN_A')
    ck('no Auth step invented after the stop (grants 0 when LOGIN_A not run)', !loginNotRun || (g && g.A === 0 && g.B === 0), g ?? null, 'partial_bound')
  }

  const failed = checks.filter((c) => !c.pass)
  const inconclusive = failed.length > 0 && failed.every((c) => c.name.startsWith('every other public table'))
  let verdict
  if (full) verdict = failed.length === 0 ? 'PASS_BOUNDED_LOOPBACK_PILOT' : inconclusive ? 'STOPPED_INCONCLUSIVE_SHARED_DB_ACTIVITY' : 'FAIL_BOUND_VIOLATION'
  else verdict = failed.length === 0 ? 'PARTIAL_STOP_BOUNDS_HELD_FLOW_NOT_COMPLETED' : inconclusive ? 'PARTIAL_STOP_INCONCLUSIVE_SHARED_DB_ACTIVITY' : 'PARTIAL_STOP_BOUND_VIOLATION'
  return {
    request_id: scope.request_id,
    verdict,
    full_flow: full,
    stopped_at: full ? null : (canonicalPhase(run.stop?.phase) ?? 'UNKNOWN'),
    not_run: full ? [] : (run.flow?.not_run ?? ['UNKNOWN']),
    http: run.http ?? [],
    d2_applied: d2,
    checks,
  }
}

function notRunIncludes(run, phase) {
  return Array.isArray(run.flow?.not_run) && run.flow.not_run.includes(phase)
}
