// scripts/kids/voice/queue/__tests__/r26-fix-front.test.mjs
// 26차 book-order front — 뜻 고침 문장을 제 길(고침) 자리 맨 앞으로. 생산 차례·몫 한 줄(share)은 그대로여야 한다.
import test from 'node:test'
import assert from 'node:assert/strict'

import { applyFront, bookOrderComparator, bookOrderProblem, frontIndex } from '../book-order.mjs'
import { emptyQueue, pickToday } from '../queue.mjs'
import { pickBatch } from '../batch.mjs'
import { FALLBACK } from '../config.mjs'

const base = { version: 1, ranks: { A: 0, B: 1, C: 2, Z: 9 }, keys: {}, nonbook_rank: 50, other_rank: 100, story_offset: 1000, share_lanes: true, retry_same_day: 2 }
const seg = (book_id, id, o = {}) => ({ id, book_id, set: 'clear', key: `k-${id}`, ...o })
const item = (id, lane, segs, o = {}) => ({ id, lane, priority: 1, group: 'narration', state: 'queued', approved: true, added: 't', segments: segs, history: [], ...o })

// 차례: fA(고침 A) · pB1 pB2(생산 B) · fC1 fC2(고침 C) · pC(생산 C) · fZ(고침 Z — 뜻 고침, 원래 맨 뒤)
function queue() {
  const q = emptyQueue()
  q.items.push(
    item('fZ', 'fix', [seg('Z', 'narr/Z/p01s1-clear')], { priority: 0 }),
    item('pC', 'production', [seg('C', 'narr/C/p01s1-clear')]),
    item('fA', 'fix', [seg('A', 'narr/A/p01s1-clear')]),
    item('pB1', 'production', [seg('B', 'narr/B/p01s1-clear')]),
    item('pB2', 'production', [seg('B', 'narr/B/p02s1-clear')]),
    item('fC1', 'fix', [seg('C', 'narr/C/p02s1-clear')]),
    item('fC2', 'fix', [seg('C', 'narr/C/p03s1-clear')]),
    item('fS', 'fix', [seg('B', 'narr/B/p09s1-story', { set: 'story' })]),
  )
  return q
}

test('frontIndex: 요청 id 또는 조각 id(다시 보낸 -tN 도 조각 id 로)', () => {
  const o = { ...base, front: ['narr/Z/p01s1-clear', 'fA'] }
  assert.equal(frontIndex(item('fZ-t2', 'fix', [seg('Z', 'narr/Z/p01s1-clear')]), o), 0)
  assert.equal(frontIndex(item('fA', 'fix', [seg('A', 'x')]), o), 1)
  assert.equal(frontIndex(item('n', 'fix', [seg('A', 'y')]), o), -1)
  assert.equal(frontIndex(item('n', 'fix', []), base), -1)
})

test('applyFront: 길별 자리는 그대로, front 만 제 길 맨 앞(목록 순서)', () => {
  const o = { ...base, front: ['fS', 'narr/Z/p01s1-clear'] }
  const sorted = ['fA', 'pB1', 'pB2', 'fC1', 'pC', 'fZ', 'fS'].map((id) => ({ id, lane: id[0] === 'p' ? 'production' : 'fix', segments: id === 'fZ' ? [{ id: 'narr/Z/p01s1-clear' }] : [] }))
  assert.deepEqual(applyFront(sorted, o).map((i) => i.id), ['fS', 'pB1', 'pB2', 'fZ', 'pC', 'fA', 'fC1'])
  assert.equal(applyFront(sorted, base), sorted)
})

test('pickToday + share: front 고침이 고침 첫 자리 · 생산 차례는 front 없을 때와 같다 · 밀리는 것은 고침 맨 뒤', () => {
  // 몫: 생산 2 · 고침 2 · share → 하루 4자리. 차례 앞 고침이 생산 몫까지 쓴다(share).
  const cfg = { ...FALLBACK, budget: { production: 2, fix: 2, test: 0 } }
  const ids = (o) => pickToday(queue(), 'd', cfg, bookOrderComparator(o), { share: true }).map((i) => i.id)
  const before = ids(base)
  const after = ids({ ...base, front: ['narr/Z/p01s1-clear'] })
  assert.deepEqual(before, ['fA', 'pB1', 'pB2', 'fC1'])
  assert.deepEqual(after, ['fZ', 'pB1', 'pB2', 'fA'])
  const prod = (l) => l.filter((id) => id.startsWith('p'))
  assert.deepEqual(prod(after), prod(before))
})

test('pickToday share 없이도 생산 차례 그대로 · 시험 길 손대지 않음', () => {
  const cfg = { ...FALLBACK, budget: { production: 2, fix: 1, test: 1 } }
  const mk = () => { const q = queue(); q.items.push(item('t1', 'test', [seg('A', 't1')]), item('t2', 'test', [seg('A', 't2')])); return q }
  const before = pickToday(mk(), 'd', cfg, bookOrderComparator(base)).map((i) => i.id)
  const after = pickToday(mk(), 'd', cfg, bookOrderComparator({ ...base, front: ['fZ', 't2'] })).map((i) => i.id)
  assert.deepEqual(before.filter((id) => id.startsWith('p')), after.filter((id) => id.startsWith('p')))
  assert.deepEqual(after.filter((id) => id.startsWith('f')), ['fZ'])
  assert.deepEqual(after.filter((id) => id.startsWith('t')), ['t2'])
})

test('pickBatch 도 front 를 따른다', () => {
  const q = queue()
  for (const it of q.items) it.voices = ['V']
  const got = pickBatch(q, { order: bookOrderComparator({ ...base, front: ['fZ'] }), allowNew: true }).map((i) => i.id)
  assert.equal(got.filter((id) => id.startsWith('f'))[0], 'fZ')
  assert.deepEqual(got.filter((id) => id.startsWith('p')), ['pB1', 'pB2', 'pC'])
})

test('차례 파일 검사: front 는 빈 아닌 문자열 배열', () => {
  assert.equal(bookOrderProblem({ ...base, front: ['a', 'b'] }), null)
  assert.equal(bookOrderProblem({ ...base, front: 'a' }), 'front')
  assert.equal(bookOrderProblem({ ...base, front: [1] }), 'front')
  assert.equal(bookOrderProblem({ ...base, front: [''] }), 'front')
  assert.equal(typeof bookOrderComparator(base).reorder, 'undefined')
})
