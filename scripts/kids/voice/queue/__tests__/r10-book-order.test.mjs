// scripts/kids/voice/queue/__tests__/r10-book-order.test.mjs
// 10차 「책을 끝내는 순서」 — 차례 계산 · 생산/고침 몫 한 줄 · 차례 파일 검사 · 올리기 연출표 모음.
import test from 'node:test'
import assert from 'node:assert/strict'

import { bookOrderComparator, bookOrderProblem, itemRank, segmentRank } from '../book-order.mjs'
import { budgetLane, emptyQueue, pickToday } from '../queue.mjs'
import { FALLBACK } from '../config.mjs'
import { publishDirections, runOrder } from '../cli.mjs'

const order = { version: 1, ranks: { A: 0, B: 1, C: 2 }, keys: { KC: 0 }, nonbook_rank: 50, other_rank: 100, story_offset: 1000, share_lanes: true, retry_same_day: 2 }
const s = (book_id, o = {}) => ({ book_id, set: 'clear', key: `k-${book_id}-${o.n ?? 0}`, ...o })
const item = (id, segs, o = {}) => ({ id, lane: 'production', priority: 1, group: 'narration', state: 'queued', approved: true, added: 't', segments: segs, history: [], ...o })

test('조각 차례: 책 차례 · 열쇠로 앞당김 · 이야기 벌은 뒤 · 책 없음 · 표 밖 책', () => {
  assert.equal(segmentRank(s('B'), order), 1)
  assert.equal(segmentRank(s('C', { key: 'KC' }), order), 0) // C 요청에 든 문장을 A 가 기다린다
  assert.equal(segmentRank(s('A', { set: 'story' }), order), 1000)
  assert.equal(segmentRank({ group: 'word', key: 'w' }, order), 50)
  assert.equal(segmentRank(s('Z'), order), 100)
  assert.equal(itemRank(item('x', [s('C'), s('B')]), order), 1)
})

test('비교: 차례가 같으면 0(원래 차례로)', () => {
  const cmp = bookOrderComparator(order)
  const a = item('a', [s('A')]), b = item('b', [s('B')]), b2 = item('b2', [s('B', { n: 1 })])
  assert.ok(cmp(a, b) < 0)
  assert.equal(cmp(b, b2), 0)
})

test('pickToday 책 차례 + 몫 한 줄: 앞 책 고침이 생산 몫을 쓰고 뒤 책 생산은 남는다', () => {
  const cfg = { ...FALLBACK, budget: { production: 2, fix: 1, test: 0 } }
  const q = emptyQueue()
  q.items.push(item('pC', [s('C')]), item('fA1', [s('A')], { lane: 'fix' }), item('fA2', [s('A', { n: 1 })], { lane: 'fix' }), item('fB', [s('B')], { lane: 'fix' }))
  const cmp = bookOrderComparator(order)
  assert.deepEqual(pickToday(q, 'd', cfg, cmp, { share: true }).map((i) => i.id), ['fA1', 'fA2', 'fB'])
  assert.deepEqual(pickToday(q, 'd', cfg, cmp).map((i) => i.id), ['fA1', 'pC'])
})

test('budgetLane: 시험 길은 나눠 쓰지 않는다', () => {
  assert.equal(budgetLane({ production: 0, fix: 1, test: 0 }, 'production', true), 'fix')
  assert.equal(budgetLane({ production: 0, fix: 1, test: 0 }, 'production', false), null)
  assert.equal(budgetLane({ production: 3, fix: 0, test: 0 }, 'test', true), null)
})

test('차례 파일 검사 · runOrder 가 파일을 읽어 몫 한 줄·다시 보내기를 켠다', async () => {
  assert.equal(bookOrderProblem(order), null)
  assert.equal(bookOrderProblem({ ...order, version: 2 }), 'version')
  assert.equal(bookOrderProblem({ ...order, retry_same_day: 3 }), 'retry_same_day')
  assert.equal(bookOrderProblem({ ...order, ranks: { A: 'x' } }), 'rank_not_number')
  const r = await runOrder(null, () => ({ ...order, sha: 'abc', rule: 'r10' }))
  assert.equal(r.share, true)
  assert.equal(r.retryMax, 2)
  assert.equal(typeof r.order, 'function')
  await assert.rejects(runOrder(null, () => ({ ...order, version: 9 })), /책 차례 파일이 틀렸다/)
})

test('올리기 연출표: 기본 + 여러 파일, 같은 책은 앞 것', () => {
  const files = { 'stem-ten-directions.json': [{ book_id: 'S' }], 'own-story-directions.json': [{ book_id: 'O' }, { book_id: 'M', from: 'own' }], 'asb-r5-directions.json': [], 'unit-fit-directions.json': [{ book_id: 'U' }], 'own-isl23-directions.json': [{ book_id: 'I' }, { book_id: 'U', from: 'isl23' }], 'narration80-directions.json': [{ book_id: 'N' }, { book_id: 'I', from: 'n80' }] }
  const got = publishDirections([{ book_id: 'M', from: 'main' }], (f) => files[f] ?? [])
  assert.deepEqual(got.map((d) => d.book_id), ['M', 'S', 'O', 'U', 'I', 'N'])
  assert.equal(got[0].from, 'main')
})
