// scripts/kids/voice/queue/__tests__/r8-checks.test.mjs
// 검사 고칠 안 ①②③(열리는 책 8차 · 2026-12-23): 붙여 쓴 셈 기호 · 말한 낱말로 속도 · 낱말 클립 다시 듣기의 소리 같은 말.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeWords, sameSpeech } from '../../gemini-tts.mjs'
import { spokenWordCount, wordCount } from '../../voice-rules.mjs'
import { confirmSingles, homophoneOf } from '../verify.mjs'

test('① 숫자에 붙인 + = 는 띄어 쓴 것과 같다', () => {
  assert.deepEqual(normalizeWords('1 +1 =2'), normalizeWords('1 + 1 = 2'))
  assert.deepEqual(normalizeWords('1+1=2'), ['1', 'plus', '1', 'equals', '2'])
  assert.ok(sameSpeech('5 +1 =6', 'Five plus one equals six.', 'en'))
  assert.ok(!sameSpeech('5 +1 =6', 'Five plus one equals seven.', 'en'))
})
test('① 숫자 옆이 아닌 기호는 그대로', () => {
  assert.deepEqual(normalizeWords('C++ is fun'), normalizeWords('C++ is fun'))
  assert.ok(!normalizeWords('C++').includes('plus'))
})
test('② 말한 낱말 수는 셈 기호를 낱말로 센다', () => {
  assert.equal(wordCount('1 + 2 = 3 snails'), 4)
  assert.equal(spokenWordCount('1 + 2 = 3 snails'), 6)
  assert.equal(spokenWordCount('1+2=3'), 5)
  assert.equal(spokenWordCount('I can see a cat.'), 5)
})
test('③ 소리 같은 말 짝은 낱말 하나끼리만', () => {
  assert.ok(homophoneOf('wear', 'Where.'))
  assert.ok(homophoneOf('High', 'hi'))
  assert.ok(homophoneOf('hear', 'here'))
  assert.ok(!homophoneOf('hear', 'hair'))
  assert.ok(!homophoneOf('I hear it.', 'I here it.'))
  assert.ok(!homophoneOf('hear', 'hear'))
})
const req = (kind, text) => ({ segments: [{ id: 's1', text, kind }] })
const pass = [{ id: 's1', pass: true, reasons: [] }]
test('③ 낱말 클립 다시 듣기는 짝을 통과시키고, 문장 클립은 그대로 건다', () => {
  assert.equal(confirmSingles(req('word', 'wear'), pass, ['where'])[0].pass, true)
  assert.equal(confirmSingles(req('word', 'wear'), pass, ['war'])[0].pass, false)
  assert.equal(confirmSingles(req('sentence', 'Hear.'), pass, ['Here.'])[0].pass, false)
})
