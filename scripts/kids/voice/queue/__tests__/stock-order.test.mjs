// scripts/kids/voice/queue/__tests__/stock-order.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { booksCompletedByDay, completionLine, stockComparator, stockRanks } from '../stock-order.mjs'
import { emptyQueue, pickToday } from '../queue.mjs'
import { mergeConfig } from '../config.mjs'

const stock = {
  rows: [
    { band: 'ga', min: 30, gapDev: 30 },
    { band: 'na', min: 40, gapDev: 40 },
    { band: 'ra_sea', min: 150, gapDev: 150 },
  ],
  bookBands: [
    { bookId: 'ga-new', bands: ['ga'], narration: null },
    { bookId: 'sea-new', bands: ['na', 'ra_sea'], narration: null },
    { bookId: 'sea-part', bands: ['ra_sea'], narration: { sentences: 3, clearDone: 3, storyDone: 1 } },
    { bookId: 'na-done', bands: ['na'], narration: { sentences: 2, clearDone: 2, storyDone: 2 } },
  ],
}
const item = (id, book, extra = {}) => ({ id, lane: 'prod', state: 'queued', priority: 2, added: '2026-12-01', approved: true, minutes: 0.1, requests: 1, segments: book ? [{ book_id: book, set: 'story', sentence: 's1' }] : [], ...extra })

test('구간 차례 — 개발 기준 차이가 큰 구간 먼저, 책은 가장 앞선 구간', () => {
  const r = stockRanks(stock)
  assert.equal(r.worst, 'ra_sea')
  assert.deepEqual([r.books.get('sea-new').rank, r.books.get('ga-new').rank], [0, 2])
  assert.equal(r.books.get('sea-part').partial, true)
  assert.equal(r.books.get('na-done').partial, false)
})

test('같은 구간이면 일부만 통과한 책이 새 책보다 먼저 · 계약 클립(priority 1)은 맨 앞 · 책 없는 일반 항목은 뒤', () => {
  const cmp = stockComparator(stockRanks(stock))
  const items = [item('a', 'ga-new'), item('b', 'sea-new'), item('c', 'sea-part'), item('d', null), item('e', null, { priority: 1 }), item('f', 'unknown')]
  const order = [...items].sort((x, y) => cmp(x, y) || x.id.localeCompare(y.id)).map((i) => i.id)
  assert.deepEqual(order, ['e', 'c', 'b', 'a', 'f', 'd'])
})

test('pickToday — order 를 주면 그 차례, 안 주면 옛 차례 그대로', () => {
  const q = emptyQueue()
  q.items = [item('a', 'ga-new', { added: '2026-11-01' }), item('c', 'sea-part', { added: '2026-12-10' })]
  const base = mergeConfig(null, null)
  const cfg = { ...base, budget: { ...base.budget, production: 1 } }
  const lane = Object.keys(base.budget).find((l) => l.startsWith('prod')) ?? 'production'
  for (const it of q.items) it.lane = lane
  assert.deepEqual(pickToday(q, '2026-12-21', cfg).map((i) => i.id), ['a'])
  assert.deepEqual(pickToday(q, '2026-12-21', cfg, stockComparator(stockRanks(stock))).map((i) => i.id), ['c'])
})

test('하루 낭독 완성 책 — 되풀이 아닌 모든 문장에 두 벌이 생긴 가장 늦은 날', () => {
  const clip = (b, set, s, made) => ({ book_id: b, set, sentence: s, made })
  const ledger = { clips: {
    1: clip('A', 'clear', 's1', '2026-12-18'), 2: clip('A', 'story', 's1', '2026-12-20'),
    3: clip('A', 'clear', 's2', '2026-12-19'), 4: clip('A', 'story', 's2', '2026-12-19'),
    5: clip('B', 'clear', 's1', '2026-12-20'),
    6: clip('A', 'story', 's1', '2026-12-21'),
  } }
  const dirs = [
    { book_id: 'A', sentences: [{ id: 's1' }, { id: 's2' }, { id: 's3', refrain_of: 's1' }] },
    { book_id: 'B', sentences: [{ id: 's1' }] },
  ]
  const r = booksCompletedByDay(ledger, dirs)
  assert.deepEqual(r, { byDay: { '2026-12-20': ['A'] }, open: 1 })
  assert.match(completionLine(r), /^하루 낭독 완성\(두 벌·모든 문장\) 책 수: 2026-12-20 1 · 누적 1 · 미완 1$/)
  assert.match(completionLine({ byDay: {}, open: 3 }), /아직 0 · 누적 0 · 미완 3/)
})
