// scripts/play/bundle/word-count/__tests__/apply.test.mjs
// node --test scripts/play/bundle/word-count/__tests__/apply.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { bundleSha256, judgeRow } from '../apply.mjs'

const base = { schema: 'vocaflow/play-book-bundle@1', words: ['cat'], level: 2, story: { source: 'original' } }
const sha = bundleSha256(base)
const planRow = { bundle_id: 'b1', elements_sha256_before: sha, word_count: 12, word_count_basis: { method: 'pages@1', pages: 3, excluded: [], counts: [12, 12], counted_at: '2026-12-21T00:00:00Z' } }

test('카탈로그 칸을 더해도 해시가 그대로다(키 순서 무관)', () => {
  assert.equal(bundleSha256({ level: 2, story: { source: 'original' }, words: ['cat'], schema: base.schema, word_count: 5, series: { id: 'x' } }), sha)
})

test('word_count 더하기 — 다른 칸은 그대로', () => {
  const j = judgeRow({ elements: base, elements_sha256: sha }, planRow, 'word_count', false)
  assert.equal(j.action, 'write')
  assert.equal(j.next.word_count, 12)
  assert.deepEqual(j.next.words, ['cat'])
})

test('저장 해시가 계획과 다르면 건너뛴다', () => {
  const changed = { ...base, words: ['dog'] }
  assert.equal(judgeRow({ elements: changed, elements_sha256: bundleSha256(changed) }, planRow, 'word_count', false).reason, 'sha_changed_since_plan')
  assert.equal(judgeRow({ elements: base, elements_sha256: 'x' }, planRow, 'word_count', false).reason, 'stored_sha_mismatch')
})

test('이미 같은 값이면 unchanged, 다른 값이면 건너뜀', () => {
  const set = { ...base, word_count: 12, word_count_basis: { ...planRow.word_count_basis } }
  assert.equal(judgeRow({ elements: set, elements_sha256: sha }, planRow, 'word_count', false).action, 'unchanged')
  assert.equal(judgeRow({ elements: { ...base, word_count: 9 }, elements_sha256: sha }, planRow, 'word_count', false).reason, 'other_value_present')
})

test('rollback — 계획 값과 같을 때만 뺀다', () => {
  const set = { ...base, word_count: 12, word_count_basis: { ...planRow.word_count_basis } }
  const j = judgeRow({ elements: set, elements_sha256: sha }, planRow, 'word_count', true)
  assert.equal(j.action, 'write')
  assert.equal('word_count' in j.next, false)
  assert.equal(judgeRow({ elements: { ...base, word_count: 9 }, elements_sha256: sha }, planRow, 'word_count', true).reason, 'value_differs_from_plan')
  assert.equal(judgeRow({ elements: base, elements_sha256: sha }, planRow, 'word_count', true).action, 'unchanged')
})

test('series 모드', () => {
  const pr = { bundle_id: 'b1', elements_sha256_before: sha, series: { id: 'hero:gappu', kind: 'hero', order: 1, name: 'Gappu', judged: [{ model: 'a', at: 't' }, { model: 'b', at: 't' }] } }
  const j = judgeRow({ elements: { ...base, word_count: 3 }, elements_sha256: sha }, pr, 'series', false)
  assert.equal(j.action, 'write')
  assert.equal(j.next.series.id, 'hero:gappu')
  assert.equal(j.next.word_count, 3)
})
