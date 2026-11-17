// scripts/csat/work-f/__tests__/a2-rules.test.mjs
//
// A-2 전수 검색 규칙 회귀 — 표본에서 확정된 결함 모양(합성 문장)과, 눈 확인에서 오탐으로 드러난 모양을 함께 고정한다.
import assert from 'node:assert/strict'
import test from 'node:test'

import { ruleHits } from '../a2-rules.mjs'

const rec = (patch = {}) => ({
  passage: 'Prices rose quickly. The system was thus very ④ limited. People stayed home.',
  choices: ['a', 'b', 'c', 'd', 'e'],
  answer: 4,
  analysis: {
    measured_ability: '문장 사이 관계를 읽는 능력',
    design_intent: '앞 문장의 원인과 뒤 문장의 결과를 잇게 했다.',
    answer_locus: { quote: 'The system was thus very ④ limited.', reasoning: '[u2] 가 결과를 말한다.' },
    choice_analysis: [
      { n: 1, verdict: 'distractor', trap: '반대 진술', why_tempting: '[u1] 이 끈다.', how_to_reject: '[u2] 의 thus 가 원인을 받아 배제된다.' },
      { n: 4, verdict: 'correct', why_correct: '[u2] 의 thus 가 [u1] 의 원인을 받아 limited 가 맞다는 것이 확인된다.' },
    ],
    solve_procedure: [{ step: '연결사를 찾는다.', on_fail: '앞 문장을 다시 본다.' }],
    ...patch,
  },
})
const rules = (r) => ruleHits(r).map((h) => h.rule).sort()

test('정상 분석은 후보가 없다', () => {
  assert.deepEqual(rules(rec()), [])
})

test('memo — 자료 저장 · 근거 단위 분할 · 내부 이름은 잡고, 겹침 낱말을 근거로 쓰지 말라는 학습 안내는 잡지 않는다', () => {
  assert.deepEqual(rules(rec({ design_intent: '선지 데이터는 밑줄 뒤 지문 조각으로 저장돼 있어 units 의 원문자 위치로 판정했다.' })), ['memo'])
  assert.deepEqual(rules(rec({ solve_procedure: [{ step: '연결사를 찾는다.', on_fail: 'GIVEN을 본문 첫 문장으로 고정하지 말고 실제 다섯 위치에 옮겨 넣는다.' }] })), ['memo'])
  assert.deepEqual(rules(rec({ solve_procedure: [{ step: '연결사를 찾는다.', on_fail: '겹치는 낱말(carbon·fire)이 있는 자리는 근거로 쓰지 않는다' }] })), [])
})

test('concede — 배제 근거를 스스로 부정하고 선호만 남긴 how_to_reject', () => {
  const r = rec()
  r.analysis.choice_analysis[0].how_to_reject = 'Thus의 원격 연결은 가능하지만 동일 you의 부정/대체 행동 쌍이 떨어진다.'
  assert.deepEqual(rules(r), ['concede'])
  r.analysis.choice_analysis[0].how_to_reject = '사례를 먼저 제시하는 구성 자체가 금지되지는 않는다.'
  assert.deepEqual(rules(r), ['concede'])
})

test('template — 틀 문장 why_correct', () => {
  const r = rec()
  r.analysis.choice_analysis[1].why_correct = '(d) unreasonable 는 근거 단위와 극성이 반대이므로 reasonable 가 들어가야 한다.'
  assert.ok(rules(r).includes('template'))
})

test('cut — 밑줄 표지 앞에서 끊긴 quote 만(문장이 끝난 quote 뒤의 다음 문장 번호는 정상)', () => {
  assert.deepEqual(rules(rec({ answer_locus: { quote: 'The system was thus very', reasoning: '결과' } })), ['cut'])
  const ok = rec({ answer_locus: { quote: 'Prices rose quickly.', reasoning: '원인' } })
  ok.passage = 'Prices rose quickly. ② The system changed.'
  assert.deepEqual(rules(ok), [])
})

test('jargon — 괄호 풀이가 바로 붙으면 설명이 있는 것으로 본다', () => {
  assert.deepEqual(rules(rec({ design_intent: '술어의 극성이 반대다.' })), ['jargon'])
  assert.deepEqual(rules(rec({ design_intent: '술어의 극성(긍정 · 부정 방향)이 반대다.' })), [])
})
