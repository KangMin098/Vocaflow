// scripts/kids/voice/queue/__tests__/stock-order.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { booksCompletedByDay, completionLine, stockComparator, stockRanks } from '../stock-order.mjs'
import { emptyQueue, pickToday } from '../queue.mjs'
import { mergeConfig } from '../config.mjs'

const stock = {
  rows: [
    { band: 'ga', min: 30, gapDev: 30 },
    { band: 'na', min: 40, gapDev: 28 },
    { band: 'ra_sea', min: 150, gapDev: 138 },
  ],
  focus: 'ga',
  bookBands: [
    { bookId: 'ga-new', bands: ['ga'], narration: null },
    { bookId: 'na-new', bands: ['na', 'ra_sea'], narration: null },
    { bookId: 'sea-part', bands: ['ra_sea'], narration: { sentences: 3, clearDone: 1, storyDone: 0 } },
    { bookId: 'na-clear', bands: ['na'], narration: { sentences: 2, clearDone: 2, storyDone: 0 } },
  ],
}
const item = (id, book, extra = {}, set = 'clear') => ({ id, lane: 'prod', state: 'queued', priority: 2, added: '2026-12-01', approved: true, minutes: 0.1, requests: 1, segments: book ? [{ book_id: book, set, sentence: 's1' }] : [], ...extra })

test('구간 차례 — 채우는 차례(가 → 나 → … → 열린 바다), 책은 가장 앞선 구간', () => {
  const r = stockRanks(stock)
  assert.equal(r.focus, 'ga')
  assert.deepEqual([r.books.get('ga-new').rank, r.books.get('na-new').rank, r.books.get('sea-part').rank], [0, 1, 2])
  assert.equal(r.books.get('sea-part').partial, true)
  assert.equal(r.books.get('na-clear').partial, false)
})

test('B4 차례 — 계약 클립 → 또렷한 벌 일부 책 → 가 → 나 → 그 밖 → 이야기 벌 → 책 없는 일반', () => {
  const cmp = stockComparator(stockRanks(stock))
  const items = [item('story', 'na-clear', {}, 'story'), item('a', 'ga-new'), item('b', 'na-new'), item('c', 'sea-part'), item('d', null), item('e', null, { priority: 1 }), item('f', 'unknown')]
  const order = [...items].sort((x, y) => cmp(x, y) || x.id.localeCompare(y.id)).map((i) => i.id)
  assert.deepEqual(order, ['e', 'c', 'a', 'b', 'f', 'story', 'd'])
})

test('pickToday — order 를 주면 그 차례, 안 주면 옛 차례 그대로', () => {
  const q = emptyQueue()
  q.items = [item('b', 'na-new', { added: '2026-11-01' }), item('c', 'sea-part', { added: '2026-12-10' })]
  const base = mergeConfig(null, null)
  const cfg = { ...base, budget: { ...base.budget, production: 1 } }
  const lane = Object.keys(base.budget).find((l) => l.startsWith('prod')) ?? 'production'
  for (const it of q.items) it.lane = lane
  assert.deepEqual(pickToday(q, '2026-12-21', cfg).map((i) => i.id), ['b'])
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

test('B4 첫 줄 — 오늘 열린 책은 앞선 기록에 없던 책, 앞선 기록이 없으면 모름', async () => {
  const { recordOpen, openedOn, openBooksLine } = await import('../stock-order.mjs')
  const s1 = { rows: [{ band: 'ga', dev: 0 }, { band: 'na', dev: 1 }], bookBands: [{ bookId: 'x', unmet: [] }, { bookId: 'y', unmet: ['usage'] }] }
  const s2 = { rows: [{ band: 'ga', dev: 1 }, { band: 'na', dev: 2 }], bookBands: [{ bookId: 'x', unmet: [] }, { bookId: 'y', unmet: [] }, { bookId: 'z', unmet: [] }] }
  let h = recordOpen({}, '2026-12-21', s1)
  assert.equal(openedOn(h, '2026-12-21'), null)
  h = recordOpen(h, '2026-12-22', s2)
  assert.equal(openedOn(h, '2026-12-22'), 2)
  const d = { tts_calls: { production: 70, fix: 20, test: 0 }, passed: 300, failed: 100 }
  assert.equal(openBooksLine('2026-12-22', d, h), '2026-12-22 · 요청 90 · 통과 조각 75%(300/400) · 오늘 열린 책 2 · 개발 열림 누계 가 1 · 나 2')
  assert.match(openBooksLine('2026-12-23', null, h), /요청 0 · 통과 조각 모름 · 오늘 열린 책 모름 · 개발 열림 누계 모름/)
})
