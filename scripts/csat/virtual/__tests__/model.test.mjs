// scripts/csat/virtual/__tests__/model.test.mjs
// 가상 학습자 2판 — 문항반응 모형 단위 시험(난도 풀이 · 등급 비율 · 등급 지정 생성 · 재현성).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { expected, generateGrade, gradeOf, gradeRatios, offsetOf, solveB, weights, withB } from '../model.mjs'

const P = { a: 2.8, c: 0.2, mu: 0.8, sigma: 1.15, tilt: 0 }
const items = withB(Array.from({ length: 45 }, (_, i) => ({ item_id: `T#${i + 1}`, no: i + 1, task: i % 2 ? 'R4' : 'V2', answer: (i % 5) + 1, points: i % 9 === 0 ? 3 : 2, prs: 0.35 + (i % 10) * 0.06, rates: Array.from({ length: 5 }, (_, k) => (k === i % 5 ? 0.6 : k === (i + 1) % 5 ? 0.25 : 0.05)) })), P)

test('난도 풀이 — 응답 통계 모집단의 기대 정답률이 목표와 같다', () => {
  const w = weights(P.mu, P.sigma)
  for (const p of [0.3, 0.55, 0.9]) assert.ok(Math.abs(expected(solveB(p, P.a, P.c, w), P.a, P.c, w) - p) < 1e-4)
  assert.ok(solveB(0.9, P.a, P.c, w) < solveB(0.4, P.a, P.c, w), '쉬운 문항의 b 가 더 낮다')
})

test('등급 — 절대 등급 경계 · 등급 비율 합 100', () => {
  assert.deepEqual([gradeOf(100), gradeOf(90), gradeOf(89), gradeOf(20), gradeOf(19)], [1, 1, 2, 8, 9])
  const r = gradeRatios(items, P.a, P.c)
  assert.equal(r.length, 9)
  assert.ok(Math.abs(r.reduce((a, b) => a + b, 0) - 100) < 1e-6)
})

test('등급 지정 생성 — 총점이 그 등급 · 같은 씨앗 같은 응답지 · 유형 차이는 과제 능력 차이', () => {
  const max = items.reduce((s, it) => s + it.points, 0)
  const a = generateGrade({ items, grade: 3, n: 20, seed: 's', params: P }), b = generateGrade({ items, grade: 3, n: 20, seed: 's', params: P })
  assert.deepEqual(a, b)
  assert.ok(a.length > 0 && a.every((s) => gradeOf(s.score, max) === 3 && s.choices.length === 45))
  assert.notDeepEqual(a, generateGrade({ items, grade: 3, n: 20, seed: 't', params: P }))
  assert.equal(offsetOf('vocab_weak', 'V2'), -0.6)
  assert.equal(offsetOf('vocab_weak', 'R3'), 0.1)
  assert.equal(offsetOf('vocab_weak', null), 0, '과제가 없는 문항(듣기)은 유형 차이를 주지 않는다')
  // 어휘형은 같은 등급 균형형보다 V2 문항을 덜 맞힌다
  const rate = (type) => { const s = generateGrade({ items, grade: 4, n: 200, seed: 'd', type, params: P }); let ok = 0, n = 0; for (const x of s) items.forEach((it, i) => { if (it.task === 'V2') { n++; if (x.choices[i] === it.answer) ok++ } }); return ok / n }
  assert.ok(rate('vocab_weak') < rate('balanced'))
})
