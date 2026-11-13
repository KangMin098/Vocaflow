// scripts/vcb/authored-dict/sync-shared-words.test.mjs — node --test
import assert from 'node:assert/strict'
import test from 'node:test'
import { nextLimit } from './sync-shared-words.mjs'

test('상한에 닿으면 0 — 한 행도 더 부르지 않는다', () => {
  assert.equal(nextLimit(185554, 185554, 10000), 0)
  assert.equal(nextLimit(185560, 185554, 10000), 0)
})
test('상한 직전에는 남은 만큼만', () => {
  assert.equal(nextLimit(181752, 185554, 10000), 3802)
  assert.equal(nextLimit(0, 160804, 10000), 10000)
})
