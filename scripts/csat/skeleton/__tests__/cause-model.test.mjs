// scripts/csat/skeleton/__tests__/cause-model.test.mjs
// 원인 판정 모형 — 근거 세기 · 복수 원인 · 판단 불가 · 최소 표본.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { binomTail, evidenceStrength, judgeCauses, minSample, trapEligible, trapEvidence } from '../cause-model.mjs'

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

const opt = (no, family, agreement = '3of3') => ({ no, family, agreement })

test('함정 근거 제한 — 전원 일치 선지만 · 무관/국소 맞춤/기타 제외', () => {
  assert.equal(trapEligible(opt(1, 'WORD_OVERLAP')), true)
  assert.equal(trapEligible(opt(1, 'WORD_OVERLAP', '2of3')), false, '2명 일치는 세지 않는다')
  assert.equal(trapEligible(opt(1, 'IRRELEVANT')), false)
  assert.equal(trapEligible(opt(1, 'LOCAL_FIT')), false)
  assert.equal(trapEligible(opt(1, 'OTHER')), false)
  assert.equal(trapEligible({ no: 1, family: null, agreement: 'none' }), false)
  // 적격 선지가 없는 문항을 틀린 것은 관찰로 세지 않는다
  const none = trapEvidence([{ type: 'R-BLANK', chosen: 1, options: [opt(1, 'WORD_OVERLAP', '2of3'), opt(2, 'IRRELEVANT'), opt(3, 'OTHER')] }])
  assert.deepEqual(none, [])
  // 적격이 아닌 선지를 골랐으면 그 원인의 k 는 늘지 않고 n 만 는다
  const ev = trapEvidence([{ type: 'R-BLANK', chosen: 2, options: [opt(1, 'WORD_OVERLAP'), opt(2, 'WORD_OVERLAP', '2of3')] }])
  assert.deepEqual(ev.map((e) => [e.cause, e.k, e.n]), [['J2', 0, 1]])
})

test('함정 근거의 기준은 같은 유형의 실제 선택률 · 적격 선지가 둘이면 합', () => {
  const base = { 'R-BLANK': { WORD_OVERLAP: 0.28, OUTSIDE: 0.23 }, 'R-TITLE': { WORD_OVERLAP: 0.26 } }
  const wrong = [
    { type: 'R-BLANK', chosen: 1, options: [opt(1, 'WORD_OVERLAP'), opt(2, 'WORD_OVERLAP'), opt(3, 'OUTSIDE')] },
    { type: 'R-TITLE', chosen: 4, options: [opt(1, 'WORD_OVERLAP'), opt(4, 'PARTIAL')] },
  ]
  const pooled = Object.fromEntries(trapEvidence(wrong, base).map((e) => [e.cause, e]))
  assert.equal(pooled.J2.n, 2); assert.equal(pooled.J2.k, 1)
  assert.ok(Math.abs(pooled.J2.p0 - (0.56 + 0.26) / 2) < 1e-9, '빈칸은 두 선지의 합 0.56, 제목은 0.26')
  assert.equal(pooled.J1.p0, 0.25, '기준선에 없는 칸은 0.25')
  assert.equal(pooled.J4.k, 0)
  const split = trapEvidence(wrong, base, { byType: true }).filter((e) => e.cause === 'J2')
  assert.deepEqual(split.map((e) => [e.type, e.n, e.p0]), [['R-BLANK', 1, 0.56], ['R-TITLE', 1, 0.26]])
})

test('함정 근거는 세기를 한 단계 낮춘다 — 혼자서는 「가능성 있음」 까지만', () => {
  const wrong = Array.from({ length: 12 }, (_, i) => ({ type: 'R-BLANK', chosen: i < 9 ? 1 : 2, options: [opt(1, 'WORD_OVERLAP'), opt(2, 'OUTSIDE'), opt(3, 'PARTIAL')] }))
  const ev = trapEvidence(wrong)
  const j2 = evidenceStrength(ev.find((e) => e.cause === 'J2'))
  assert.equal(j2.rawStrength, 'strong'); assert.equal(j2.strength, 'moderate')
  const v = Object.fromEntries(judgeCauses(ev, ['J2', 'J4', 'J1', 'K1']).map((o) => [o.cause, o.verdict]))
  assert.equal(v.J2, 'possible', '12번 중 9번 골라도 함정 근거 하나로는 가능성 있음')
  assert.equal(v.J4, 'not_indicated'); assert.equal(v.J1, 'not_indicated'); assert.equal(v.K1, 'undetermined')
  // 다른 종류의 근거(직접 진단 중간)가 더해지면 서로 다른 종류의 중간 근거 둘 → 가능성 높음
  const v2 = Object.fromEntries(judgeCauses([...ev, { cause: 'J2', kind: 'direct', z: -1.0 }], ['J2']).map((o) => [o.cause, o.verdict]))
  assert.equal(v2.J2, 'likely')
  // 낮추기 전 중간이던 근거는 없음이 된다
  assert.equal(evidenceStrength({ cause: 'J2', kind: 'trap', k: 4, n: 8, p0: 0.25, downgrade: true }).strength, 'none')
})
