// scripts/play/own-stories/__tests__/unit-fit-judges.test.mjs
// 선택표 판정자 — 두 AI(Claude·Codex) 둘 다 pass · 서로 다른 모델 계열일 때만 넣는다(open-book-gate.aiAgreed 와 같은 계열 규칙).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { modelFamily, unitFitJudges, unitFitPass } from '../unit-fit-judges.mjs'

const AT = '2026-12-23T10:00:00.000Z'
const file = (model, verdict, extra = {}) => ({ model, at: AT, stories: [{ id: 'unit-fit-01', verdict, ...extra }] })

test('둘 다 pass · 계열 다름 → 들어감(판정자 둘 · 행위자 꼬리)', () => {
  const r = unitFitJudges('unit-fit-01', 2, { claude: file('claude-sonnet-5-5', 'pass'), codex: file('GPT-6 (Codex)', 'pass') }, 'r8')
  assert.equal(r.ok, true)
  assert.deepEqual(r.judges, [
    { who: 'claude', model: 'claude-sonnet-5-5', actor: 'claude-r8-unitfit-r2', at: AT },
    { who: 'codex', model: 'GPT-6 (Codex)', actor: 'codex-r8-unitfit-r2', at: AT },
  ])
})

test('한쪽만 pass 면 빠진다(어느 쪽이든 · 이야기가 판정에 없어도)', () => {
  for (const [c, x] of [['pass', 'fail'], ['fail', 'pass'], ['revise', 'pass']]) {
    const r = unitFitJudges('unit-fit-01', 1, { claude: file('claude-opus-5-5', c), codex: file('GPT-6', x) }, 'r8')
    assert.deepEqual(r, { ok: false, reason: 'unit-fit-01: 1회차 두 AI 통과 아님' })
  }
  const missing = unitFitJudges('unit-fit-02', 1, { claude: file('claude-opus-5-5', 'pass'), codex: file('GPT-6', 'pass') }, 'r8')
  assert.equal(missing.ok, false)
})

test('pass 라도 question_ok·picture_match 가 false 면 통과 아님', () => {
  assert.equal(unitFitPass({ verdict: 'pass' }), true)
  assert.equal(unitFitPass({ verdict: 'pass', question_ok: false }), false)
  assert.equal(unitFitPass({ verdict: 'pass', picture_match: false }), false)
  assert.equal(unitFitPass(undefined), false)
  const r = unitFitJudges('unit-fit-01', 3, { claude: file('claude-opus-5-5', 'pass'), codex: file('GPT-6', 'pass', { picture_match: false }) }, 'r8')
  assert.equal(r.ok, false)
})

test('같은 모델 계열 둘이면 거절 · 모델을 모르면 거절', () => {
  const same = unitFitJudges('unit-fit-01', 1, { claude: file('claude-opus-5-5', 'pass'), codex: file('claude-sonnet-5-5', 'pass') }, 'r8')
  assert.equal(same.ok, false)
  assert.match(same.reason, /모델 계열이 같거나 모름/)
  const openai = unitFitJudges('unit-fit-01', 1, { claude: file('gpt-6', 'pass'), codex: file('GPT-6 (Codex)', 'pass') }, 'r8')
  assert.equal(openai.ok, false)
  const unknown = unitFitJudges('unit-fit-01', 1, { claude: file(undefined, 'pass'), codex: file('GPT-6', 'pass') }, 'r8')
  assert.equal(unknown.ok, false)
})

test('계열 규칙은 앱 modelFamily 그대로', () => {
  assert.equal(modelFamily('claude-opus-5-5 (Claude Opus 5.5)'), 'claude')
  assert.equal(modelFamily('Codex (GPT-6)'), 'openai')
  assert.equal(modelFamily('GPT-6'), 'openai')
  assert.equal(modelFamily(undefined), '')
})
