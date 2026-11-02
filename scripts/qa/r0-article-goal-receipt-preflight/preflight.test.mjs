// scripts/qa/r0-article-goal-receipt-preflight/preflight.test.mjs — T-0506 offline tests. No network/Auth/DB.
//   node --test scripts/qa/r0-article-goal-receipt-preflight/preflight.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { verifyJourney } from './lib/collector.mjs'
import { APP_PIN, GUARDS_PIN, INTERFACE_PIN, PROPOSAL_PIN, loadGuards, readAppActual } from './lib/pins.mjs'
import { checkSources } from './lib/preflight.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OK = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures/synthetic-goal-receipt-ok.json'), 'utf8'))
const clone = () => structuredClone(OK)
const iface = fs.readFileSync(INTERFACE_PIN.path)
const prop = fs.readFileSync(PROPOSAL_PIN.path)
const submit = (ev) => ev.find((e) => e.rpc === 'submit_article_practice_with_goal_receipted')
const reads = (ev) => ev.filter((e) => e.rpc === 'get_article_practice_receipt')
const gitShow = (repo, commit, p) => execFileSync('git', ['-C', repo, 'show', `${commit}:${p}`], { maxBuffer: 32 << 20, stdio: ['ignore', 'pipe', 'ignore'] })
const unfrozen = { frozen: false, commit: null, files: {} }
const frozenApp = { frozen: true, commit: 'abc', files: { 'a.ts': 'h1' } }

describe('source preflight (file-only)', () => {
  it('pinned interface + proposal, app unfrozen → BLOCKED_SOURCE (app part only)', () => {
    const r = checkSources({ interfaceBytes: iface, proposalBytes: prop, app: unfrozen })
    assert.equal(r.status, 'BLOCKED_SOURCE')
    assert.deepEqual(r.parts, { interface: 'PINNED', proposal: 'PINNED', app: 'BLOCKED_SOURCE' })
    assert.deepEqual(r.problems, ['app_not_frozen'])
  })
  it('T-0503 frozen pin 5082d627: git-show bytes match every pinned file and contain the 3 RPC names + schema → SOURCES_PINNED', () => {
    assert.equal(APP_PIN.frozen, true)
    assert.equal(APP_PIN.commit, '5082d627bfc75557ee31398d5c9cd61d5d34ff43')
    const actual = readAppActual(APP_PIN, gitShow)
    assert.equal(Object.values(actual.files).every((h) => typeof h === 'string'), true)
    const r = checkSources({ interfaceBytes: iface, proposalBytes: prop, app: APP_PIN, appActual: actual })
    assert.deepEqual(r, { status: 'SOURCES_PINNED', problems: [], parts: { interface: 'PINNED', proposal: 'PINNED', app: 'PINNED' } })
    // a missing commit/file or app text that lacks an RPC name → BLOCKED_SOURCE
    const gone = readAppActual({ ...APP_PIN, commit: '0'.repeat(40) }, gitShow)
    assert.equal(checkSources({ interfaceBytes: iface, proposalBytes: prop, app: APP_PIN, appActual: gone }).status, 'BLOCKED_SOURCE')
    const noRpc = { ...actual, text: actual.text.split('get_article_practice_receipt').join('x') }
    assert.ok(checkSources({ interfaceBytes: iface, proposalBytes: prop, app: APP_PIN, appActual: noRpc }).problems.includes('app_lacks:get_article_practice_receipt'))
  })
  it('a frozen app pin with matching hashes is the only way to SOURCES_PINNED', () => {
    assert.equal(checkSources({ interfaceBytes: iface, proposalBytes: prop, app: frozenApp, appActual: { commit: 'abc', files: { 'a.ts': 'h1' } } }).status, 'SOURCES_PINNED')
    assert.equal(checkSources({ interfaceBytes: iface, proposalBytes: prop, app: frozenApp, appActual: { commit: 'abd', files: { 'a.ts': 'h1' } } }).status, 'BLOCKED_SOURCE')
    assert.equal(checkSources({ interfaceBytes: iface, proposalBytes: prop, app: frozenApp, appActual: { commit: 'abc', files: { 'a.ts': 'hX' } } }).status, 'BLOCKED_SOURCE')
    assert.equal(checkSources({ interfaceBytes: iface, proposalBytes: prop, app: { frozen: true, commit: 'abc', files: {} }, appActual: { commit: 'abc', files: {} } }).status, 'BLOCKED_SOURCE')
  })
  it('missing / modified / malformed interface or proposal → BLOCKED_SOURCE', () => {
    const app = frozenApp, appActual = { commit: 'abc', files: { 'a.ts': 'h1' } }
    assert.deepEqual(checkSources({ interfaceBytes: null, proposalBytes: prop, app, appActual }).problems, ['interface_missing'])
    assert.deepEqual(checkSources({ interfaceBytes: Buffer.concat([iface, Buffer.from(' ')]), proposalBytes: prop, app, appActual }).problems, ['interface_hash_mismatch'])
    assert.deepEqual(checkSources({ interfaceBytes: iface, proposalBytes: null, app, appActual }).problems, ['proposal_missing'])
    assert.deepEqual(checkSources({ interfaceBytes: iface, proposalBytes: Buffer.from('select 1;'), app, appActual }).problems, ['proposal_hash_mismatch'])
  })
  it('guards helpers load only on exact bytes', async () => {
    const g = await loadGuards()
    assert.equal(g.ok, true)
    assert.equal(g.scrubString('id 11111111-2222-4333-8444-555555555555'), 'id [id]')
    assert.equal((await loadGuards(GUARDS_PIN.path, '0'.repeat(64))).problem, 'guards_hash_mismatch')
    assert.equal((await loadGuards('D:/nonexistent/guards.mjs')).problem, 'guards_missing')
  })
})

describe('synthetic journey verifier', () => {
  it('valid goal/revision → attempt_id == receipt.attemptId → same read identity → repeated read 0 writes', () => {
    assert.deepEqual(verifyJourney(OK), { verdict: 'SYNTHETIC_JOURNEY_OK', problems: [], notLiveQa: true })
  })
  it('mismatched receipt id / foreign read id / read identity mismatch → FAIL', () => {
    let e = clone(); submit(e).outcome.result.receipt.attemptId = 'attempt-other'
    assert.ok(verifyJourney(e).problems.includes('receipt_attempt_mismatch'))
    e = clone(); reads(e)[1].args.p_attempt_id = 'attempt-foreign'
    assert.ok(verifyJourney(e).problems.includes('read_foreign_or_guessed_id'))
    e = clone(); reads(e)[0].outcome.result.attemptId = 'attempt-foreign'
    assert.ok(verifyJourney(e).problems.includes('read_identity_mismatch'))
  })
  it('unknown submission outcome is UNKNOWN_OUTCOME (never ok); follow-up after it is flagged; known SQL rejection stays distinct', () => {
    let e = clone(); submit(e).outcome = { type: 'transport_unknown' }
    assert.deepEqual(verifyJourney(e), { verdict: 'UNKNOWN_OUTCOME', problems: ['follow_up_after_unknown_outcome'], notLiveQa: true })
    e = clone().slice(0, 3); e[2].outcome = { type: 'transport_unknown' }
    assert.deepEqual(verifyJourney(e), { verdict: 'UNKNOWN_OUTCOME', problems: [], notLiveQa: true })
    e = clone(); submit(e).outcome = { type: 'sql_error', message: 'Goal revision stale' }
    assert.equal(verifyJourney(e).verdict, 'REJECTED_KNOWN_SQL')
    e = clone(); submit(e).outcome = { type: 'sql_error', message: 'socket hang up' }
    assert.equal(verifyJourney(e).verdict, 'UNKNOWN_OUTCOME')
  })
  it('missing RPC (not installed or unknown name) → MISSING_RPC', () => {
    let e = clone(); submit(e).outcome = { type: 'sql_error', message: 'Could not find the function public.submit_article_practice_with_goal_receipted' }
    assert.equal(verifyJourney(e).verdict, 'MISSING_RPC')
    e = clone(); reads(e)[0].rpc = 'get_latest_article_practice_receipt'
    assert.equal(verifyJourney(e).verdict, 'MISSING_RPC')
  })
  it('invented answer index on a correct response → FAIL', () => {
    const e = clone(); const s = submit(e).outcome.result
    s.correct = true; s.answer_key = { explanation_ko: '합성 해설' }
    for (const r of reads(e)) { r.outcome.result.correct = true; r.outcome.result.returned = { answerIndex: 4, explanation_ko: '합성 해설' } }
    assert.ok(verifyJourney(e).problems.includes('invented_answer_index_on_correct'))
  })
  it('automatic retry, unbound fallback and alternate goal → FAIL', () => {
    let e = clone(); e.splice(3, 0, structuredClone(submit(e)))
    assert.ok(verifyJourney(e).problems.includes('retry_or_second_submit'))
    e = clone(); e.splice(3, 0, { kind: 'call', rpc: 'submit_article_practice_receipted', args: { p_choice: 5, p_presented: {} }, outcome: { type: 'ok', result: {} } })
    assert.ok(verifyJourney(e).problems.includes('unbound_submit_after_goal_selection'))
    e = clone(); submit(e).args.p_goal_revision = 3
    assert.ok(verifyJourney(e).problems.includes('alternate_goal_or_revision'))
  })
  it('repeated read that writes, missing repeated read, wrong choice conversion, malformed input → FAIL', () => {
    let e = clone(); e.at(-1).receipts = 5
    assert.ok(verifyJourney(e).problems.includes('read_wrote_rows'))
    e = clone(); e.splice(e.indexOf(reads(e)[1]), 1)
    assert.ok(verifyJourney(e).problems.includes('repeated_read_missing'))
    e = clone(); reads(e)[0].outcome.result.submittedChoiceIndex = 5
    assert.ok(verifyJourney(e).problems.includes('choice_index_conversion'))
    e = clone(); reads(e)[0].outcome.result.returnedFeedback = {}
    assert.ok(verifyJourney(e).problems.includes('ready_keys_not_exact'))
    assert.equal(verifyJourney([]).verdict, 'FAIL')
    assert.equal(verifyJourney(null).verdict, 'FAIL')
  })
})

describe('journey order and write-counter evidence (T-0506 R2 · F01 · F02)', () => {
  const idxOf = (e, ev) => e.indexOf(ev)
  const sel = (e) => e.find((x) => x.kind === 'select_goal')
  it('F01 goal selection after submit → FAIL', () => {
    const e = clone(); const s = sel(e); e.splice(idxOf(e, s), 1); e.splice(idxOf(e, submit(e)) + 1, 0, s)
    const r = verifyJourney(e)
    assert.equal(r.verdict, 'FAIL'); assert.ok(r.problems.includes('selection_not_before_submit'))
  })
  it('F01 read before submit (supplied id never inferred as received) → FAIL', () => {
    const e = clone(); const r0 = reads(e)[0]; e.splice(idxOf(e, r0), 1); e.splice(idxOf(e, submit(e)), 0, r0)
    const r = verifyJourney(e)
    assert.equal(r.verdict, 'FAIL'); assert.ok(r.problems.includes('read_before_submit'))
  })
  it('F02 missing counter → FAIL (no NaN proof of zero writes)', () => {
    const e = clone(); delete e.at(-1).receipts
    const r = verifyJourney(e)
    assert.equal(r.verdict, 'FAIL'); assert.ok(r.problems.includes('write_counter_invalid'))
  })
  it('F02 string counter → FAIL', () => {
    const e = clone(); e.at(-1).attempts = '11'
    const r = verifyJourney(e)
    assert.equal(r.verdict, 'FAIL'); assert.ok(r.problems.includes('write_counter_invalid'))
  })
  it('F02 negative / fractional counter → FAIL', () => {
    let e = clone(); e.at(-1).goalUpdates = -1
    assert.ok(verifyJourney(e).problems.includes('write_counter_invalid'))
    e = clone(); e.at(-1).goalUpdates = 5.5
    assert.ok(verifyJourney(e).problems.includes('write_counter_invalid'))
  })
  it('F02 decreasing counter across a read → FAIL', () => {
    const e = clone(); e.at(-1).attempts = 10
    assert.ok(verifyJourney(e).problems.includes('read_wrote_rows'))
  })
  it('F02 a read without its own before/after snapshot → FAIL (final total alone is not proof)', () => {
    const e = clone(); const mid = e.filter((x) => x.kind === 'writes')[2]; e.splice(idxOf(e, mid), 1)
    const r = verifyJourney(e)
    assert.equal(r.verdict, 'FAIL'); assert.ok(r.problems.includes('read_write_snapshot_missing'))
  })
  it('F02 a write inside one read that the end-to-end total masks → FAIL', () => {
    const e = clone(); e.filter((x) => x.kind === 'writes')[2].receipts = 5
    assert.ok(verifyJourney(e).problems.includes('read_wrote_rows'))
  })
  it('the corrected fixture itself is still SYNTHETIC_JOURNEY_OK', () => {
    assert.deepEqual(verifyJourney(clone()), { verdict: 'SYNTHETIC_JOURNEY_OK', problems: [], notLiveQa: true })
  })
})

describe('CLI and offline guard', () => {
  it('CLI with the synthetic file exits 0 (all sources PINNED, synthetic journey ok) and masks ids', () => {
    let code = 0, out = ''
    try { out = execFileSync(process.execPath, [path.join(HERE, 'preflight.mjs'), '--events', path.join(HERE, 'fixtures/synthetic-goal-receipt-ok.json')], { encoding: 'utf8' }) }
    catch (e) { code = e.status; out = e.stdout }
    assert.equal(code, 0)
    const j = JSON.parse(out)
    assert.equal(j.sources.status, 'SOURCES_PINNED')
    assert.deepEqual(j.sources.parts, { interface: 'PINNED', proposal: 'PINNED', app: 'PINNED' })
    assert.equal(j.journey.verdict, 'SYNTHETIC_JOURNEY_OK')
    assert.equal(j.notLiveQa, true)
  })
  it('no network/Auth/DB client or execute mode in the preflight sources', () => {
    const files = ['preflight.mjs', 'lib/pins.mjs', 'lib/preflight.mjs', 'lib/collector.mjs']
    for (const f of files) {
      const s = fs.readFileSync(path.join(HERE, f), 'utf8')
      assert.equal(/from ['"](node:)?(http|https|net|tls|dgram)['"]|fetch\(|@supabase|createClient|playwright|--execute|SUPABASE_/.test(s), false, f)
    }
  })
})
