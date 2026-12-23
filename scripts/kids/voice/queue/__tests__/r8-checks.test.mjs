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

// ④ J3: 낱말 클립은 크기만(6dB) · 말한 낱말 4 미만 문장은 빠르기를 보지 않는다 · 문장 높이 5반음.
import { drift } from '../verify.mjs'
import { loadConfig } from '../config.mjs'
const { cfg } = loadConfig()
const n = { loudness: -20, pitch: 200, pitchLow: 180, perWord: 0.4, perWeight: 0.1 }
test('④ 낱말 클립의 높이·빠르기 차는 흔들림이 아니고, 큰 크기 차만 걸린다', () => {
  const words = Array.from({ length: 4 }, (_, i) => ({ text: `w${i}`, kind: 'word' }))
  const odd = { ...n, pitch: 400, pitchLow: 360, perWord: 0.8, perWeight: 0.2 }
  assert.deepEqual(drift([n, n, n, odd], cfg, [true, true, true, true], null, words)[3], [])
  assert.ok(drift([n, n, n, { ...n, loudness: -27 }], cfg, [true, true, true, true], null, words)[3][0].startsWith('drift_loudness'))
})
test('④ 짧은 문장은 빠르기를 보지 않고, 긴 문장은 본다', () => {
  const slow = { ...n, perWord: 0.7, perWeight: 0.18 }
  const segs = (t) => [...Array(3).fill({ text: 'I can see the cat.', kind: 'narration_clear' }), { text: t, kind: 'narration_clear' }]
  assert.deepEqual(drift([n, n, n, slow], cfg, [true, true, true, true], null, segs('Eat, eat!'))[3], [])
  assert.ok(drift([n, n, n, slow], cfg, [true, true, true, true], null, segs('Sometimes it has many wings.'))[3].some((x) => x.startsWith('drift_pace')))
})
test('④ 문장 높이: 4.5반음 느낌 억양은 통과, 7반음 통째 이동은 걸린다', () => {
  const s = Array(4).fill({ text: 'A cow and a horse!', kind: 'narration_clear' })
  assert.deepEqual(drift([n, n, n, { ...n, pitch: 260, pitchLow: 234 }], cfg, [true, true, true, true], null, s)[3], [])
  assert.ok(drift([n, n, n, { ...n, pitch: 300, pitchLow: 270 }], cfg, [true, true, true, true], null, s)[3].some((x) => x.startsWith('drift_pitch')))
})
