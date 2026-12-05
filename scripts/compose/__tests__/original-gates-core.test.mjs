// scripts/compose/__tests__/original-gates-core.test.mjs — 원작 게이트 실행기 순수 부분
import assert from 'node:assert/strict'
import test from 'node:test'

import { COMPOSE_INVARIANTS, missingInputs, parseIds, passesCritical, planOriginalGates, sha256, toRows } from '../original-gates-core.mjs'

// 정의 대역: 모든 검사를 PASS 로 내는 가짜 — 재료 없는 검사가 그래도 FAIL 로 적히는지 본다.
const allPass = () => COMPOSE_INVARIANTS.map((invariant) => ({ invariant, severity: 'critical', verdict: 'PASS', detail: 'ok' }))
const content = 'A cat sat on the mat.'
const art = (over = {}) => ({ id: 'a1', content, content_hash: sha256(content), composed_spec: null, ...over })

test('재료가 없으면 I12·I13·I14·I16 은 정의가 PASS 를 내도 FAIL(미실행)', () => {
  const p = planOriginalGates({ article: art(), facts: [], sources: [], shelf: [], runComposeGates: allPass, now: new Date(0) })
  assert.equal(p.ok, true)
  const v = Object.fromEntries(p.results.map((r) => [r.invariant, r.verdict]))
  assert.deepEqual(v, { 'I15 발행 지연': 'PASS', 'I16 인용 정책': 'FAIL', 'I12 출처 독립성': 'FAIL', 'I14 구조 독립성': 'FAIL', 'I13 표현 독립성': 'FAIL', 'I17 서가 중복': 'PASS' })
  assert.match(p.results.find((r) => r.invariant === 'I12 출처 독립성').detail, /^미실행/)
  assert.equal(passesCritical(p.results), false)
})

test('재료가 다 있으면 정의의 판정을 그대로 옮긴다', () => {
  const p = planOriginalGates({
    article: art({ composed_spec: { fact_order: ['f1'] } }),
    facts: [{ id: 'f1' }], sources: [{ id: 's1' }], shelf: [], runComposeGates: allPass, now: new Date(0),
  })
  assert.equal(passesCritical(p.results), true)
})

test('정의가 FAIL 이면 FAIL', () => {
  const run = () => allPass().map((g) => (g.invariant === 'I17 서가 중복' ? { ...g, verdict: 'FAIL' } : g))
  const p = planOriginalGates({ article: art({ composed_spec: { fact_order: ['f1'] } }), facts: [{ id: 'f1' }], sources: [{ id: 's1' }], shelf: [], runComposeGates: run, now: new Date(0) })
  assert.equal(passesCritical(p.results), false)
})

test('정의가 결과를 안 내면 FAIL(미실행)', () => {
  const p = planOriginalGates({ article: art({ composed_spec: { fact_order: ['f1'] } }), facts: [{ id: 'f1' }], sources: [{ id: 's1' }], shelf: [], runComposeGates: () => [], now: new Date(0) })
  assert.ok(p.results.every((r) => r.verdict === 'FAIL'))
})

test('해시: 저장값이 본문 sha256 과 다르거나 비면 멈춘다', () => {
  assert.equal(planOriginalGates({ article: art({ content_hash: 'x'.repeat(64) }), runComposeGates: allPass }).ok, false)
  assert.equal(planOriginalGates({ article: art({ content_hash: null }), runComposeGates: allPass }).ok, false)
})

test('행은 트리거 비교값(content_hash)을 단다', () => {
  const rows = toRows('a1', 'h', [{ invariant: 'I15 발행 지연', severity: 'critical', verdict: 'PASS', detail: 'd' }])
  assert.deepEqual(rows[0], { article_id: 'a1', invariant: 'I15 발행 지연', severity: 'critical', verdict: 'PASS', detail: 'd', content_hash: 'h' })
})

test('missingInputs: 사실은 있고 소스만 없으면 I13·I12·I14', () => {
  const m = missingInputs({ factOrder: ['f1'], facts: [{ id: 'f1' }], sources: [] })
  assert.deepEqual(Object.keys(m).sort(), ['I12 출처 독립성', 'I13 표현 독립성', 'I14 구조 독립성'])
})

test('parseIds: --ids 와 --from-plan', () => {
  assert.deepEqual(parseIds(['--ids', 'a, b'], null), ['a', 'b'])
  assert.deepEqual(parseIds(['--from-plan', 'p'], () => ({ items: [{ id: 'x' }, { id: 'y' }] })), ['x', 'y'])
  assert.deepEqual(parseIds([], null), [])
})
