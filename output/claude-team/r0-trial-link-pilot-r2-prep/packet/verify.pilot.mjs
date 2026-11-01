// D:/workspace/Vocaflow-AI-Control/runtime/execution-coordinator/r0-trial-link-pilot-prep/verify.pilot.mjs
// R0-TRIAL-LINK-LOOPBACK-PILOT-20261101-2D3E3440-ISOLATED — DB delta verdict from before.json / after.json (db-snapshot.pilot.sql). PREPARED ONLY.
//   node verify.pilot.mjs   → reads before.json, after.json, result.pilot.json; writes verify.pilot.json. No network, no DB.
// Verdict: PASS only when the browser flow passed AND every bound is exact. Any delta on another table → STOPPED_INCONCLUSIVE (shared dev DB).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, f), 'utf8'))
const scope = read('scope.pilot.json')
const before = read('before.json')
const after = read('after.json')
const run = read('result.pilot.json')
const bounds = scope.db_bounds_new_tables_only
const NEW = Object.keys(bounds).filter((k) => k !== 'total')
const d2 = before.d2_link_events_allowed === true
const eventMax = d2 ? 7 : 3

const delta = (t) => {
  const a = before.stats?.[t] ?? { ins: 0, upd: 0, del: 0 }
  const b = after.stats?.[t] ?? { ins: 0, upd: 0, del: 0 }
  return { ins: b.ins - a.ins, upd: b.upd - a.upd, del: b.del - a.del }
}
const checks = []
const ck = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail })

ck('browser flow passed', run.status === 'BROWSER_FLOW_PASS_AWAIT_DB_VERIFY', run.status)
ck('before snapshot taken before the run started', typeof run.started_at === 'string' && Date.parse(before.taken_at) <= Date.parse(run.started_at), { before: before.taken_at, started_at: run.started_at })
ck('after snapshot taken >= finished_at + 5 s', typeof run.finished_at === 'string' && Date.parse(after.taken_at) >= Date.parse(run.finished_at) + 5000, { after: after.taken_at, finished_at: run.finished_at })
const tot = { ins: 0, upd: 0, del: 0 }
for (const t of NEW) {
  const d = delta(t)
  tot.ins += d.ins; tot.upd += d.upd; tot.del += d.del
  ck(`${t} ins=${bounds[t].ins} upd=${bounds[t].upd} del=0`, d.ins === bounds[t].ins && d.upd === bounds[t].upd && d.del === 0, d)
}
ck('new tables total ins=5 upd=8 del=0', tot.ins === bounds.total.ins && tot.upd === bounds.total.upd && tot.del === 0, tot)
ck('fit_trial rows: +1 chain +1 record +1 claim, 0 owned after withdraw, +1 withdrawn claim',
  after.fit_trial_rows.chains - before.fit_trial_rows.chains === 1 &&
  after.fit_trial_rows.records - before.fit_trial_rows.records === 1 &&
  after.fit_trial_rows.records_owned - before.fit_trial_rows.records_owned === 0 &&
  after.fit_trial_rows.claims - before.fit_trial_rows.claims === 1 &&
  after.fit_trial_rows.claims_withdrawn - before.fit_trial_rows.claims_withdrawn === 1)
const fe = delta('funnel_events')
ck(`funnel_events ins <= ${eventMax}, upd=0, del=0`, fe.ins >= 0 && fe.ins <= eventMax && fe.upd === 0 && fe.del === 0, fe)
const others = Object.keys({ ...before.stats, ...after.stats }).filter((t) => !NEW.includes(t) && t !== 'funnel_events')
const moved = others.map((t) => [t, delta(t)]).filter(([, d]) => d.ins || d.upd || d.del)
ck('every other public table (learning records included) ins=upd=del=0', moved.length === 0, moved.map(([t, d]) => ({ table: t, ...d })))

const failed = checks.filter((c) => !c.pass)
const inconclusive = failed.length > 0 && failed.every((c) => c.name.startsWith('every other public table'))
const verdict = failed.length === 0 ? 'PASS_BOUNDED_LOOPBACK_PILOT' : inconclusive ? 'STOPPED_INCONCLUSIVE_SHARED_DB_ACTIVITY' : 'FAIL_BOUND_VIOLATION'
fs.writeFileSync(path.join(HERE, 'verify.pilot.json'), JSON.stringify({ request_id: scope.request_id, verdict, d2_applied: d2, checks }, null, 2))
console.log(JSON.stringify({ verdict, failed: failed.map((c) => c.name) }))
process.exit(failed.length ? 1 : 0)
