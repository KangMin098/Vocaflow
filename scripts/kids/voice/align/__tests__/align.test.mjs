// scripts/kids/voice/align/__tests__/align.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { tokenize, syllables, energyAlign, parseModelWords, checkTimings, compareStarts, gateLine, passingClips } from '../align.mjs'
import { wordTimePrompt, MAX_CALLS } from '../cli.mjs'

const RATE = 16000
/** 소리(톤) 구간 [start,end] 목록으로 합성 신호를 만든다. 나머지는 무음. */
function synth(spans, duration) {
  const s = new Float32Array(Math.round(duration * RATE))
  for (const [a, b] of spans) for (let i = Math.round(a * RATE); i < Math.round(b * RATE); i++) s[i] = 0.5 * Math.sin((2 * Math.PI * 220 * i) / RATE)
  return s
}

test('tokenize: 문장부호·따옴표를 떼고 하이픈·아포스트로피 낱말은 하나', () => {
  assert.deepEqual(tokenize('"The crow\'s up-side, down!" said Appa.').map((w) => w.norm), ["the", "crow's", 'up-side', 'down', 'said', 'appa'])
  assert.deepEqual(tokenize('  — '), [])
})

test('syllables: 모음 덩어리·숫자', () => {
  assert.equal(syllables('sleep'), 1)
  assert.equal(syllables('octopus'), 3)
  assert.equal(syllables('12'), 4)
})

test('energyAlign: 무음 틈이 있는 세 낱말은 틈에 경계가 놓인다', () => {
  const s = synth([[0.2, 0.5], [0.7, 1.0], [1.2, 1.6]], 1.8)
  const w = energyAlign(s, RATE, 'one two three')
  assert.equal(w.length, 3)
  assert.ok(Math.abs(w[0].start - 0.2) < 0.03)
  assert.ok(Math.abs(w[1].start - 0.7) < 0.03, `two ${w[1].start}`)
  assert.ok(Math.abs(w[2].start - 1.2) < 0.03, `three ${w[2].start}`)
  assert.deepEqual(checkTimings(w, 'one two three', 1.8), [])
})

test('energyAlign: 무음 신호·빈 글은 빈 배열', () => {
  assert.deepEqual(energyAlign(new Float32Array(RATE), RATE, 'a b'), [])
  assert.deepEqual(energyAlign(synth([[0, 1]], 1), RATE, ''), [])
})

test('parseModelWords: 글 낱말과 차례대로 맞으면 ok, 코드 울타리·mm:ss 허용', () => {
  const raw = '```json\n[{"word":"I","start":0.4,"end":0.5},{"word":"sleep.","start":"0:00.6","end":1.1}]\n```'
  const r = parseModelWords(raw, 'I sleep.')
  assert.equal(r.ok, true)
  assert.deepEqual(r.words.map((w) => w.start), [0.4, 0.6])
})

test('parseModelWords: 수·낱말이 다르거나 JSON 이 아니면 실패 이유', () => {
  assert.equal(parseModelWords('nope', 'a').reason, 'not_json')
  assert.equal(parseModelWords('[{"word":"a","start":0,"end":1}]', 'a b').reason, 'count:1/2')
  assert.match(parseModelWords('[{"word":"a","start":0,"end":1},{"word":"c","start":1,"end":2}]', 'a b').reason, /^word:1/)
})

test('checkTimings: 거꾸로·길이 밖을 잡는다', () => {
  const why = checkTimings([{ start: 0.5, end: 0.6 }, { start: 0.4, end: 0.3 }, { start: 0.7, end: 3 }], 'a b c', 2)
  assert.ok(why.includes('order:1') && why.includes('ascending:1') && why.includes('beyond:2'))
})

test('compareStarts: 중간값·최대·초과 비율, 수가 다르면 null', () => {
  const a = [{ start: 0 }, { start: 1 }, { start: 2 }], b = [{ start: 0.05 }, { start: 1.3 }, { start: 2.0 }]
  assert.deepEqual(compareStarts(a, b), { n: 3, median: 0.05, max: 0.3, over: 1 / 3 })
  assert.equal(compareStarts(a, b.slice(1)), null)
})

test('gateLine: 두 방법이 맞으면 통과·안 맞으면 문장 불빛만(words null)', () => {
  const p = [{ word: 'one', start: 0.2, end: 0.5 }, { word: 'two', start: 0.7, end: 1 }, { word: 'three', start: 1.2, end: 1.6 }]
  const near = p.map((w) => ({ ...w, start: w.start + 0.03 }))
  const ok = gateLine({ text: 'one two three', duration: 1.8, primary: p, check: near })
  assert.equal(ok.pass, true)
  assert.equal(ok.words, p)
  const far = p.map((w, k) => ({ ...w, start: w.start + (k ? 0.3 : 0) }))
  const bad = gateLine({ text: 'one two three', duration: 1.8, primary: p, check: far })
  assert.equal(bad.pass, false)
  assert.equal(bad.words, null)
  assert.ok(bad.reasons.includes('median_over') && bad.reasons.includes('outliers_over'))
  assert.deepEqual(gateLine({ text: 'one two', duration: 1, primary: null, check: [] }).reasons, ['primary_missing', 'check_missing'])
})

test('gateLine: 한 낱말 줄은 켜지 않는다', () => {
  const p = [{ word: 'Hi', start: 0.1, end: 0.4 }]
  assert.ok(gateLine({ text: 'Hi', duration: 1, primary: p, check: p }).reasons.includes('single_word'))
})

test('passingClips: 마지막 시도가 같은 요청이고 통과인 영어 줄만', () => {
  const ledger = { clips: { k1: { id: 's1', request: 'r2', out: '/a.wav', sha256: 'x', seconds: 1 }, k2: { id: 's2', request: 'r1', out: '/b.wav', sha256: 'y', seconds: 1 }, k3: { id: 's3', request: 'r1', out: '/c.wav', sha256: 'z', seconds: 1 }, k4: { id: 's4', request: 'r9', out: '/d.wav' } } }
  const queue = { items: [
    { id: 'r1', state: 'fix', segments: [{ id: 's1', text: 'a b', lang: 'en' }, { id: 's2', text: 'c d', lang: 'en' }, { id: 's3', text: '가 나', lang: 'ko' }], verdicts: [{ id: 's1', pass: false }, { id: 's2', pass: true }, { id: 's3', pass: true }] },
    { id: 'r2', state: 'done', segments: [{ id: 's1', text: 'a b', lang: 'en' }], verdicts: [{ id: 's1', pass: true }] },
  ] }
  assert.deepEqual(passingClips(ledger, queue).map((c) => c.id), ['s1', 's2'])
  assert.deepEqual(passingClips(ledger, null), [])
})

test('cli: 받아 적기 호출 상한 20·지시문에 글 원문', () => {
  assert.equal(MAX_CALLS, 20)
  assert.match(wordTimePrompt('I sleep.'), /"I sleep\."/)
})
