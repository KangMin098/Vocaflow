// scripts/source-genre/__tests__/attach-genre.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { decideSpan, typeOf } from '../_attach-genre.mjs'

const SHA = 'a'.repeat(64)
const span = (over = {}) => ({ id: 's1', passage: true, genre: 'expository', span_content_sha256: SHA, ...over })

test('typeOf — P4R slot > target_type > bank_type', () => {
  assert.equal(typeOf({ slot: { item_type: 'mood' }, target_type: 'insertion' }, 'purpose'), 'mood')
  assert.equal(typeOf({ target_type: 'insertion' }, 'purpose'), 'insertion')
  assert.equal(typeOf({}, 'purpose'), 'purpose')
  assert.equal(typeOf({}), null)
})

test('이미 있는 해시 → 건너뜀 · 해시가 다르면 다시 정함', () => {
  assert.deepEqual(decideSpan(span(), { haveSha: SHA, spec: { target_type: 'purpose' } }), { action: 'skip', reason: 'already' })
  assert.equal(decideSpan(span(), { haveSha: 'b'.repeat(64), spec: { target_type: 'purpose' } }).action, 'decided')
})

test('구간 아님 → 건너뜀', () => {
  assert.deepEqual(decideSpan(span({ passage: false }), { spec: { target_type: 'purpose' } }), { action: 'skip', reason: 'not_passage' })
})

test('① 유형 규칙 — 목적 notice · 심경 · 장문 story (1.1 genre 보다 먼저)', () => {
  const p = decideSpan(span({ genre: 'news_report' }), { spec: { target_type: 'purpose' } })
  assert.equal(p.register, 'notice')
  assert.equal(p.rule, 'type')
  assert.match(p.reason_ko, /목적/)
  assert.equal(decideSpan(span(), { bankType: 'mood' }).register, 'story')
  assert.equal(decideSpan(span(), { bankType: 'refer' }).register, 'story')
  assert.equal(decideSpan(span(), { spec: { slot: { item_type: 'long_reference' } } }).register, 'story')
})

test('② 1.1 genre 대응 — 유형 규칙이 없을 때', () => {
  const n = decideSpan(span({ genre: 'news_report' }), { spec: { target_type: 'insertion' } })
  assert.deepEqual([n.register, n.rule], ['news', 'genre_1_1'])
  assert.equal(decideSpan(span({ genre: 'research_report' }), {}).register, 'academic')
  assert.equal(decideSpan(span({ genre: 'letter_notice' }), {}).register, 'notice')
})

test('③ 씨앗 카드 값 — 설명 · 논증이라도 카드 register 가 있으면', () => {
  const c = decideSpan(span({ genre: 'argumentative' }), { spec: { slot: { item_type: 'order_choice' } }, cardRegister: 'essay' })
  assert.deepEqual([c.register, c.rule], ['essay', 'seed_card'])
  assert.equal(decideSpan(span(), { cardRegister: 'not-a-register' }).action, 'judge')
})

test('④ 판정 청크 — 설명 · 논증 · 단서 없음 · 같은 run 청크에 이미 냈으면 건너뜀', () => {
  assert.deepEqual(decideSpan(span(), { spec: { target_type: 'insertion' } }), { action: 'judge' })
  assert.deepEqual(decideSpan(span({ genre: 'argumentative' }), { bankType: 'order' }), { action: 'judge' })
  assert.deepEqual(decideSpan(span(), { inChunk: true }), { action: 'skip', reason: 'already_in_chunk' })
  // 규칙으로 정해지는 구간은 청크에 냈어도 정한다(청크보다 규칙이 먼저)
  assert.equal(decideSpan(span(), { bankType: 'purpose', inChunk: true }).action, 'decided')
})

test('W6 구조 요건 — 유형 요건 합집합 · 낼 구간만', async () => {
  const { structureCodesFor, structureReqByType } = await import('../_attach-genre.mjs')
  const req = structureReqByType([
    { item_type: 'order_choice', structure_req: ['unique_order_cue', 'first_sentence_cue'] },
    { item_type: 'order_choice', structure_req: ['first_sentence_cue'] },
    { item_type: 'topic', structure_req: [] },
  ])
  assert.deepEqual([...req], [['order_choice', ['first_sentence_cue', 'unique_order_cue']]])
  assert.deepEqual(structureCodesFor(span(), 'order_choice', req), ['first_sentence_cue', 'unique_order_cue'])
  assert.equal(structureCodesFor(span(), 'topic', req), null)
  assert.equal(structureCodesFor(span({ passage: false }), 'order_choice', req), null)
  assert.equal(structureCodesFor(span(), 'order_choice', req, { haveSha: SHA }), null)
  assert.equal(structureCodesFor(span(), 'order_choice', req, { inChunk: true }), null)
})
