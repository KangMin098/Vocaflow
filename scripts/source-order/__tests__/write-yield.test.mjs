// scripts/source-order/__tests__/write-yield.test.mjs — 집필량 실측 셈
import assert from 'node:assert/strict'
import test from 'node:test'

import { bandOutcome, orderResultRows, yieldTable } from '../_write-yield.mjs'

const GB = { g1: 'hak1', g2: 'hak2', g3: 'top' }

test('bandOutcome — 목표 띠 맞음 · 아래(쉬움) · 위(어려움)', () => {
  assert.deepEqual(bandOutcome({ grade: 'g2', judged: 10, bands: { hak2: 6, hak1: 3, top: 1 } }, GB), { target: 'hak2', judged: 10, hit: 6, easy: 3, hard: 1 })
  assert.equal(bandOutcome({ grade: 'g2', judged: 0, bands: {} }, GB), null)
  assert.equal(bandOutcome({ grade: null, judged: 5, bands: { hak1: 5 } }, GB), null)
})

test('yieldTable — 거름 있는 길 우선 · 없으면 거름 없는 길 · 모르면 null(0 으로 메우지 않음)', () => {
  const input = {
    grade_band: GB,
    band_rounds: [
      { round_name: 'a', type: 'insert', grade: 'g1', judged: 20, bands: { hak1: 10, below: 10 } },
      { round_name: 'b', type: 'order', grade: 'g2', judged: 10, bands: { hak2: 8, hak1: 2 } },
      { round_name: 'c', type: 'mood', grade: 'g3', judged: 4, bands: { top: 2, hak2: 2 } },
    ],
    k1_rounds: [
      { type: 'insert', grade: 'g1', prefilter: { in: 10, pass: 5 }, k1_in: 5, k1_pass: 4 },
      { type: 'insert', grade: 'g1', prefilter: null, k1_in: 10, k1_pass: 1 },
      { type: 'order', grade: 'g2', prefilter: null, k1_in: 10, k1_pass: 5 },
      { type: 'order', grade: 'g2', origin: 'e8', prefilter: null, k1_in: 10, k1_pass: 10 },
    ],
  }
  const t = Object.fromEntries(yieldTable(input).map((r) => [`${r.type}|${r.grade}`, r]))
  // 넣기 고1: 띠 0.5 × 거름 0.5 × K1 0.8 = 0.2 → 16/0.2 = 80
  assert.equal(t['insert|g1'].path, 'prefilter')
  assert.equal(t['insert|g1'].texts_per_book, 80)
  // 순서 고2: 띠 0.8 × 거름 없이 K1 0.5 = 0.4 → 40 (E 설계 글 K1 은 셈에 안 씀)
  assert.equal(t['order|g2'].path, 'no_prefilter')
  assert.equal(t['order|g2'].texts_per_book, 40)
  assert.equal(t['order|g2'].k1_e8_reference.rate, 1)
  // 심경 고3: K1 모름 → 권당 글 모름
  assert.equal(t['mood|g3'].texts_per_book, null)
  assert.equal(t['mood|g3'].k1_no_prefilter.rate, null)
})

test('yieldTable — 목적·심경 섞인 K1 은 두 유형에 · 띠 맞음 0 이면 무한', () => {
  const t = yieldTable({
    grade_band: GB,
    band_rounds: [{ round_name: 'p', type: 'purpose', grade: 'g3', judged: 5, bands: { hak2: 5 } }, { round_name: 'm', type: 'mood', grade: 'g3', judged: 4, bands: { top: 4 } }],
    k1_rounds: [{ type: 'purpose_mood', grade: 'g3', prefilter: null, k1_in: 10, k1_pass: 8 }],
  })
  const by = Object.fromEntries(t.map((r) => [r.type, r]))
  assert.equal(by.purpose.texts_per_book, Infinity)
  assert.equal(by.mood.texts_per_book, 20) // 1 × 0.8 → 16/0.8
})

test('orderResultRows — 띠 단계 행 · reject_codes 닫힌 코드 · 학년 모르면 건너뜀', () => {
  const { rows, skipped } = orderResultRows({
    grade_band: GB,
    band_rounds: [
      { round_name: 'x-r2', order_id: '11111111-1111-1111-1111-111111111111', round: 2, type: 'insert', grade: 'g2', judged: 10, bands: { hak2: 6, hak1: 3, top: 1 } },
      { round_name: 'y', order_id: '22222222-2222-2222-2222-222222222222', round: 1, type: null, grade: null, judged: 5, bands: { hak1: 5 } },
    ],
  })
  assert.deepEqual(rows, [{ order_id: '11111111-1111-1111-1111-111111111111', round: 2, route: 'P4', inserted: 10, passed: 6, reject_codes: { band_too_easy: 3, band_too_hard: 1 }, note: 'typed=insert grade=g2 target=hak2 stage=band round=x-r2' }])
  assert.deepEqual(skipped, [{ round: 'y', why: 'grade_unknown' }])
})
