// scripts/csat/virtual/__tests__/lib.test.mjs
// 가상 학습자 — 입력 제한기 · 보정기 · 검증기 · 응답지 생성기 단위 시험(재현성 포함).  node --test scripts/csat/virtual/__tests__/
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

import { MASK, bandOf, choiceProbs, degradeSentence, fitLambda, generateSheet, guessChoice, hash01, knowsWord, learnerParams, limitItem, missingSources, mixtureByItem, scoreSheet, sentenceLevel, timePlan, typeDiversity, validateMixture } from '../lib.mjs'

const profile = JSON.parse(fs.readFileSync(new URL('../profile-v1.json', import.meta.url), 'utf8'))
const RANK = { the: 1, cat: 900, observe: 3000, phenomenon: 7000, epistemic: 20000, although: 400, scientist: 1500, carefully: 1800, careful: 1800, study: 500, result: 600, remain: 800, uncertain: 4200 }
const rankOf = (w) => RANK[w] ?? null
const ITEM = { item_id: 'T#1', stem: '빈칸', passage: 'Although the scientist carefully observed the phenomenon, the epistemic result remained uncertain. The cat studied ① results.', choices: ['epistemic result', 'the cat', 'phenomenon', 'study', 'uncertain'] }

test('hash01 — 같은 열쇠는 같은 값 · 범위 [0,1)', () => {
  assert.equal(hash01('a', 1), hash01('a', 1))
  assert.notEqual(hash01('a', 1), hash01('a', 2))
  for (let i = 0; i < 50; i++) { const v = hash01('x', i); assert.ok(v >= 0 && v < 1) }
})

test('대역 · 낱말 지식 — 다 아는 학습자는 가리지 않고, 하나도 모르는 대역은 가린다', () => {
  assert.deepEqual([bandOf(1), bandOf(2000), bandOf(2001), bandOf(9000), bandOf(10001), bandOf(null)], [0, 0, 1, 2, 3, 3])
  const all = { seed: 's', vocabKnown: [1, 1, 1, 1], rankOf }
  const none3 = { seed: 's', vocabKnown: [1, 1, 1, 0], rankOf }
  assert.equal(knowsWord('epistemic', all), true)
  assert.equal(knowsWord('epistemic', none3), false)
  assert.equal(knowsWord('observed', none3), true, '굴절형은 표제어 순위로')
  assert.equal(knowsWord('Kansas', none3), true, '사전에 없는 대문자 낱말은 고유명사로 두고 가리지 않는다')
})

test('문장 수준 · 훼손 — 표지를 잃지 않는다', () => {
  assert.equal(sentenceLevel('The cat sat.'), 1)
  assert.ok(sentenceLevel(ITEM.passage.split('. ')[0] + ' which that because when it was so long and long and long') >= 3)
  const d = degradeSentence('The scientists who studied the long phenomenon found that the ① result was (A) uncertain.')
  assert.match(d, /\[\.\.\.\]/)
  assert.match(d, /①/)
  assert.match(d, /\(A\)/)
  assert.equal(degradeSentence('Short one.'), 'Short one.')
})

test('입력 제한 — 재현성(같은 씨앗 = 같은 산출) · 씨앗이 다르면 달라질 수 있다 · 등급이 낮을수록 더 가린다', () => {
  const mk = (grade, seed) => ({ ...learnerParams(profile, grade, 'vocab_weak', seed), rankOf })
  const a = limitItem(ITEM, mk(5, 'seed-1')), b = limitItem(ITEM, mk(5, 'seed-1'))
  assert.deepEqual(a, b)
  const top = limitItem(ITEM, { ...mk(1, 'x'), vocabKnown: [1, 1, 1, 1], parseOk: [1, 1, 1, 1] })
  assert.equal(top.passage, ITEM.passage)
  assert.equal(top.stats.masked, 0)
  const low = limitItem(ITEM, { ...mk(9, 'x'), vocabKnown: [1, 0, 0, 0], parseOk: [1, 1, 1, 1] })
  assert.ok(low.passage.includes(MASK))
  assert.ok(low.choices.some((c) => c.includes(MASK)))
  assert.ok(low.stats.masked > top.stats.masked)
  assert.equal(low.passage.includes('①'), true)
})

test('시간 계획 — 예산을 넘긴 문항부터 시간 없음', () => {
  const items = Array.from({ length: 4 }, (_, i) => ({ item_id: `T#${i}`, passage: 'word '.repeat(100), choices: ['a'] }))
  const plan = timePlan(items, { wpm: 100, overheadSec: 0, budgetMin: 2.5 })
  assert.deepEqual(plan.map((p) => p.timeout), [false, false, true, true])
})

test('보정 — 선택 확률 합 1 · 섞인 분포 · λ 격자 탐색이 참값 근처를 찾는다', () => {
  const p = choiceProbs(2, 0.2)
  assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9)
  assert.ok(Math.abs(p[1] - 0.84) < 1e-9)
  // 등급 1 은 항상 정답(1번), 등급 2 는 항상 2번을 고르는 풀이. 실제 = λ1 0.1 · λ2 0.1 로 만든 분포
  const rows = [], real = new Map()
  for (let i = 0; i < 30; i++) { rows.push({ item_id: `I${i}`, grade: 1, choice: 1 }, { item_id: `I${i}`, grade: 2, choice: 2 }) }
  const mix = { 1: 0.5, 2: 0.5 }
  const truth = mixtureByItem(rows, () => 0.1, mix)
  for (const [k, v] of truth) real.set(k, { answer: 1, rates: v })
  const fit = fitLambda(rows, real, mix)
  assert.equal(fit.base, 0.1)
  assert.equal(fit.step, 0)
  assert.ok(fit.mse < 1e-12)
  const v = validateMixture(truth, real)
  assert.equal(v.mae, 0)
  assert.equal(v.topWrongMatch, 1)
})

test('응답지 생성 — 같은 씨앗 같은 응답지 · 채점 · 유형 다양성 · 출처 누락 없음', () => {
  const items = Array.from({ length: 28 }, (_, i) => ({ item_id: `E#${i}` }))
  const solved = new Map(items.map((it) => [it.item_id, 1]))
  const s1 = generateSheet({ seed: 'L1', items, solved, lambda: 0.2 }), s2 = generateSheet({ seed: 'L1', items, solved, lambda: 0.2 }), s3 = generateSheet({ seed: 'L2', items, solved, lambda: 0.2 })
  assert.deepEqual(s1, s2)
  assert.notDeepEqual(s1, s3)
  const key = new Map(items.map((it) => [it.item_id, { answer: 1, points: 2 }]))
  assert.equal(scoreSheet(generateSheet({ seed: 'L1', items, solved, lambda: 0, jitter: 0 }), key), 56)
  assert.ok(guessChoice('s', 'i') >= 1 && guessChoice('s', 'i') <= 5)
  assert.equal(typeDiversity({ a: new Set([1, 2]), b: new Set([1, 2]) }), 1)
  assert.equal(typeDiversity({ a: new Set([1]), b: new Set([2]) }), 0)
  assert.deepEqual(missingSources(profile), [])
  assert.equal(Object.keys(profile.grades).length, 9)
})
