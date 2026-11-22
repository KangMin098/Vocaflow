// scripts/source-genre/__tests__/register.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { populationProblem, rankOf, registerRowProblem } from '../_register.mjs'

const H = 'a'.repeat(64), H2 = 'b'.repeat(64)

test('모집단 조건', () => {
  const ok = { band: { span_content_sha256: H }, span: { passage: true, span_content_sha256: H }, ledger: { decision: 'use' }, article: { copyright_safe_in_kr: true, license_class: 'cc_by' } }
  assert.equal(populationProblem(ok), null)
  assert.equal(populationProblem({ ...ok, band: { span_content_sha256: H2 } }), 'hash_mismatch')
  assert.equal(populationProblem({ ...ok, span: { ...ok.span, passage: false } }), 'not_passage')
  assert.equal(populationProblem({ ...ok, ledger: { decision: 'exclude' } }), 'decision')
  assert.equal(populationProblem({ ...ok, article: { ...ok.article, display_only: true } }), 'rights')
  assert.equal(populationProblem({ ...ok, article: { ...ok.article, license_class: 'all_rights' } }), 'rights')
})

test('고정 순서는 seed 마다 같다', () => {
  assert.equal(rankOf('s', 'x'), rankOf('s', 'x'))
  assert.notEqual(rankOf('s', 'x'), rankOf('t', 'x'))
})

test('판정 줄 검사 — 해시 일치만', () => {
  const want = new Map([['s1', H]])
  const cur = new Map([['s1', H]])
  const row = { item_id: 's1', register: 'essay', reason_ko: '1인칭 교양 글' }
  assert.equal(registerRowProblem(row, want, cur), null)
  assert.equal(registerRowProblem({ ...row, item_id: 's9' }, want, cur), 'not_in_chunk')
  assert.equal(registerRowProblem({ ...row, register: 'poem' }, want, cur), 'bad_register')
  assert.equal(registerRowProblem({ ...row, register: '' }, want, cur), 'empty_register')
  assert.equal(registerRowProblem({ ...row, reason_ko: 'essay' }, want, cur), 'no_korean_reason')
  assert.equal(registerRowProblem(row, want, new Map([['s1', H2]])), 'hash_changed')
  assert.equal(registerRowProblem(row, want, new Map()), 'span_gone')
})
