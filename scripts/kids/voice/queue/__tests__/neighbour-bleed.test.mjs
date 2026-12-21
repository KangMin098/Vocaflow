// scripts/kids/voice/queue/__tests__/neighbour-bleed.test.mjs
// 이웃 문장 섞임 검사(3차 §3 · 2026-12-21) — 자르기가 어긋난 조각을 받아 적기로 거른다.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { confirmSingles, neighbourBleed, verifyRequest } from '../verify.mjs'

const P = 'Can we count our cats?', T = 'One cat is black.', N = 'Two cats are white.'

test('제 문장만 들리면 섞임 없음', () => {
  assert.deepEqual(neighbourBleed(T, 'One cat is black.', P, N), [])
})
test('뒤 문장 머리가 붙으면 next', () => {
  assert.deepEqual(neighbourBleed(T, 'One cat is black. Two', P, N), ['neighbour_sentence:next'])
})
test('앞 문장 끝이 붙으면 prev', () => {
  assert.deepEqual(neighbourBleed(T, 'our cats? One cat is black.', P, N), ['neighbour_sentence:prev'])
})
test('제 문장이 잘리고 이웃 문장이 들리면 섞임', () => {
  assert.deepEqual(neighbourBleed(T, 'black. Two cats are', P, N), ['neighbour_sentence:next'])
})
test('제 문장에도 있는 낱말 줄은 이웃 섞임으로 세지 않는다', () => {
  assert.deepEqual(neighbourBleed('The cat is black.', 'The cat is', 'The cat is white.', null), [])
})
test('이웃과 관계없는 덧말은 섞임이 아니다(받아 적기 불일치는 따로 걸린다)', () => {
  assert.deepEqual(neighbourBleed(T, 'One cat is black. Hello', P, N), [])
})
test('받아 적기 없음·이웃 없음은 빈 배열', () => {
  assert.deepEqual(neighbourBleed(T, null, P, N), [])
  assert.deepEqual(neighbourBleed(T, 'One cat is black. Two', null, null), [])
})

const cfg = { min_loudness_db: -35, word_end_rise_semitones: 1, drift_db: 3, drift_semitones: 3, drift_pace_ratio: 1.35 }
const req = { segments: [{ id: 'a', text: P }, { id: 'b', text: T }, { id: 'c', text: N }] }

test('confirmSingles: 하나씩 다시 들은 글에 이웃이 붙으면 통과를 거둔다', () => {
  const v = req.segments.map((s) => ({ id: s.id, pass: true, reasons: [] }))
  const out = confirmSingles(req, v, ['Can we count our cats?', 'One cat is black. Two', 'Two cats are white.'])
  assert.equal(out[0].pass, true)
  assert.equal(out[1].pass, false)
  assert.deepEqual(out[1].reasons, ['neighbour_sentence:next'])
  assert.equal(out[1].heard_single, 'One cat is black. Two')
  assert.equal(out[2].pass, true)
  assert.equal(v[1].pass, true, '입력은 고치지 않는다')
})
test('confirmSingles: 실패 조각·안 들은 조각은 그대로, 다시 들은 글이 다르면 불일치', () => {
  const v = [{ id: 'a', pass: false, reasons: ['too_short'] }, { id: 'b', pass: true, reasons: [] }, { id: 'c', pass: true, reasons: [] }]
  const out = confirmSingles(req, v, [undefined, 'One dog is black.', undefined])
  assert.deepEqual(out[0], v[0])
  assert.deepEqual(out[1].reasons, ['single_transcript_mismatch'])
  assert.deepEqual(out[2], v[2])
})
test('confirmSingles: 다시 듣기 실패(null)는 통과로 두지 않는다', () => {
  const v = [{ id: 'a', pass: true, reasons: [] }]
  const out = confirmSingles({ segments: [{ id: 'a', text: T }] }, v, [null])
  assert.deepEqual(out[0].reasons, ['single_transcript_missing'])
})

test('verifyRequest: 묶음 받아 적기에서 이웃이 붙은 조각은 불일치에 섞임 사유를 함께 단다', () => {
  const rate = 16000
  const tone = (sec) => Float32Array.from({ length: Math.round(sec * rate) }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 180 * i) / rate))
  const out = verifyRequest(req, [{ samples: null }, { samples: null }, { samples: null }].map(() => tone(1.6)), rate, [P, 'One cat is black. Two', N], cfg)
  assert.equal(out[1].pass, false)
  assert.ok(out[1].reasons.includes('transcript_mismatch'))
  assert.ok(out[1].reasons.includes('neighbour_sentence:next'))
})
