// scripts/textbook/__tests__/lightfix.test.mjs — 「고치면 되는 지문」 고친 글 → 새 글 행 계획(S42)
import assert from 'node:assert/strict'
import test from 'node:test'

import { applyChanges, planLightfixArticle } from '../_lightfix.mjs'
import { sha256, stableUuid } from '../_newtext.mjs'

const passage = 'Old maps left blank spaces. A blank was an invitation to look. Modern maps fill every corner. The invitation quietly disappears, therefore travel feels smaller.'
const item = { key: sha256(passage), article_id: 'a-1', source_id: 'original:x', title: 'Maps', span_id: 's-1', ledger_id: 'l-1', rubric: '1.1', level: 'H2', passage, judgments: [{ review_id: 'r-1' }, { review_id: 'r-2' }] }
const change = { before: 'disappears, therefore travel', after: 'disappears, so travel', why_ko: '쉼표로 이은 therefore' }
const fixed = passage.replace(change.before, change.after)
const base = { item, batchId: 'b-1', reviserSession: 's42-fix-01', existingIds: new Set(), existingBodies: new Set() }

test('applyChanges — 앞 글자가 정확히 한 번일 때만 바꾼다', () => {
  assert.equal(applyChanges(passage, [change]), fixed)
  assert.equal(applyChanges(passage, [{ before: 'nowhere', after: 'x' }]), null)
  assert.equal(applyChanges(passage, [{ before: 'maps', after: 'x' }]), null) // Old maps · Modern maps 두 번
  assert.equal(applyChanges(passage, [{ before: '', after: 'x' }]), null)
})

test('고친 글 → 새 자체 작성 행 · 원래 글은 adapted_from_id 와 fixed_from 으로 가리킨다', () => {
  const { row, dropped } = planLightfixArticle({ ...base, fix: { key: item.key, unfixable: false, fixed_passage: fixed, changes: [change], note: '' } })
  assert.equal(dropped, undefined)
  assert.equal(row.source, 'original')
  assert.equal(row.source_id, 'original:fix-s-1')
  assert.equal(row.id, stableUuid('original:fix-s-1'))
  assert.equal(row.content, fixed)
  assert.equal(row.adapted_from_id, 'a-1')
  assert.equal(row.status, 'queued')
  assert.deepEqual(row.composed_spec.fixed_from, { article_id: 'a-1', source_id: 'original:x', ledger_id: 'l-1', span_id: 's-1', rubric: '1.1', passage_sha256: item.key, review_ids: ['r-1', 'r-2'] })
  assert.deepEqual(row.composed_spec.changes, [change])
})

test('거르는 것 — 고칠 수 없음 · 바꾼 것과 결과가 다름 · 바뀐 것 없음 · 문장 수 · 길이 · 같은 id', () => {
  const why = (fix, over = {}) => planLightfixArticle({ ...base, ...over, fix }).dropped?.why ?? []
  assert.deepEqual(why({ unfixable: true }), ['고칠 수 없음(고친 세션 판단)'])
  assert.deepEqual(why(undefined), ['고친 결과 없음'])
  assert.deepEqual(why({ fixed_passage: fixed + ' x', changes: [change] }), ['바꾼 것을 대어 만든 글과 고친 글이 다름'])
  assert.deepEqual(why({ fixed_passage: passage, changes: [] }), ['바뀐 것이 없음'])
  const split = { before: 'Modern maps fill every corner.', after: 'Modern maps fill corners. They fill every corner.' }
  assert.ok(why({ fixed_passage: applyChanges(passage, [split]), changes: [split] }).includes('문장 수가 달라짐'))
  const long = { before: 'Old maps left blank spaces.', after: 'Old maps, drawn by hand on fragile paper in many distant lands, left blank spaces.' }
  assert.ok(why({ fixed_passage: applyChanges(passage, [long]), changes: [long] }).some((w) => w.startsWith('낱말 수가 10% 넘게')))
  assert.deepEqual(why({ fixed_passage: fixed, changes: [change] }, { existingIds: new Set(['original:fix-s-1']) }), ['같은 source_id 가 이미 있음'])
})
