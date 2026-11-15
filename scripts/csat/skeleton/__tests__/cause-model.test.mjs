// scripts/csat/skeleton/__tests__/cause-model.test.mjs
// 원인 판정 모형 — 근거 세기 · 복수 원인 · 판단 불가 · 최소 표본.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { binomTail, evidenceStrength, judgeCauses, minSample } from '../cause-model.mjs'

test('이항 꼬리 · 최소 표본', () => {
  assert.ok(Math.abs(binomTail(0, 10, 0.3) - 1) < 1e-12)
  assert.ok(Math.abs(binomTail(10, 10, 0.5) - 0.5 ** 10) < 1e-12)
  assert.ok(binomTail(6, 10, 0.25) < 0.05 && binomTail(4, 10, 0.25) > 0.2)
  assert.ok(minSample(0.25, 0.25) >= 18 && minSample(0.25, 0.25) <= 24)
  assert.ok(minSample(0.25, 0.15) > minSample(0.25, 0.25), '작은 차이를 보려면 표본이 더 필요하다')
})

test('함정 선택은 실제 선택률 대비 초과분만 근거 — 다들 고르는 선지를 고른 것은 근거가 아니다', () => {
  // 그 계열을 오답자의 60% 가 고르는 유형에서 10번 중 6번 고름 → 초과 0 → 근거 없음
  assert.equal(evidenceStrength({ cause: 'X', kind: 'trap', k: 6, n: 10, p0: 0.6 }).strength, 'none')
  // 오답자의 20% 만 고르는 계열을 10번 중 6번 → 강한 근거
  const e = evidenceStrength({ cause: 'X', kind: 'trap', k: 6, n: 10, p0: 0.2 })
  assert.equal(e.strength, 'strong')
  assert.equal(e.excess, 0.4)
  assert.equal(evidenceStrength({ cause: 'X', kind: 'trap', k: 3, n: 3, p0: 0.2 }).strength, 'insufficient', '표본이 모자라면 세 번 다 골라도 판정하지 않는다')
})

test('판정 — 여러 원인이 함께 · 판단 불가가 정식 결과 · 순서가 아니라 근거로', () => {
  const out = judgeCauses([
    { cause: 'vocab', kind: 'direct', z: -2.0 },
    { cause: 'restate', kind: 'trap', k: 7, n: 12, p0: 0.25 },
    { cause: 'restate', kind: 'marker', k: 6, n: 9, p0: 0.4 },
    { cause: 'scope', kind: 'trap', k: 2, n: 4, p0: 0.2 },
    { cause: 'evidence', kind: 'locus', k: 3, n: 10, p0: 0.3 },
  ], ['vocab', 'restate', 'scope', 'evidence', 'speed'])
  const v = Object.fromEntries(out.map((o) => [o.cause, o.verdict]))
  assert.equal(v.vocab, 'confirmed')
  assert.equal(v.restate, 'confirmed', 'strong + 다른 종류의 moderate')
  assert.equal(v.scope, 'undetermined', '표본 부족')
  assert.equal(v.evidence, 'not_indicated', '표본은 충분하고 신호 없음')
  assert.equal(v.speed, 'undetermined', '관찰 수단 없음')
  assert.equal(out.filter((o) => o.verdict === 'confirmed').length, 2, '원인 둘이 함께 나온다')
})
