// scripts/source-fit/__tests__/fit.test.mjs — 적합 표시 드레인의 순수 판단
import assert from 'node:assert/strict'
import test from 'node:test'

import { fitRowProblem, orderCandidates, chunkList } from '../_fit.mjs'

const H = 'a'.repeat(64)
const text = 'Silence is not empty. It is, as one writer put it, “the loudest answer” we can give.'
const ctx = { type: 'implication', current: new Map([['s1', { sha: H, text }]]) }
const row = (over = {}) => ({ span_id: 's1', span_content_sha256: H, fits: 'yes', reason_ko: '비유 표현이 글의 요지를 함축한다', anchor_en: '"the loudest answer"', ...over })

test('fitRowProblem — 통과 · 굽은 따옴표와 공백 차이는 같은 표현으로 본다', () => {
  assert.equal(fitRowProblem(row(), ctx), null)
  assert.equal(fitRowProblem(row({ anchor_en: 'the  loudest\nanswer' }), ctx), null)
})

test('fitRowProblem — 건너뛸 줄', () => {
  assert.equal(fitRowProblem(row({ reason_ko: '  ' }), ctx), 'empty_reason')
  assert.equal(fitRowProblem(row({ reason_ko: 'fits well' }), ctx), 'reason_not_korean')
  assert.equal(fitRowProblem(row({ anchor_en: 'the quietest answer' }), ctx), 'anchor_not_in_text')
  assert.equal(fitRowProblem(row({ anchor_en: null }), ctx), 'anchor_missing')
  assert.equal(fitRowProblem(row({ span_content_sha256: 'b'.repeat(64) }), ctx), 'sha_mismatch')
  assert.equal(fitRowProblem(row({ span_id: 'x' }), ctx), 'unknown_span')
  assert.equal(fitRowProblem(row({ fits: 'maybe' }), ctx), 'bad_fits')
  assert.equal(fitRowProblem(row(), { ...ctx, type: 'nope' }), 'bad_type')
})

test('fitRowProblem — no · unsure 는 anchor 없어도 된다', () => {
  assert.equal(fitRowProblem(row({ fits: 'no', anchor_en: null }), ctx), null)
  assert.equal(fitRowProblem(row({ fits: 'unsure', anchor_en: '' }), ctx), null)
})

test('orderCandidates — as_type 먼저, 나머지는 품질 높은 순, 같으면 id 차례', () => {
  const got = orderCandidates([
    { span_id: 'c', as_type: '주제', quality: 5 },
    { span_id: 'b', as_type: '함축', quality: 3 },
    { span_id: 'a', as_type: '요지', quality: 5 },
    { span_id: 'd', as_type: '함축', quality: 4 },
  ], 'implication').map((c) => c.span_id)
  assert.deepEqual(got, ['d', 'b', 'a', 'c'])
})

test('chunkList — 20개씩', () => {
  assert.deepEqual(chunkList([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]])
})
