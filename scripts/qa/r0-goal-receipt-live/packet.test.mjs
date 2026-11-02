// scripts/qa/r0-goal-receipt-live/packet.test.mjs — T-0509 offline tests. No login, browser, network or DB.
//   node --test scripts/qa/r0-goal-receipt-live/packet.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { loadGuards } from '../r0-article-goal-receipt-preflight/lib/pins.mjs'
import { BOUNDS, STOPS, checkBudget, checkFixtures, checkIdentity, checkIsolation, checkScope, checkSourcePins, decideJourney } from './lib/packet.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '../../..')
const json = (p) => JSON.parse(fs.readFileSync(path.join(HERE, p), 'utf8'))
const PINS = json('source-pins.json')
const SCOPE = json('scope.proposed.json')
const OBS = json('fixtures.observed.json')
const SYN = JSON.parse(fs.readFileSync(path.join(REPO, 'scripts/qa/r0-article-goal-receipt-preflight/fixtures/synthetic-goal-receipt-ok.json'), 'utf8'))
const syn = () => structuredClone(SYN)
const EXPECT = { articleId: 'article-synth', itemId: 'item-synth', textId: 'text-synth', goalId: 'goal-synth-1', revision: 2 }
const sha = (b) => createHash('sha256').update(b).digest('hex')
const show = (p) => execFileSync('git', ['-C', REPO, 'show', `${PINS.commit}:${p}`])
const actualFromGit = () => ({
  ...Object.fromEntries(['app', 'sql', 'controlled_tests', 'reused_offline'].map((g) => [g, Object.fromEntries(Object.keys(PINS[g]).map((p) => [p, sha(show(p))]))])),
  functions: { ...PINS.live_function_def_md5_2026_11_02 },
})
const counts = (a, b) => ({ A: { attempts: 4, bound_attempts: 0, receipts: 0, goal_rows: 1, article_texts: 2, funnel_events: 10, ...a }, B: { attempts: 0, bound_attempts: 0, receipts: 0, goal_rows: 0, article_texts: 0, funnel_events: 3, ...b } })

describe('packet: source and scope binding', () => {
  it('source pins equal the git-show bytes at the pinned commit; any mismatch stops', () => {
    const actual = actualFromGit()
    assert.deepEqual(checkSourcePins(PINS, actual), { stop: null, problems: [] })
    const bad = structuredClone(actual); bad.app['apps/web/src/lib/learner/article-practice-actions.ts'] = '0'.repeat(64)
    assert.equal(checkSourcePins(PINS, bad).stop, STOPS.SOURCE)
    const fn = structuredClone(actual); fn.functions.grade_dcp_item = 'changed'
    assert.deepEqual(checkSourcePins(PINS, fn).problems, ['function:grade_dcp_item'])
    assert.equal(checkSourcePins({}, actual).stop, STOPS.SOURCE)
  })
  it('F01 scope binding uses the scope FILE bytes: real file digest passes; byte mutation, missing file, other digest, no binding stop', async () => {
    const g = await loadGuards()
    assert.equal(g.ok, true)
    const bytes = fs.readFileSync(path.join(HERE, 'scope.proposed.json'))
    const fileSha = sha(bytes)                                  // == sha256sum scope.proposed.json
    const ok = checkScope(g, bytes, fileSha)
    assert.equal(ok.stop, null)
    assert.deepEqual(ok.scope, SCOPE)                          // parsed from the same bytes
    const mutated = Buffer.concat([bytes.subarray(0, bytes.length - 1), Buffer.from(' ')])
    assert.deepEqual(checkScope(g, mutated, fileSha), { stop: STOPS.SCOPE, problems: ['scope_sha_mismatch'] })
    assert.deepEqual(checkScope(g, null, fileSha), { stop: STOPS.SCOPE, problems: ['scope_file_missing'] })
    assert.deepEqual(checkScope(g, bytes, 'f'.repeat(64)), { stop: STOPS.SCOPE, problems: ['scope_sha_mismatch'] })
    // the old canonical-JSON digest is NOT the approved file digest
    assert.notEqual(g.sha256(Buffer.from(g.canonical(SCOPE))), fileSha)
    assert.deepEqual(checkScope(g, bytes, g.sha256(Buffer.from(g.canonical(SCOPE)))).problems, ['scope_sha_mismatch'])
    assert.deepEqual(checkScope(g, bytes, null).problems, ['no_approval_binding'])
  })
  it('the packet itself is a proposal, blocked, with no retry and no fixture creation', () => {
    assert.equal(SCOPE.status, 'BLOCKED_MISSING_FIXTURE')
    assert.match(SCOPE.$comment, /NOT AN APPROVAL/)
    assert.match(SCOPE.retry_policy, /^none/)
    assert.deepEqual(BOUNDS.A, { attempts: 1, bound_attempts: 1, receipts: 1, goal_rows: 0, article_texts: 0, funnel_events: 0 })
  })
})

describe('packet: fixtures', () => {
  it('the actual read-only observation is BLOCKED_MISSING_FIXTURE with the exact missing type', () => {
    assert.deepEqual(checkFixtures(OBS), { stop: STOPS.FIXTURE, problems: ['reading_goal_revision:active_C-RD1_v1_for_A'] })
  })
  it('with an active goal present the fixtures pass; inactive profile or no eligible copy stop', () => {
    const ok = structuredClone(OBS); ok.accounts.A.active_crd1_v1_goals = 1
    assert.deepEqual(checkFixtures(ok), { stop: null, problems: [] })
    const sus = structuredClone(ok); sus.accounts.B.profile_status = 'suspended'
    assert.deepEqual(checkFixtures(sus).problems, ['active_profile_B'])
    const nocopy = structuredClone(ok); for (const m of nocopy.material) m.A_own_copies = 0
    assert.deepEqual(checkFixtures(nocopy).problems, ['eligible_article_copy_for_A'])
  })
})

describe('packet: identity, material, goal, budget, ambiguity', () => {
  it('identity mismatch in a context stops; B must see exactly not_found', () => {
    assert.equal(checkIdentity('A', 'B').stop, STOPS.IDENTITY)
    assert.equal(checkIdentity('A', null).stop, STOPS.IDENTITY)
    assert.equal(checkIdentity('A', 'A').stop, null)
    assert.equal(checkIsolation({ state: 'not_found' }).stop, null)
    assert.equal(checkIsolation({ state: 'ready', attemptId: 'x' }).stop, STOPS.IDENTITY)
    assert.equal(checkIsolation({ state: 'not_found', attemptId: 'x' }).stop, STOPS.IDENTITY)
  })
  it('the synthetic journey (T-0506 collector) passes; material or goal mismatch stops before judging', () => {
    assert.deepEqual(decideJourney(syn(), EXPECT).stop, null)
    assert.equal(decideJourney(syn(), { ...EXPECT, itemId: 'item-other' }).stop, STOPS.MATERIAL)
    assert.equal(decideJourney(syn(), { ...EXPECT, revision: 3 }).stop, STOPS.GOAL)
  })
  it('ambiguous submit stops without retry; a follow-up after it is flagged; known SQL rejection is a distinct stop', () => {
    let e = syn(); e.find((x) => x.rpc?.includes('submit')).outcome = { type: 'transport_unknown' }
    const d = decideJourney(e, EXPECT)
    assert.equal(d.stop, STOPS.AMBIGUOUS)
    assert.deepEqual(d.problems, ['follow_up_after_unknown_outcome'])
    e = syn(); e.find((x) => x.rpc?.includes('submit')).outcome = { type: 'sql_error', message: 'Presentation changed' }
    assert.equal(decideJourney(e, EXPECT).stop, STOPS.REJECTED)
    e = syn(); e.splice(3, 0, structuredClone(e[2]))
    assert.equal(decideJourney(e, EXPECT).stop, STOPS.JOURNEY)
    for (const r of [d, decideJourney(e, EXPECT)]) assert.equal(JSON.stringify(r).includes('retry"'), false)
  })
  it('budget: within bounds ok; exceeded (incl. any funnel row or B write) stops; unreadable counter = unknown stop', () => {
    const before = counts()
    assert.equal(checkBudget(before, counts({ attempts: 5, bound_attempts: 1, receipts: 1 })).stop, null)
    assert.equal(checkBudget(before, counts({ attempts: 6, bound_attempts: 1, receipts: 1 })).stop, STOPS.BUDGET_EXCEEDED)
    assert.equal(checkBudget(before, counts({ attempts: 5, bound_attempts: 1, receipts: 1, funnel_events: 11 })).stop, STOPS.BUDGET_EXCEEDED)
    assert.equal(checkBudget(before, counts({ attempts: 5, bound_attempts: 1, receipts: 1 }, { receipts: 1 })).stop, STOPS.BUDGET_EXCEEDED)
    const unk = counts(); delete unk.A.receipts
    assert.equal(checkBudget(before, unk).stop, STOPS.BUDGET_UNKNOWN)
    assert.equal(checkBudget(null, before).stop, STOPS.BUDGET_UNKNOWN)
  })
})

describe('packet: offline guard', () => {
  it('no login/browser/network/DB client or execute mode in the packet sources', () => {
    for (const f of ['lib/packet.mjs']) {
      const s = fs.readFileSync(path.join(HERE, f), 'utf8')
      assert.equal(/from ['"](node:)?(http|https|net|tls)['"]|fetch\(|@supabase|createClient|playwright|chromium|signIn|--execute|SUPABASE_/.test(s), false, f)
    }
    const sql = fs.readFileSync(path.join(HERE, 'checks.sql'), 'utf8').replace(/--.*$/gm, '').toLowerCase()
    assert.equal(/\b(insert|update|delete|truncate|alter|create|drop|grant|revoke)\b/.test(sql), false)
  })
})
