// scripts/lcp/sourcing/catalog/load.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeRow } from './load.mjs'

test('빈 주제 배열도 동일한 입력 재실행이면 변경 0이다', () => {
  const row = { source: 'hathitrust', source_id: '1', title: 'Book', author: null, subjects: [], curation_meta: { body_source: null } }
  assert.equal(mergeRow(row, row).kind, 'same')
})

test('비어 있는 열만 채우고 value·rights·work를 보존한 뒤 재실행은 변경 0이다', () => {
  const prev = { source: 'hathitrust', source_id: '1', title: 'Original', author: null, subjects: [], curation_meta: { value: { appeal: 'hook' }, rights: { verdict: 'hold' }, work: { primary: true } } }
  const next = { source: 'hathitrust', source_id: '1', title: 'New title', author: 'Author', subjects: ['Fiction'], curation_meta: { body_source: null } }
  const result = mergeRow(prev, next)
  assert.equal(result.kind, 'update')
  assert.equal(result.row.title, undefined)
  assert.deepEqual(result.row.curation_meta, { ...prev.curation_meta, body_source: null })
  assert.equal(mergeRow({ ...prev, ...result.row }, next).kind, 'same')
})
