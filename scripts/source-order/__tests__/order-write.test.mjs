// scripts/source-order/__tests__/order-write.test.mjs — 집필 다리의 순수 판단
import assert from 'node:assert/strict'
import test from 'node:test'

import { articleErrors, assessOrder, buildWriteChunk, sha256 } from '../_order-write.mjs'

const req = { order_id: 'abc', group: 'order-abc', band: 'hak2', level: 'H2', target_type: 'order_choice', count: 3 }

test('조각 — 자리 count 개 · 정답 돌림 · 수준 낱말 수', () => {
  const c = buildWriteChunk(req)
  assert.equal(c.slots.length, 3)
  assert.deepEqual(c.slots.map((s) => s.assigned_answer), ['A-C-B', 'B-A-C', 'B-C-A'])
  assert.deepEqual(c.rules.words, [150, 190])
  assert.throws(() => buildWriteChunk({ ...req, target_type: 'implication' }), /규칙이 없다/)
  assert.deepEqual(buildWriteChunk({ ...req, target_type: 'insert' }).slots.map((s) => s.assigned_answer), [3, 5, 2])
  assert.throws(() => buildWriteChunk({ ...req, count: 0 }))
})

const sent = (w, n) => `${w} ${'word '.repeat(n - 2).trim()} end.`
function goodArticle(slot) {
  const opens = { 2: 'At first', 5: 'The result', 8: 'Later on' }
  const s = Array.from({ length: 10 }, (_, i) => sent(opens[i + 1] ?? 'Plain', 17))
  const labels = slot.assigned_answer.split('-')
  return {
    slot_id: slot.slot_id, text: s.join(' '),
    order_plan: { answer: slot.assigned_answer, intro: [1], segments: [[2, 3, 4], [5, 6, 7], [8, 9, 10]], labels,
      cues: [{ segment: 1, sentence: 2, word: 'At first', link: 'example', points_back_to: 'x' }, { segment: 2, sentence: 5, word: 'The result', link: 'cause', points_back_to: 'y' }, { segment: 3, sentence: 8, word: 'Later on', link: 'time', points_back_to: 'z' }] },
  }
}

test('주문 꼴 검사 — 맞는 글은 오류 0 · 낱말 · 라벨 어긋남은 잡는다', () => {
  const slot = buildWriteChunk(req).slots[0]
  const a = goodArticle(slot)
  assert.deepEqual(articleErrors(a, slot), [])
  assert.ok(articleErrors({ ...a, text: 'Short. Text.' }, slot).some((e) => e.startsWith('낱말')))
  assert.ok(articleErrors({ ...a, order_plan: { ...a.order_plan, labels: ['A', 'B', 'C'] } }, slot).some((e) => e.includes('정답')))
})

test('결과 — 되읽기 낡음 · drop · 글 없음은 탈락, 나머지 통과', () => {
  const c = buildWriteChunk(req)
  const arts = new Map(c.slots.map((s) => [s.slot_id, goodArticle(s)]))
  // 겹침을 피하려고 본문을 조금씩 다르게
  let k = 0
  for (const a of arts.values()) a.text = a.text.replace(/word/g, () => `w${k++}`)
  arts.set(c.slots[2].slot_id, null)
  const j = { results: [
    { slot_id: c.slots[0].slot_id, text_sha256: sha256(arts.get(c.slots[0].slot_id).text), level_gap: 0, judgment: { decision: 'use' } },
    { slot_id: c.slots[1].slot_id, text_sha256: sha256(arts.get(c.slots[1].slot_id).text), level_gap: 0, judgment: { decision: 'drop', reason_ko: '흐름' } },
  ] }
  const r = assessOrder(c, arts, j)
  assert.equal(r.planned, 3)
  assert.equal(r.passed, 1)
  assert.deepEqual(r.failures.map((f) => f.id), [c.slots[1].slot_id, c.slots[2].slot_id])
  assert.equal(assessOrder(c, arts, null).passed, 0)
})

test('판정자 조각 — 정답 · 설계 칸이 없다', async () => {
  const { buildJudgeChunk } = await import('../_order-write.mjs')
  const j = JSON.stringify(buildJudgeChunk(buildWriteChunk(req, { example: { id: 'x', target_requirement: 'r', order_plan: { answer: 'C-A-B' } } })))
  assert.ok(!/assigned_answer|order_plan|C-A-B|A-C-B|target_requirement/.test(j))
})

test('단서는 블록 첫 문장 안이면 된다(문장 중간 for instance 허용) · 없으면 잡는다', () => {
  const slot = buildWriteChunk(req).slots[0]
  const a = goodArticle(slot)
  const mid = { ...a, order_plan: { ...a.order_plan, cues: a.order_plan.cues.map((c) => (c.segment === 1 ? { ...c, word: 'word word' } : c)) } }
  assert.ok(!articleErrors(mid, slot).some((e) => e.startsWith('단서')))
  const gone = { ...a, order_plan: { ...a.order_plan, cues: a.order_plan.cues.map((c) => (c.segment === 1 ? { ...c, word: 'for instance' } : c)) } }
  assert.ok(articleErrors(gone, slot).some((e) => e.startsWith('단서')))
})

test('넣기 꼴 검사 — 정답 자리 · 단서 위치', async () => {
  const { insertPlanErrors, bankInsertGaps } = await import('../_order-write.mjs')
  const sents = Array.from({ length: 10 }, (_, i) => `Sentence ${i + 1} plain words here.`)
  sents[3] = 'Because of this shift, sentence four moves on.'
  sents[4] = 'Yet sentence five follows.'
  const plan = { answer: 3, given_sentence: 4, gaps: [2, 3, 5, 6, 7], cue: { word: 'this shift', refers_to: 3 }, forward: { word: 'Yet' } }
  assert.deepEqual(insertPlanErrors(plan, 3, sents), [])
  assert.deepEqual(bankInsertGaps(6), [2, 3, 4, 5, 7])
  assert.ok(insertPlanErrors({ ...plan, gaps: [3, 5, 7, 9, 11] }, 3, sents).some((x) => x.includes('은행 자리')))
  assert.ok(insertPlanErrors({ ...plan, given_sentence: 7 }, 3, sents).some((x) => x.includes('2..6')))
  assert.ok(insertPlanErrors({ ...plan, cue: { word: 'nowhere', refers_to: 3 } }, 3, sents).some((x) => x.includes('단서')))
})

test('심경 · 목적 꼴 검사', async () => {
  const { moodPlanErrors, purposePlanErrors, buildWriteChunk: b } = await import('../_order-write.mjs')
  const c = b({ ...req, target_type: 'mood' })
  assert.deepEqual(c.slots[0].bounds.sentences, [8, 12])
  assert.equal(c.slots[0].assigned_answer, null)
  const plan = { before: 'nervous', after: 'relieved', turn_sentence: 5, before_evidence: [2, 3], after_evidence: [7, 9] }
  assert.deepEqual(moodPlanErrors(plan, 'My hands shook.', 10), [])
  assert.ok(moodPlanErrors(plan, 'I was so nervous.', 10).some((x) => x.includes('감정어')))
  assert.deepEqual(purposePlanErrors({ purpose: 'request', purpose_sentence: 6, background_sentences: [2, 3] }, 9), [])
  assert.ok(purposePlanErrors({ purpose: 'request', purpose_sentence: 9, background_sentences: [2] }, 9).length > 0)
})

test('결과 — 목적 되읽기가 다른 목적이면 탈락', () => {
  const c = buildWriteChunk({ ...req, target_type: 'purpose', count: 1 })
  const slot = c.slots[0]
  const text = Array.from({ length: 8 }, (_, i) => `Sentence number ${i + 1} has some ordinary words in it for the letter body here today.`).join(' ')
  const a = { slot_id: slot.slot_id, text, purpose_plan: { purpose: 'request', purpose_sentence: 5, background_sentences: [2, 3] } }
  const judge = { results: [{ slot_id: slot.slot_id, text_sha256: sha256(text), level_gap: 0, judgment: { decision: 'use', purpose_unique: true, chosen_purpose: 'thanks' } }] }
  const r = assessOrder(c, new Map([[slot.slot_id, a]]), judge)
  assert.ok(r.failures[0].reasons.some((x) => x.includes('다른 목적')))
})

test('지칭 꼴 검사 — 같은 성 · 다른 인물 하나 · 1인칭 없음', async () => {
  const { referPlanErrors } = await import('../_order-write.mjs')
  const sents = ['The coach met the swimmer at the pool.', 'She checked the clock.', 'She dove in.', 'Her time was slow.', 'She frowned at the board.', 'Then she smiled.']
  const plan = { characters: { A: 'coach', B: 'swimmer' }, answer: 'b', pronouns: [
    { label: 'a', sentence: 2, word: 'She', refers_to: 'A' }, { label: 'b', sentence: 3, word: 'She', refers_to: 'B' },
    { label: 'c', sentence: 4, word: 'Her', refers_to: 'A' }, { label: 'd', sentence: 5, word: 'She', refers_to: 'A' }, { label: 'e', sentence: 6, word: 'she', refers_to: 'A' }] }
  assert.deepEqual(referPlanErrors(plan, 'b', sents, sents.join(' ')), [])
  assert.ok(referPlanErrors(plan, 'b', sents, sents.join(' ') + ' I left.').some((x) => x.includes('1인칭')))
  assert.ok(referPlanErrors({ ...plan, pronouns: plan.pronouns.map((p, i) => (i === 0 ? { ...p, word: 'He' } : p)) }, 'b', sents, '').some((x) => x.includes('같은 성')))
})

test('장문 지칭 — 낱말 창 고정 · 문단 넷', () => {
  const c = buildWriteChunk({ ...req, target_type: 'long_reference', count: 1 })
  assert.deepEqual(c.rules.words, [260, 320])
  const slot = c.slots[0]
  const errs = articleErrors({ slot_id: slot.slot_id, text: 'One para only.' }, slot)
  assert.ok(errs.some((x) => x.includes('문단')))
})

test('집필 규격에 유형 × 띠 맞춤(band_fit)이 붙는다', () => {
  const c = buildWriteChunk({ ...req, target_type: 'mood', band: 'top', count: 1 })
  assert.ok(c.rules.band_fit && Array.isArray(c.rules.band_fit.instructions))
  assert.equal(c.rules.band_fit.band, 'top')
})
