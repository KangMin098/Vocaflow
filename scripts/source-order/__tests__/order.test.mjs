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
  const small = buildWriteRequest(o(), { count: 20, round: 2 })
  assert.equal(small.count, 20)
  assert.match(small.group, /-r2$/)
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

test('read — 후보 고르기: 권리 · 보관 · 판정 · 본문 거름, id 차례, 수만큼', async () => {
  const { selectReadCandidates } = await import('../_order.mjs')
  const a = (id, over = {}) => ({ id, source: 'voa', source_id: `voa:${id}`, status: 'ready', copyright_safe_in_kr: true, display_only: false, has_content: true, ...over })
  const rows = [a('c'), a('a'), a('b', { copyright_safe_in_kr: false }), a('d', { status: 'archived' }), a('e'), a('f', { has_content: false }), a('g', { source: 'plos' })]
  const r = selectReadCandidates(rows, new Set(['e']), { source: 'voa', count: 5 })
  assert.deepEqual(r.picked.map((x) => x.id), ['a', 'c'])
  assert.deepEqual(r.dropped, { rights: 1, archived: 1, already_judged: 1, empty_body: 1, other_source: 1 })
  assert.equal(selectReadCandidates(rows, new Set(), { source: 'voa', count: 1 }).picked.length, 1)
})

test('read — 요청 꼴(ids_file) · 라운드 수율 · 멈춤', async () => {
  const { buildReadRequest, readRound, mergeRounds, nextStatus } = await import('../_order.mjs')
  const order = o({ kind: 'read', source: 'voa', band: 'hak2', target_count: 30 })
  const req = buildReadRequest(order, [{ id: 'x', source_id: 'voa:x' }], 2)
  assert.equal(req.batch, 'order-11111111-r2')
  assert.equal(req.count, 1)
  assert.throws(() => buildReadRequest(o({ kind: 'read', source: null }), []))
  assert.equal(readRound({ group: 'g', articles: 10, judged: 0 }), null)
  const r1 = readRound({ group: 'g1', articles: 10, judged: 9, passage_spans: 10, band_spans: 5, typed_spans: 1 })
  assert.equal(r1.pass_rate, 0.5)
  const r2 = readRound({ group: 'g2', articles: 10, judged: 10, passage_spans: 10, band_spans: 4, typed_spans: 0 })
  const { progress } = mergeRounds({}, [r1, r2])
  assert.deepEqual(progress.rounds.map((r) => r.pass_rate), [0.5, 0.4])
  assert.equal(progress.done, 9)
  assert.equal(nextStatus(order, progress), 'stopped')
})

test('read — 거름 초안(--ids)에서 고르기: 초안 차례 · 같은 관문 · 후보 문단 번호 · 빠진 까닭은 수로', async () => {
  const { selectReadFromDraft } = await import('../_order.mjs')
  const row = (id, extra = {}) => ({ id, source: 'plos', source_id: 's' + id, status: 'ready', copyright_safe_in_kr: true, display_only: false, has_content: true, ...extra })
  const rows = [row('a'), row('b'), row('c', { copyright_safe_in_kr: false }), row('d', { source_id: 'other' }), row('e')]
  const draft = [
    { id: 'e', source: 'plos', source_id: 'se', candidates: [[3, 4, 170]] },
    { id: 'b', source: 'plos', source_id: 'sb', candidates: [[1, 1, 160]] },
    { id: 'c', source: 'plos', source_id: 'sc', candidates: [] },
    { id: 'd', source: 'plos', source_id: 'sd', candidates: [] },
    { id: 'z', source: 'plos', source_id: 'sz', candidates: [] },
    { id: 'x', source: 'elife', source_id: 'sx', candidates: [] },
    { id: 'a', source: 'plos', source_id: 'sa', candidates: [[2, 2, 150]] },
  ]
  const r = selectReadFromDraft(rows, new Set(['b']), draft, { source: 'plos', count: 2 })
  assert.deepEqual(r.picked, [{ id: 'e', source_id: 'se', candidate_paras: [[3, 4, 170]] }, { id: 'a', source_id: 'sa', candidate_paras: [[2, 2, 150]] }])
  assert.deepEqual(r.dropped, { already_judged: 1, rights: 1, source_id_changed: 1, not_in_db: 1, other_source: 1 })
})

test('read — 결과 표 한 행: route 는 note · 통과 = 주문 띠 in·edge · 나머지는 닫힌 코드 · typed 는 note', async () => {
  const { readResultRow, routeOfNote } = await import('../_order.mjs')
  assert.equal(routeOfNote('route=P2 논문 · 거름'), 'P2')
  assert.equal(routeOfNote('거름만'), null)
  const order = { id: 'o1', band: 'top', type: 'order_choice', note: 'route=P2 논문' }
  const bands = [
    { exam_band: 'top', band_fit: 'in' }, { exam_band: 'top', band_fit: 'edge' }, { exam_band: 'top', band_fit: 'out' },
    { exam_band: 'hak2', band_fit: 'in' }, { exam_band: 'hak1', band_fit: 'edge' }, { exam_band: 'above', band_fit: 'out' },
  ]
  const { row } = readResultRow(order, { round: 1, passageSpans: 7, bands, typed: 1, group: 'g1' })
  assert.deepEqual(row, { order_id: 'o1', round: 1, route: 'P2', inserted: 7, passed: 2, reject_codes: { other: 2, band_too_easy: 2, band_too_hard: 1 }, note: 'group=g1 · typed=1/2 (order_choice)' })
  // 같은 입력 → 같은 행(멱등 upsert 의 열쇠 order_id · round)
  assert.deepEqual(readResultRow(order, { round: 1, passageSpans: 7, bands, typed: 1, group: 'g1' }).row, row)
  assert.deepEqual(readResultRow({ ...order, note: null }, { round: 1, passageSpans: 0, bands: [], typed: 0, group: 'g1' }), { row: null, why: 'no_route_in_note' })
})
