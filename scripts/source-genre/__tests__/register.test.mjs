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

test('재판정 반영 — 다르면 교체 · 같으면 run 만 · 해시 바뀌면 건너뜀', async () => {
  const { rejudgePatch } = await import('../_register.mjs')
  const now = { span_id: 's1', span_content_sha256: H, register: 'essay', reason_ko: '옛 근거', run_id: 'genre-order-x' }
  const j = { item_id: 's1', register: 'academic', reason_ko: ' 비인칭 설명 ' }
  assert.deepEqual(rejudgePatch(now, j, H, 'rj'), { kind: 'changed', patch: { register: 'academic', reason_ko: '[이전 essay] 비인칭 설명', run_id: 'rj' } })
  assert.deepEqual(rejudgePatch(now, { ...j, register: 'essay' }, H, 'rj'), { kind: 'same', patch: { run_id: 'rj' } })
  assert.deepEqual(rejudgePatch(now, j, H2, 'rj'), { skip: 'row_hash_changed' })
  assert.deepEqual(rejudgePatch({ ...now, run_id: 'rj' }, j, H, 'rj'), { skip: 'already_rejudged' })
  assert.deepEqual(rejudgePatch(undefined, j, H, 'rj'), { skip: 'row_gone' })
})
