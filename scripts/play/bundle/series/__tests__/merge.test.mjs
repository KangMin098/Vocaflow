// scripts/play/bundle/series/__tests__/merge.test.mjs
// node --test scripts/play/bundle/series/__tests__/merge.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { mergeJudges, parseJudge } from '../merge.mjs'

const proposals = { proposals: [
  { series_id: 'hero:x', kind: 'hero', name: 'X', members: [{ book_id: 'a', bundle_id: 'A', title: 'a' }, { book_id: 'b', bundle_id: 'B', title: 'b' }, { book_id: 'c', bundle_id: 'C', title: 'c' }] },
  { series_id: 'author:y', kind: 'author', name: 'Y', members: [{ book_id: 'd', bundle_id: 'D', title: 'd' }, { book_id: 'e', bundle_id: 'E', title: 'e' }] },
] }
const sha = new Map(['A', 'B', 'C', 'D', 'E'].map((k) => [k, `sha-${k}`]))
const judge = (model, series) => ({ schema: 'vocaflow/play-series-judgement@1', judge_model: model, judged_at: '2026-12-21T00:00:00Z', series })
const acc = (id, members) => ({ series_id: id, verdict: 'accept', members })

test('같은 판정만 남긴다 — 책·차례가 같아야', () => {
  const a = judge('m1', [acc('hero:x', [{ book_id: 'a', keep: true, order: 1 }, { book_id: 'b', keep: true, order: 2 }, { book_id: 'c', keep: false, order: null }]), acc('author:y', [{ book_id: 'd', keep: true, order: 1 }, { book_id: 'e', keep: true, order: 2 }])])
  const b = judge('m2', [acc('hero:x', [{ book_id: 'a', keep: true, order: 1 }, { book_id: 'b', keep: true, order: 2 }, { book_id: 'c', keep: false, order: null }]), acc('author:y', [{ book_id: 'd', keep: true, order: 2 }, { book_id: 'e', keep: true, order: 1 }])])
  const r = mergeJudges(proposals, a, b, sha)
  assert.deepEqual(r.agreed.map((x) => x.series_id), ['hero:x'])
  assert.equal(r.rows.length, 2)
  assert.equal(r.rows[0].series.judged.length, 2)
  assert.equal(r.rows[0].elements_sha256_before, 'sha-A')
  assert.deepEqual(r.disagreed[0], { series_id: 'author:y', why: ['membership_or_order_differs'] })
})

test('reject·빠진 책·빈칸 차례는 불일치', () => {
  const a = judge('m1', [{ series_id: 'hero:x', verdict: 'reject', members: [] }, acc('author:y', [{ book_id: 'd', keep: true, order: 1 }])])
  const b = judge('m2', [acc('hero:x', [{ book_id: 'a', keep: true, order: 1 }, { book_id: 'b', keep: true, order: 3 }, { book_id: 'c', keep: false }]), acc('author:y', [{ book_id: 'd', keep: true, order: 1 }, { book_id: 'e', keep: true, order: 2 }])])
  const r = mergeJudges(proposals, a, b, sha)
  assert.equal(r.rows.length, 0)
  assert.equal(r.disagreed.length, 2)
})

test('같은 모델 두 판정은 거부', () => {
  assert.throws(() => mergeJudges(proposals, judge('m1', []), judge('m1', []), sha))
})

test('parseJudge — 울타리 허용, 모양 검사', () => {
  assert.equal(parseJudge('```json\n' + JSON.stringify(judge('m', [])) + '\n```').judge_model, 'm')
  assert.throws(() => parseJudge('{"series":[]}'))
})
