// scripts/play/own-stories/__tests__/read-aloud-ratio.test.mjs
// 읽어 주기 적합도(뜻 낱말) — 기능어 목록 40개 이내 · 뜻 낱말 미포함 · 혼자 읽기(모든 낱말) 계산 불변.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { READ_ALOUD_FUNCTION_WORDS, ISLAND1_UNITS, knownRatio, readAloudRatio } from '../known-ratio.mjs'

test('기능어 목록은 40개 이내이고 뜻 낱말 동사·부사를 넣지 않는다', () => {
  assert.ok(READ_ALOUD_FUNCTION_WORDS.size <= 40)
  for (const w of ['like', 'look', 'have', 'go', 'up', 'down', 'run', 'big', 'red', 'cat']) assert.ok(!READ_ALOUD_FUNCTION_WORDS.has(w), w)
  for (const w of ['i', 'see', 'a', 'the', 'my', 'is', 'here']) assert.ok(READ_ALOUD_FUNCTION_WORDS.has(w), w)
})

test('읽어 주기 비율은 기능어를 분모에서 뺀다', () => {
  const unit = ISLAND1_UNITS[0]
  const r = readAloudRatio(unit, 'I see a zebra. Here is my zebra.')
  assert.equal(r.total, 2) // zebra ×2 만 남는다
  assert.deepEqual(r.unknown, ['zebra'])
})

test('혼자 읽기(knownRatio)는 기능어를 그대로 센다 — 바뀌지 않음', () => {
  const unit = ISLAND1_UNITS[0]
  const r = knownRatio(unit, 'I see a zebra.')
  assert.equal(r.total, 4)
  const withSight = knownRatio(unit, 'I see a zebra.', ['i', 'see', 'a'])
  assert.equal(withSight.known, 3)
})

test('미리 만나기 낱말(편당 셋까지)은 그 책에서 아는 낱말로 센다', () => {
  const unit = ISLAND1_UNITS[0]
  assert.equal(readAloudRatio(unit, 'I see a zebra.', ['zebra']).ratio, 1)
  assert.throws(() => readAloudRatio(unit, 'x', ['a', 'b', 'c', 'd']))
})
