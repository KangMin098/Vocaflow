// scripts/qa/r0-past-feedback-model/model.test.mjs
// PROPOSED 모델의 집중 합성 사례 — node --test. 실제 계정·DB·저작물 없음.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MODEL_STATUS, OUTCOMES, SCHEMA, SCOPES, isOpaqueRevision, parseReceipt, readPastFeedback } from './model.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const load = (n) => JSON.parse(readFileSync(resolve(here, 'examples', n), 'utf8'))
const A = load('ready-title.json')
const B = load('ready-blank-not-returned.json')
const clone = (o) => JSON.parse(JSON.stringify(o))
const OWNER = 'synthetic-learner-1'

/** 읽기 대역 — 읽기 호출 수와 (있어서는 안 될) 쓰기 수를 센다 */
function deps({ row, right = 'granted', session = { userId: OWNER, generation: 1 }, up = true, bumpGenOn } = {}) {
  const c = { lookups: 0, rights: 0, writes: 0, scores: 0, fsrs: 0, inserts: 0 }
  let gen = session?.generation ?? 0
  const d = {
    session,
    serviceUp: () => up,
    currentGeneration: () => gen,
    lookup: async () => { c.lookups++; if (bumpGenOn === 'lookup') gen++; return row === undefined ? null : clone(row) },
    rights: async () => { c.rights++; if (bumpGenOn === 'rights') gen++; return right },
    // 모델이 이것들을 부르면 실패다
    insertAttempt: () => { c.inserts++ }, updateFsrs: () => { c.fsrs++ }, score: () => { c.scores++ }, write: () => { c.writes++ },
  }
  return { d, c }
}
const row = (receipt, ownerId = OWNER) => ({ ownerId, legacy: { correct: receipt?.feedback?.correct ?? false, respondedAt: '2026-10-30T09:15:00Z' }, receipt })
const noWrites = (c) => assert.deepEqual([c.writes, c.scores, c.fsrs, c.inserts], [0, 0, 0, 0])
const noContent = (r) => { assert.equal(r.receipt, undefined); assert.ok(!JSON.stringify(r).includes('passage')); assert.ok(!JSON.stringify(r).includes('answerIndex')) }

test('declares PROPOSED schema, the four scopes and seven closed outcomes', () => {
  assert.equal(MODEL_STATUS, 'PROPOSED')
  assert.equal(SCHEMA, 'legacy.dcp.past-feedback/1')
  assert.deepEqual([...SCOPES], ['title', 'topic', 'blank', 'content_match'])
  assert.deepEqual([...OUTCOMES].sort(), ['invalid', 'legacy_summary', 'not_found', 'ready', 'signed_out', 'unavailable', 'withheld'])
})

test('both synthetic examples parse; disclosure kinds are returned_at_grade and not_returned', () => {
  const a = parseReceipt(A); const b = parseReceipt(B)
  assert.ok(a.ok && b.ok)
  assert.equal(a.receipt.feedback.answer.kind, 'returned_at_grade')
  assert.equal(b.receipt.feedback.answer.kind, 'not_returned')
  assert.ok(!('answerIndex' in b.receipt.feedback.answer) && !('explanation' in b.receipt.feedback.answer))
})

test('ready returns exact presented passage/stem/choices and actual submitted choice', async () => {
  const { d, c } = deps({ row: row(A) })
  const r = await readPastFeedback({ attemptId: A.attemptId }, d)
  assert.equal(r.outcome, 'ready')
  assert.deepEqual(r.receipt.presented, A.presented)
  assert.equal(r.receipt.submittedChoice, 2)
  assert.deepEqual([c.lookups, c.rights], [1, 1]); noWrites(c)
})

test('old correctness-only row remains legacy_summary (snapshot_not_captured), no content, no backfill', async () => {
  const { d, c } = deps({ row: { ownerId: OWNER, legacy: { correct: true, respondedAt: '2026-09-01T00:00:00Z' } } })
  const r = await readPastFeedback({ attemptId: A.attemptId }, d)
  assert.equal(r.outcome, 'legacy_summary'); assert.equal(r.reason, 'snapshot_not_captured')
  assert.deepEqual(r.summary, { correct: true, respondedAt: '2026-09-01T00:00:00Z' })
  noContent(r); assert.equal(c.rights, 0); noWrites(c)
})

test('later material/item/feedback changes do not alter the captured facts (model never reads current values)', async () => {
  const { d } = deps({ row: row(A) })
  const before = await readPastFeedback({ attemptId: A.attemptId }, d)
  // "현재" 자료가 바뀌어도 모델에는 현재 값을 읽는 입력이 없다 — 같은 영수증은 같은 결과
  const current = { passage: 'EDITED current passage', choices: ['x', 'y'], answerIndex: 1, explanation: 'new explanation' }
  const after = await readPastFeedback({ attemptId: A.attemptId, current }, d)
  assert.deepEqual(after, before)
  assert.equal(after.receipt.revisions.material, 'rev_SynthMaterialA1')
  assert.ok(!JSON.stringify(after).includes('EDITED'))
})

test('absent answer/explanation stays absent; unknown disclosure or extra stored inference keys are invalid', () => {
  const noExpl = clone(A); delete noExpl.feedback.answer.explanation
  const p = parseReceipt(noExpl); assert.ok(p.ok); assert.ok(!('explanation' in p.receipt.feedback.answer))
  for (const mutate of [
    (x) => { x.feedback.answer = { kind: 'not_returned', answerIndex: 0 } },
    (x) => { x.feedback.answer.kind = 'current_value' },
    (x) => { x.feedback.reviewed = true },
    (x) => { x.mastery = 0.8 },
    (x) => { x.browserDisplayed = true },
    (x) => { x.independentPerformance = true },
    (x) => { x.feedback.answer.explanation = '' },
  ]) { const x = clone(A); mutate(x); assert.equal(parseReceipt(x).ok, false) }
})

test('revision ids reject public hex digests (small answer-domain hashes) and malformed refs', () => {
  assert.ok(isOpaqueRevision('rev_SynthMaterialA1'))
  for (const v of ['rev_' + 'a'.repeat(40), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'sha256:abc', 'rev_short', '']) assert.equal(isOpaqueRevision(v), false)
  const x = clone(A); x.revisions.feedback = 'rev_' + '0123456789abcdef'.repeat(2); assert.equal(parseReceipt(x).ok, false)
})

test('foreign owner and absent attempt are both not_found with no content', async () => {
  for (const r0 of [row(A, 'synthetic-learner-2'), undefined]) {
    const { d, c } = deps({ row: r0 })
    const r = await readPastFeedback({ attemptId: A.attemptId }, d)
    assert.deepEqual(r, { outcome: 'not_found' }); assert.equal(c.rights, 0); noWrites(c)
  }
})

test('rights withdrawn/unknown → withheld(access_unavailable) before any content projection', async () => {
  for (const right of ['withdrawn', 'unknown']) {
    const { d, c } = deps({ row: row(A), right })
    const r = await readPastFeedback({ attemptId: A.attemptId }, d)
    assert.equal(r.outcome, 'withheld'); assert.equal(r.reason, 'access_unavailable'); noContent(r); noWrites(c)
  }
})

test('malformed receipt → invalid with no content (incl. inconsistent grade and attempt mismatch)', async () => {
  const bad = [
    (x) => { x.schema = 'r0.single-mc.receipt/1' },
    (x) => { x.scope = 'grammar' },
    (x) => { x.submittedChoice = 9 },
    (x) => { x.feedback.correct = true },
    (x) => { x.attemptId = '00000000-0000-4000-8000-00000000ffff' },
    (x) => { x.capture = 'reconstructed' },
  ]
  for (const m of bad) {
    const x = clone(A); m(x)
    const { d, c } = deps({ row: row(x) })
    const r = await readPastFeedback({ attemptId: A.attemptId }, d)
    assert.equal(r.outcome, 'invalid'); noContent(r); noWrites(c)
  }
})

test('account generation change during lookup or rights prevents a late prior receipt', async () => {
  for (const at of ['lookup', 'rights']) {
    const { d, c } = deps({ row: row(A), bumpGenOn: at })
    const r = await readPastFeedback({ attemptId: A.attemptId }, d)
    assert.equal(r.outcome, 'unavailable'); assert.equal(r.reason, 'stale_generation'); noContent(r); noWrites(c)
  }
})

test('signed_out and unavailable short-circuit with zero reads and writes', async () => {
  const s = deps({ row: row(A), session: null })
  assert.deepEqual(await readPastFeedback({ attemptId: A.attemptId }, s.d), { outcome: 'signed_out' })
  const u = deps({ row: row(A), up: false })
  assert.deepEqual(await readPastFeedback({ attemptId: A.attemptId }, u.d), { outcome: 'unavailable' })
  const t = deps({ row: row(A) }); t.d.lookup = async () => { throw new Error('down') }
  assert.equal((await readPastFeedback({ attemptId: A.attemptId }, t.d)).outcome, 'unavailable')
  for (const x of [s, u]) { assert.deepEqual([x.c.lookups, x.c.rights], [0, 0]); noWrites(x.c) }
})

test('never guesses a latest attempt; client-supplied owner/grade/content is not authoritative', async () => {
  const { d, c } = deps({ row: row(A) })
  for (const req of [{}, { attemptId: 'latest' }, null]) assert.equal((await readPastFeedback(req, d)).outcome, 'invalid')
  assert.equal(c.lookups, 0)
  const f = deps({ row: row(A, 'synthetic-learner-2') })
  const r = await readPastFeedback({ attemptId: A.attemptId, ownerId: OWNER, correct: true, receipt: A }, f.d)
  assert.deepEqual(r, { outcome: 'not_found' }); noWrites(f.c)
})

test('reading has no write path: aggregate counters across every case stay 0', async () => {
  const totals = { writes: 0, scores: 0, fsrs: 0, inserts: 0 }
  for (const opt of [{ row: row(A) }, { row: row(B) }, { row: row(A), right: 'withdrawn' }, { row: undefined }, { row: { ownerId: OWNER, legacy: { correct: false, respondedAt: '2026-09-01T00:00:00Z' } } }]) {
    const { d, c } = deps(opt); await readPastFeedback({ attemptId: (opt.row?.receipt ?? A).attemptId }, d)
    for (const k of Object.keys(totals)) totals[k] += c[k]
  }
  assert.deepEqual(totals, { writes: 0, scores: 0, fsrs: 0, inserts: 0 })
})
