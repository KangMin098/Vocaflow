// scripts/csat/work-f/__tests__/a2-checks.test.mjs
//
// A-2 자동 표시(autoFlags) 회귀 — 합성 문항으로 코드별 표시 · 비표시를 확인한다(학평 · 평가원 원문을 싣지 않는다).
import assert from 'node:assert/strict'
import test from 'node:test'

import { autoFlags } from '../a2-checks.mjs'

const base = () => ({
  passage: 'Cats sleep a lot. However, they hunt at night. Their eyes see well in the dark.',
  stem: '다음 글의 내용과 일치하는 것은?',
  choices: ['Cats never sleep.', 'Cats hunt at night.', 'Cats cannot see.', 'Dogs hunt cats.', 'Cats hate milk.'],
  answer: 2,
  answers: [2],
  analysis: {
    measured_ability: '선지 진술을 본문 문장과 대조하는 능력',
    design_intent: '본문의 However 뒤 문장이 정답 근거다.',
    answer_locus: { quote: 'However, they hunt at night.', reasoning: '2번 문장이 밤에 사냥한다고 말한다.' },
    choice_analysis: [
      { n: 1, verdict: 'distractor', why_tempting: null, how_to_reject: '1번 문장이 많이 잔다고 해 맞지 않는다.' },
      { n: 2, verdict: 'correct', why_correct: '2번 문장 However, they hunt at night 가 선지와 같은 뜻이라 일치하는 진술이다.' },
      { n: 3, verdict: 'distractor', how_to_reject: '3번 문장이 어둠 속에서 잘 본다고 한다.' },
      { n: 4, verdict: 'distractor', how_to_reject: '개는 본문에 나오지 않는다.' },
      { n: 5, verdict: 'distractor', how_to_reject: '우유 이야기는 본문에 없다.' },
    ],
    solve_procedure: [{ step: '선지마다 본문의 대응 문장을 찾는다.', on_fail: '선지의 핵심 낱말을 본문에서 찾는다.' }],
  },
  hint: null,
})
const codes = (r) => autoFlags(r).map((f) => f.code).sort()

test('정상 문항은 표시가 없다 · why_tempting 빈칸은 표시하지 않는다', () => {
  assert.deepEqual(codes(base()), [])
})

test('E0 · E2 — 근거 칸이 비거나 지문에 없는 quote', () => {
  const a = base()
  a.analysis.answer_locus = { quote: '', reasoning: null }
  assert.deepEqual(codes(a), ['E0'])
  const b = base()
  b.analysis.answer_locus.quote = 'They hunt in the morning.'
  assert.deepEqual(codes(b), ['E2'])
  const c = base()
  c.analysis.answer_locus.quote = 'However, they hunt … at night.'
  assert.deepEqual(codes(c), [], '생략 표시로 나눈 조각이 모두 지문에 있으면 통과')
})

test('C0 · C4 · C6 — 구조 · 정답 해설 · 오답 배제', () => {
  const a = base()
  a.answers = [2, 3]
  assert.ok(codes(a).includes('C0'))
  const b = base()
  b.analysis.choice_analysis[1].why_correct = '짧다.'
  assert.deepEqual(codes(b), ['C4'])
  const c = base()
  c.analysis.choice_analysis[3].how_to_reject = ''
  assert.deepEqual(codes(c), ['C6'])
})

test('H1 · H2 — 힌트가 답을 선언하거나 정답 선지를 그대로 담는다', () => {
  const a = base()
  a.hint = { steps: [{ n: 1, text: '힌트 없이 한 번 더 풀어 보세요.' }, { n: 2, text: '정답은 ②예요.' }] }
  assert.deepEqual(codes(a), ['H1'])
  const b = base()
  b.hint = { steps: [{ n: 2, text: '본문의 "Cats hunt at night." 를 떠올려 보세요.' }] }
  assert.deepEqual(codes(b), ['H2'])
})

test('L3 · L2 — 내부 이름과 200자 넘는 문장', () => {
  const a = base()
  a.analysis.design_intent = 'why_tempting 칸에 적은 대로 본문이 근거다.'
  assert.deepEqual(codes(a), ['L3'])
  const b = base()
  b.analysis.design_intent = '가'.repeat(210) + '다.'
  assert.deepEqual(codes(b), ['L2'])
})
