// scripts/source-order/__tests__/order.test.mjs — 주문 집행의 순수 판단
import assert from 'node:assert/strict'
import test from 'node:test'

import { buildWriteRequest, mergeRounds, nextStatus, pickOrder, shouldStop } from '../_order.mjs'

const o = (over = {}) => ({ id: '11111111-aaaa', kind: 'write', status: 'queued', band: 'top', type: 'implication', target_count: 20,
  stop_rule: { min_pass_rate: 0.6, max_fail_rounds: 2 }, progress: {}, created_at: '2026-11-22T08:00:00Z', ...over })

test('pickOrder — next 는 가장 오래된 write·queued, id 는 검사', () => {
  const list = [o({ id: 'b', created_at: '2026-11-22T09:00:00Z' }), o({ id: 'a' }), o({ id: 'r', kind: 'read' }), o({ id: 'x', status: 'running' })]
  assert.equal(pickOrder(list, { next: true }).order.id, 'a')
  assert.equal(pickOrder(list, { id: 'r' }).error, 'not_writable(read/queued)')
  assert.equal(pickOrder(list, { id: 'zz' }).error, 'not_found')
  assert.equal(pickOrder([], { next: true }).error, 'no_queued_write')
  assert.equal(pickOrder(list, {}).error, 'need_id_or_next')
})

test('buildWriteRequest — 띠 → 수준, 같은 주문 → 같은 요청', () => {
  const r = buildWriteRequest(o())
  assert.equal(r.level, 'H3')
  assert.equal(r.group, 'order-11111111')
  assert.deepEqual(buildWriteRequest(o()), r)
  assert.equal(buildWriteRequest(o({ band: 'hak1' })).level, 'H1')
})

test('mergeRounds — 새 무리만 더하고 done 누계', () => {
  const a = mergeRounds({}, [{ group: 'e8-1', planned: 10, passed: 8 }])
  assert.equal(a.progress.done, 8)
  const b = mergeRounds(a.progress, [{ group: 'e8-1', planned: 10, passed: 8 }, { group: 'e8-2', planned: 10, passed: 5 }])
  assert.equal(b.added, 1)
  assert.equal(b.progress.done, 13)
  assert.deepEqual(b.progress.rounds.map((r) => r.pass_rate), [0.8, 0.5])
  assert.equal(mergeRounds({}, [{ group: 'z', planned: 0, passed: 0 }]).added, 0)
})

test('shouldStop · nextStatus — DB 규칙과 같다(0.5·0.4 → stopped)', () => {
  const p = { done: 9, rounds: [{ pass_rate: 0.8 }, { pass_rate: 0.5 }, { pass_rate: 0.4 }] }
  assert.equal(shouldStop(o().stop_rule, p), true)
  assert.equal(shouldStop(o().stop_rule, { rounds: [{ pass_rate: 0.8 }, { pass_rate: 0.5 }] }), false)
  assert.equal(nextStatus(o(), p), 'stopped')
  assert.equal(nextStatus(o(), { done: 20, rounds: [{ pass_rate: 0.9 }] }), 'done')
  assert.equal(nextStatus(o(), { done: 5, rounds: [{ pass_rate: 0.9 }] }), 'running')
})
