// scripts/textbook/__tests__/newtext.test.mjs — 새 지문(작업 E) → library_articles 행 계획(S39 · 미리보기 규칙)
import assert from 'node:assert/strict'
import test from 'node:test'

import { NEWTEXT_BLOCKING_ACTION, newtextSourceId, planNewtextArticle, sha256, stableUuid } from '../_newtext.mjs'

const text = 'One two three four. Five six seven eight. Nine ten eleven twelve. Thirteen fourteen fifteen sixteen.'
const doc = (over = {}) => ({
  article: { slot_id: 'B1-H2-07', title: 'A Title', text, target_type: 'gist', structure: 'claim_evidence', validation_status: 'AUTOMATED_PASS_REVIEW_PENDING', review_flags: [], metrics: { word_count: 16, vocabulary: { mean_v: 2.9 } }, ...over },
  provenance: { run: 'batch1-run', chunk: 'chunk-0001', rubric: 'E2' },
})
const judged = (over = {}) => ({ slot_id: 'B1-H2-07', target_level: 'H2', judged_level: 'H2', level_gap: 0, text_sha256: sha256(text), judgment: { decision: 'use' }, ...over })
const base = { group: 'batch1', batchId: stableUuid('batch|batch1'), rubric: '1.1', mode: 'blinded', existingIds: new Set(), existingBodies: new Set() }

test('stableUuid — UUID 꼴 · 같은 씨앗은 같은 id · 다른 씨앗은 다른 id', () => {
  const a = stableUuid('x')
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.equal(stableUuid('x'), a)
  assert.notEqual(stableUuid('y'), a)
})

test('통과한 글 → 자체 작성 행(제약: compose_batch_id · composed_spec) · 겨냥 유형 → 은행 유형 · 기준 범위 어림', () => {
  const { row, dropped } = planNewtextArticle({ ...base, doc: doc(), judged: judged() })
  assert.equal(dropped, undefined)
  const r = row.library_article
  assert.equal(r.source, 'original')
  assert.equal(r.source_id, newtextSourceId('batch1', 'B1-H2-07'))
  assert.equal(r.id, stableUuid(r.source_id))
  assert.equal(r.compose_batch_id, base.batchId)
  assert.equal(r.composed_spec.slot_id, 'B1-H2-07')
  assert.equal(r.composed_spec.reread.judged_level, 'H2')
  assert.equal(r.license_class, 'cc0')
  assert.equal(r.status, 'queued')
  assert.equal(row.estimate.bank_type, 'main_point')
  assert.deepEqual(row.estimate.basis, [{ basis: 'g2', in_range: true }])
})

test('거르는 것 — 판정 use 아님 · 판정 없음 · 되읽기 본문과 다름 · 직접 검수 깃발 · 같은 id · 같은 본문(이유를 남긴다)', () => {
  const why = (p) => planNewtextArticle({ ...base, ...p }).dropped?.why ?? []
  assert.deepEqual(why({ doc: doc(), judged: judged({ judgment: { decision: 'adapt' } }) }), ['되읽기 판정 adapt'])
  assert.deepEqual(why({ doc: doc(), judged: undefined }), ['되읽기 판정 없음'])
  assert.deepEqual(why({ doc: doc(), judged: judged({ text_sha256: sha256('other') }) }), ['되읽기한 본문과 지금 본문이 다름'])
  assert.deepEqual(why({ doc: doc({ review_flags: [{ kind: 'possible_proper_name', action: NEWTEXT_BLOCKING_ACTION }, { kind: 'low_sentence_length_variety', action: 'Editorial review, not rejection' }] }), judged: judged() }), ['직접 검수 전 사용 금지(possible_proper_name)'])
  assert.deepEqual(why({ doc: doc(), judged: judged(), existingIds: new Set([newtextSourceId('batch1', 'B1-H2-07')]) }), ['같은 source_id 가 이미 있음'])
  assert.deepEqual(why({ doc: doc(), judged: judged(), existingBodies: new Set([sha256(text)]) }), ['본문이 기존 자체 작성 글과 같음'])
})

test('순서 유형은 원장 길이 받지 않는다 · 중학 수준은 은행 기준 어림이 비어 있다(결정 필요)', () => {
  const o = planNewtextArticle({ ...base, doc: doc({ target_type: 'order' }), judged: judged() }).row
  assert.deepEqual([o.estimate.bank_type, o.estimate.ledger_type_ok], ['order', false])
  const m = planNewtextArticle({ ...base, doc: doc(), judged: judged({ judged_level: 'M2', target_level: 'M2' }) }).row
  assert.deepEqual(m.estimate.basis, [])
})
