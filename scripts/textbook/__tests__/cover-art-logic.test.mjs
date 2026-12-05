// scripts/textbook/__tests__/cover-art-logic.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { afterChecks, briefHash, claimPatch, drawDecision, drawnPatch, failurePatch, isPortrait23, needsRedraw, pngSize, rankPassed, bumpDaily } from '../_cover-art-logic.mjs'

const c = (round, plate, passed, score) => ({ id: `${round}-${plate}`, passed, checks: score == null ? {} : { score }, run_log: { round, plate } })

test('claim → drawing, 일꾼 기록', () => {
  assert.deepEqual(claimPatch('w1', 'T'), { status: 'drawing', claimed_by: 'w1', claimed_at: 'T', updated_at: 'T' })
})

test('실패 1·2회는 queued + last_error, 3회째 held', () => {
  let o = { attempts: 0, consecutive_failures: 0 }
  o = { ...o, ...failurePatch(o, new Error('limit'), 'T') }
  assert.equal(o.status, 'queued'); assert.equal(o.last_error, 'limit'); assert.equal(o.claimed_by, null)
  o = { ...o, ...failurePatch(o, 'x', 'T') }
  assert.equal(o.status, 'queued'); assert.equal(o.consecutive_failures, 2)
  o = { ...o, ...failurePatch(o, 'y', 'T') }
  assert.equal(o.status, 'held'); assert.equal(o.attempts, 3); assert.match(o.hold_reason, /연속 실패 3회/)
})

test('성공하면 연속 실패 0 · checking', () => {
  const p = drawnPatch({ attempts: 2, consecutive_failures: 2 }, 'T')
  assert.equal(p.status, 'checking'); assert.equal(p.consecutive_failures, 0); assert.equal(p.attempts, 3)
})

test('멱등: 후보가 있으면 다시 그리지 않는다 · 끝난 주문은 건너뜀', () => {
  assert.equal(drawDecision({ status: 'queued' }, []), 'draw')
  assert.equal(drawDecision({ status: 'queued' }, [c(0, 1, null)]), 'skip-drawn')
  assert.equal(drawDecision({ status: 'awaiting_pick' }, []), 'skip-done')
  assert.equal(drawDecision({ status: 'queued' }, [c(0, 1, false), c(0, 2, false)]), 'draw')
  assert.equal(drawDecision({ status: 'queued' }, [c(0, 1, false), c(1, 1, false)]), 'skip-drawn')
  assert.equal(briefHash('a ', 'g1'), briefHash('a', 'g1'))
  assert.notEqual(briefHash('a', 'g1'), briefHash('a', 'g2'))
})

test('검사 후 전이', () => {
  assert.equal(afterChecks([c(0, 1, null), c(0, 2, true)]).action, 'stay')
  const a = afterChecks([c(0, 1, true, 0.5), c(0, 2, true, 0.9), c(0, 3, false)])
  assert.equal(a.action, 'apply'); assert.equal(a.candidate.id, '0-2'); assert.equal(a.status, 'awaiting_pick')
  const r = afterChecks([c(0, 1, false), c(0, 2, false)])
  assert.equal(r.action, 'redraw'); assert.equal(r.round, 1)
  const h = afterChecks([c(0, 1, false), c(1, 1, false)])
  assert.equal(h.action, 'hold'); assert.equal(h.status, 'held')
  assert.equal(needsRedraw([]), false)
  assert.deepEqual(rankPassed([c(0, 2, true), c(0, 1, true)]).map((x) => x.id), ['0-1', '0-2'])
})

test('PNG 크기 · 2:3', () => {
  const b = Buffer.alloc(24); b.writeUInt32BE(0x89504e47, 0); b.write('IHDR', 12, 'ascii'); b.writeUInt32BE(1024, 16); b.writeUInt32BE(1536, 20)
  assert.deepEqual(pngSize(b), { width: 1024, height: 1536 })
  assert.equal(pngSize(Buffer.from('nope')), null)
  assert.equal(isPortrait23({ width: 1024, height: 1536 }), true)
  assert.equal(isPortrait23({ width: 1024, height: 1024 }), false)
})

test('하루 그린 수', () => {
  assert.deepEqual(bumpDaily({ day: 'a', count: 3 }, 'a', 3), { day: 'a', count: 6 })
  assert.deepEqual(bumpDaily({ day: 'a', count: 3 }, 'b', 3), { day: 'b', count: 3 })
})
