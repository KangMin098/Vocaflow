// scripts/source-genre/__tests__/band-fit-axes.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { applyAxes, cellAxes, MIN_SIDE } from '../_band-fit-axes.mjs'

const row = (band, vl, words = 160, ja = 3) => ({ band, vl_avg: vl, words, sent_mean: words / 10, hard_ratio: vl / 20, clauses_per_sent: 0.5, abstract_ratio: 0.1, judge_abstraction: ja, judge_inference: 2 })

test('맞은 글이 높고 벗어난 글이 아래로 몰리면 그 축은 올림 · 근거 강함', () => {
  const rows = [...Array.from({ length: 10 }, (_, i) => row('top', 4 + i * 0.05)), ...Array.from({ length: 10 }, (_, i) => row('hak2', 3 + i * 0.05))]
  const r = cellAxes(rows, 'top')
  assert.equal(r.side, 'under')
  assert.equal(r.axes.vl_avg.strong, true)
  assert.equal(r.axes.vl_avg.dir, 'up')
})

test('맞은 글 · 벗어난 글이 축에서 같으면 근거 없음(낱말 수 같음)', () => {
  const rows = [...Array.from({ length: 10 }, (_, i) => row('top', 4 + i * 0.05, 160)), ...Array.from({ length: 10 }, (_, i) => row('hak2', 3 + i * 0.05, 160))]
  assert.equal(cellAxes(rows, 'top').axes.words.strong, false)
})

test(`한쪽이 ${MIN_SIDE}편 미만이면 재지 않는다`, () => {
  const rows = [...Array.from({ length: 10 }, () => row('top', 4.5)), ...Array.from({ length: MIN_SIDE - 1 }, () => row('hak2', 3))]
  const r = cellAxes(rows, 'top')
  assert.equal(r.enough, false)
  assert.equal(Object.values(r.axes).some((v) => v.strong), false)
})

test('벗어난 글이 위아래로 흩어지면 방향을 못 정한다', () => {
  const rows = [...Array.from({ length: 10 }, () => row('hak2', 4)), ...Array.from({ length: 5 }, () => row('hak1', 3)), ...Array.from({ length: 5 }, () => row('top', 3))]
  const r = cellAxes(rows, 'hak2')
  assert.equal(r.side, 'mixed')
  assert.equal(r.axes.vl_avg.strong, false)
})

test('판정 축이 한쪽에 1~3편만 있으면 근거 약함', () => {
  const rows = [...Array.from({ length: 3 }, () => row('top', 4, 160, 5)), ...Array.from({ length: 7 }, () => row('top', 4, 160, 3)), ...Array.from({ length: 10 }, () => row('hak2', 4, 160, 3))]
  assert.equal(cellAxes(rows, 'top').axes.judge_abstraction.strong, false)
})

test('applyAxes — 근거 강한 축만 옮기고 나머지는 그대로', () => {
  const cell = { raise: ['judge_vocab'], lower: ['judge_abstraction', 'judge_inference'] }
  const res = { axes: { judge_abstraction: { strong: true, dir: 'up' }, judge_inference: { strong: false, dir: null }, sent_mean: { strong: true, dir: 'down' }, words: { strong: true, dir: 'up' } } }
  const out = applyAxes(cell, res)
  assert.deepEqual(out.raise, ['judge_vocab', 'judge_abstraction'])
  assert.deepEqual(out.lower, ['judge_inference', 'sent_mean'])
  assert.deepEqual(cell.lower, ['judge_abstraction', 'judge_inference'])
})
