// scripts/play-world/harbor-budget.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fits, fitsWithReview, gestureBreakdown, shares, targetCount } from './harbor-budget.mjs'

test('오답으로 고른 말은 목표 낱말에서 제외하고 기존 무오답 기록도 읽는다', () => {
  const byRole = { prompt: 12, confirmation: 8, review: 8 }
  assert.equal(targetCount({ heard: 28, byRole }), 28)
  assert.equal(targetCount({ heard: 32, byRole: { ...byRole, contrast: 4 } }), 28)
  assert.throws(() => targetCount({ heard: 32, byRole }))
})

test('자동화 지연·손짓·손을 뗀 뒤 대기를 나눠 집계하고 누락된 대기를 거부한다', () => {
  const cargo = { input: 'drag', escort: false, wrong: false, dispatch: 25, holding: 690, wait: 140 }
  const tap = { input: 'tap', escort: true, wrong: true, dispatch: 0, holding: 0, wait: 12 }
  const games = [{ lifts: 292 }]
  const timings = [cargo, tap, cargo]
  assert.deepEqual(gestureBreakdown({ timings, games }), {
    'drag-cargo-hit': { count: 2, dispatch: 50, holding: 1380, wait: 280 },
    'tap-escort-miss': { count: 1, dispatch: 0, holding: 0, wait: 12 },
  })
  assert.equal(gestureBreakdown({ games }), null)
  assert.throws(() => gestureBreakdown({ timings: [cargo, cargo], games }))
  assert.throws(() => gestureBreakdown({ timings: [...timings, { ...tap, holding: -1, wait: 0 }], games }))
})

test('보는 시간은 학습 시간에 중복 산입하지 않는다', () => {
  assert.deepEqual(shares(100, 25), { strict: .25, total: .2 })
  assert.deepEqual(shares(80, 10, 35, 15), shares(100, 25))
  assert.throws(() => shares(100, 25, 10, 11))
})

test('복습을 모두 연출로 세는 경우는 별도로 비교하며 미측정은 0으로 처리하지 않는다', () => {
  const days = [{ activities: 5, watch: 10000 }]
  const game = { ms: 40000, lifts: 10000, sailing: 5000 }
  const exact = { ...game, review: 5000 }
  assert.equal(fitsWithReview(days, 20, [exact]), 1)
  assert.equal(fitsWithReview(days, 20, [exact, { ...game, review: 5001 }]), 0)
  assert.equal(fitsWithReview(days, 20, [exact, game]), null)
  assert.throws(() => fitsWithReview(days, 20, [{ ...game, review: -1 }]))
  assert.throws(() => fitsWithReview(days, 20, [{ ...game, review: 26000 }]))
})

test('모든 판이 하루의 25% 이하여야 한다. 한 판의 1ms 초과도 남긴다', () => {
  const day = { activities: 5, watch: 10000 }
  const game = { ms: 40000, lifts: 15000, sailing: 5000 }
  assert(fits(day, 20, [game]))
  assert(!fits(day, 20, [game, { ...game, lifts: 15001 }]))
  assert(!fits(day, 20, []))
})

