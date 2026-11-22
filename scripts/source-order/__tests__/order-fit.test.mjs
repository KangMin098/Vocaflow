// scripts/source-order/__tests__/order-fit.test.mjs — W6 주문 규격 맞음 · 안 맞음 까닭
import assert from 'node:assert/strict'
import test from 'node:test'

import { readResultRow } from '../_order.mjs'
import { specForOrder, spanFit, STRUCTURE_CODES, structureRowProblem } from '../_order-fit.mjs'

const specRows = [
  { band: 'top', item_type: 'order_choice', structure_req: ['first_sentence_cue', 'unique_order_cue'], genre_mix: { n: 40, cells: [{ mode: 'exposition', register: 'academic', share: 0.6 }, { mode: 'argument', register: 'essay', share: 0.38 }, { mode: 'narrative', register: 'story', share: 0.02 }] } },
  { band: 'top', item_type: 'order_choice', structure_req: ['first_sentence_cue'], genre_mix: null },
  { band: 'hak1', item_type: 'order_choice', structure_req: ['letter_notice'], genre_mix: null },
]
const order = { id: 'o1', band: 'top', type: 'order_choice', note: 'route=P2 논문' }
const IN = { exam_band: 'top', band_fit: 'in' }

test('닫힌 구조 코드 14 · 규격은 같은 띠 × 유형 합(드문 갈래 칸은 뺌)', () => {
  assert.equal(STRUCTURE_CODES.length, 14)
  const s = specForOrder(specRows, 'top', 'order_choice')
  assert.deepEqual(s.structure_req, ['first_sentence_cue', 'unique_order_cue'])
  assert.deepEqual([...s.genre_cells].sort(), ['argument|essay', 'exposition|academic'])
  assert.equal(specForOrder(specRows, 'hak2', 'order_choice'), null)
})

test('spanFit — 띠 → 갈래 → 구조 차례로 까닭 하나 · 판정 없음은 까닭이 아니라 unjudged', () => {
  const s = specForOrder(specRows, 'top', 'order_choice')
  const ok = { band: IN, mode: 'exposition', register: 'academic', structure: { missing: [] } }
  assert.deepEqual(spanFit(order, s, ok), { pass: true, code: null, unjudged: [] })
  assert.equal(spanFit(order, s, { ...ok, band: { exam_band: 'hak2', band_fit: 'in' } }).code, 'band_too_easy')
  assert.equal(spanFit(order, s, { ...ok, band: { exam_band: 'above', band_fit: 'out' } }).code, 'band_too_hard')
  assert.equal(spanFit(order, s, { ...ok, register: 'story', mode: 'narrative' }).code, 'genre_mismatch')
  assert.equal(spanFit(order, s, { ...ok, structure: { missing: ['unique_order_cue'] } }).code, 'structure_missing')
  // 갈래 · 구조 둘 다 어긋나면 갈래 하나만
  assert.equal(spanFit(order, s, { ...ok, register: 'news', structure: { missing: ['first_sentence_cue'] } }).code, 'genre_mismatch')
  assert.deepEqual(spanFit(order, s, { ...ok, register: null, structure: null }), { pass: true, code: null, unjudged: ['genre', 'structure'] })
  assert.deepEqual(spanFit(order, null, ok).unjudged, ['genre'])
})

test('readResultRow + fitOf — 03d7b665 dry-run 꼴(띠 통과 51 · 갈래 3 어긋남 · 구조 판정 없음)', () => {
  const s = specForOrder(specRows, 'top', 'order_choice')
  const bands = [...Array(51)].map(() => IN).concat([...Array(14)].map(() => ({ exam_band: 'hak2', band_fit: 'in' })), [...Array(21)].map(() => ({ exam_band: 'above', band_fit: 'out' })))
  const fitOf = bands.map((_, i) => ({ mode: 'exposition', register: i < 3 ? 'news' : i < 40 ? 'academic' : null, structure: null }))
  const { row } = readResultRow(order, { round: 1, passageSpans: 86, bands, typed: 1, group: 'g', spec: s, fitOf })
  assert.equal(row.passed, 51)
  assert.deepEqual(row.reject_codes, { genre_mismatch: 3, band_too_easy: 14, band_too_hard: 21 })
  assert.equal(row.note, 'group=g · typed=1/51 (order_choice) · fit=48/51 · genre?=11 · struct?=51')
  assert.match(row.note, /typed=1\/51/) // admin_source_route_typed 가 읽는 꼴 유지
  // fitOf 없으면 예전 행 그대로(멱등 · 이미 넣은 행과 같음)
  assert.equal(readResultRow(order, { round: 1, passageSpans: 86, bands, typed: 1, group: 'g' }).row.note, 'group=g · typed=1/51 (order_choice)')
})

test('structureRowProblem — 닫힌 코드 · 모두 답함 · 해시 · 유형', () => {
  const SHA = 'a'.repeat(64)
  const want = new Map([['s1', { sha: SHA, item_type: 'order_choice', codes: ['first_sentence_cue', 'unique_order_cue'] }]])
  const cur = new Map([['s1', SHA]])
  const row = { item_id: 's1', item_type: 'order_choice', met: ['first_sentence_cue'], missing: ['unique_order_cue'], unsure: [], reason_ko: '문단 2 첫 문장에 앞 단서 없음' }
  assert.equal(structureRowProblem(row, want, cur), null)
  assert.equal(structureRowProblem({ ...row, missing: [] }, want, cur), 'code_unanswered')
  assert.equal(structureRowProblem({ ...row, unsure: ['made_up'] }, want, cur), 'bad_code')
  assert.equal(structureRowProblem({ ...row, unsure: ['first_sentence_cue'] }, want, cur), 'code_twice')
  assert.equal(structureRowProblem(row, want, new Map([['s1', 'b'.repeat(64)]])), 'sha_changed')
  assert.equal(structureRowProblem({ ...row, item_type: 'insert' }, want, cur), 'type_changed')
  assert.equal(structureRowProblem({ ...row, reason_ko: '짧음' }, want, cur), 'reason_short')
})
