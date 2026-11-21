// scripts/textbook/__tests__/ledger-band.test.mjs — 원장 구간 시험 띠 적재 판단(S43)
import assert from 'node:assert/strict'
import test from 'node:test'

import { bandRowProblem, planBandRows } from '../_ledger-band.mjs'

const H = 'a'.repeat(64)
const row = (over = {}) => ({ article_id: 'a1', rubric_version: '1.1', span_index: 0, span_sha256: H, where: 'ledger', ruler_version: 'exam-band-2.1', exam_band: 'top', band_fit: 'edge', position: 'high', as_type: '주제', below_est: null, judge_detail: { model: 'claude-sonnet-5-5', reason_ko: '근거' }, numeric_band: 'top', band_distance: 0.9, ...over })
const find = (a, rb, i) => (a === 'a1' && rb === '1.1' && i === 0 ? { id: 's1', span_content_sha256: H } : null)

test('bandRowProblem — DB CHECK 와 같은 짝 규칙', () => {
  assert.equal(bandRowProblem(row()), null)
  assert.match(bandRowProblem(row({ exam_band: 'below', band_fit: 'out' })), /below_est/)
  assert.equal(bandRowProblem(row({ exam_band: 'below', band_fit: 'out', below_est: '중2' })), null)
  assert.match(bandRowProblem(row({ exam_band: 'above', band_fit: 'edge' })), /out 이 짝/)
  assert.match(bandRowProblem(row({ band_fit: 'out' })), /out 이 짝/)
  assert.match(bandRowProblem(row({ ruler_version: '2.1' })), /잣대/)
  assert.match(bandRowProblem(row({ judge_detail: { reason_ko: 'x' } })), /모델/)
})

test('planBandRows — 원장 · 판정 있음 · 해시 같음만 넣고 · 나머지는 이유별로 센다 · 다시 넣으면 0', () => {
  const rows = [row(), row({ where: 'collected-20261118' }), row({ exam_band: null, band_fit: null }), row({ article_id: 'zz' }), row({ span_sha256: 'b'.repeat(64) })]
  const existing = new Set()
  const a = planBandRows(rows, find, existing, '2026-11-18T05:03:00.000Z')
  assert.equal(a.insert.length, 1)
  assert.deepEqual(a.insert[0], { span_id: 's1', ruler_version: 'exam-band-2.1', span_content_sha256: H, exam_band: 'top', band_fit: 'edge', position: 'high', as_type: '주제', below_est: null, numeric_band: 'top', band_distance: 0.9, judge_model: 'claude-sonnet-5-5', judge_detail: { model: 'claude-sonnet-5-5', reason_ko: '근거' }, judged_at: '2026-11-18T05:03:00.000Z' })
  assert.deepEqual(a.skip, { '원장 밖(collected-20261118) — 원장에 들어간 뒤에': 1, '띠 판정 없음': 1, '원장 구간 없음': 1, '구간 해시가 지금 원장과 다름': 1 })
  const b = planBandRows([row()], find, existing, 'x')
  assert.equal(b.insert.length, 0)
  assert.deepEqual(b.skip, { '이미 있음': 1 })
})
