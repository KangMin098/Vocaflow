// scripts/kids/voice/queue/__tests__/transcript-cut.test.mjs
// 20차 배치 실패 진단 — 어림 자르기 대신 받아 적은 토막을 문장에 맞춰 묶는다(alignChunks · wordSim · chunkEdges).
import assert from 'node:assert/strict'
import test from 'node:test'

import { alignChunks, chunkEdges, rangesFromGroups, wordSim } from '../split.mjs'

test('wordSim: 숫자를 낱말로 맞춘다(받아 적기 「12, 13」 = 「Twelve, thirteen」)', () => {
  assert.equal(wordSim('Twelve, thirteen...', '12, 13.'), 1)
  assert.equal(wordSim('count from one to ten', 'count from 1 to 10'), 1)
  assert.equal(wordSim('twenty one cats', '21 cats'), 1)
  assert.equal(wordSim('', ''), 1)
  assert.equal(wordSim('a cat', ''), 0)
  assert.ok(wordSim('I learnt an easy way', 'I learned an easy way') >= 0.75)
})

test('alignChunks: 문장 안 쉼(쉼표)으로 토막이 더 많아도 문장 차례대로 묶는다', () => {
  const texts = ['Raghu took out all the eggs from his basket and started counting again.', 'One, two...', 'Oh no, where was I?']
  const heard = ['Raghu took out all the eggs from his basket', 'and started counting again.', '1,', '2,', 'Oh no,', 'where was I?']
  const a = alignChunks(heard, texts)
  assert.equal(a.ok, true)
  assert.deepEqual(a.groups, [[0, 2], [2, 4], [4, 6]])
  assert.deepEqual(a.heard, ['Raghu took out all the eggs from his basket and started counting again.', '1, 2,', 'Oh no, where was I?'])
})

test('alignChunks: 빈 토막(잡음)은 이웃에 붙는다 · 토막이 문장보다 적으면 거절', () => {
  const a = alignChunks(['I see a cat.', '', 'The cat is red.'], ['I see a cat.', 'The cat is red.'])
  assert.equal(a.ok, true)
  assert.deepEqual(a.heard, ['I see a cat.', 'The cat is red.'])
  assert.equal(alignChunks(['one'], ['a', 'b']).ok, false)
})

test('alignChunks: 소리가 대본과 영 다르면 ok 아님(어림보다 나쁘게 하지 않는다)', () => {
  const a = alignChunks(['banana', 'apple pie', 'blue sky'], ['I am a bee.', 'We go to the zoo.'])
  assert.equal(a.ok, false)
  assert.match(a.why, /평균 닮음/)
})

test('chunkEdges · rangesFromGroups: 무음 가운데를 경계로, 묶음은 경계 사이 구간', () => {
  const rate = 1000
  const s = new Float32Array(3000)
  for (let i = 0; i < 3000; i++) s[i] = (i < 800 || (i > 1400 && i < 2200) || i > 2600) ? 0.5 * Math.sin(i) : 0
  const { edges, chunks } = chunkEdges(s, rate, 0.3)
  assert.equal(chunks.length, 3)
  assert.equal(edges[0], 0)
  assert.equal(edges[edges.length - 1], 3)
  assert.deepEqual(rangesFromGroups(edges, [[0, 2], [2, 3]]).map((r) => [r.start, r.end]), [[0, edges[2]], [edges[2], 3]])
})
