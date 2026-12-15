// scripts/kids/voice/__tests__/quota-probe.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { splitAtSilence, gapLengths, parseNumbered, alignMatches, takeWords, buildChecks, isForbidden, quotaHeaders, dollars, cleanSentence, drift, MAX_TTS, START } from '../quota-probe.mjs'

const RATE = 16000
function tone(segs) {
  const out = []
  let phase = 0
  for (const [hz, sec] of segs) for (let i = 0; i < Math.round(sec * RATE); i++) { phase += 2 * Math.PI * (hz || 0) / RATE; out.push(hz ? 0.5 * Math.sin(phase) : 0) }
  return Float32Array.from(out)
}
const books = [{ title: 'How Do You Sleep?', sentences: ['How do you sleep, bird?', 'I fly in my sleep.', '"PLEEEASE?"', 'How do you sleep, bat?', 'I sleep upside down.', 'How do you sleep, bullfrog?', 'I rest on my side.', 'How do you sleep, octopus?', 'I change colour in my dreams.', 'How do you sleep, duck?', 'We take turns.', 'One more.'].map(text => ({ text })) }]

test('긴 무음에서만 자른다(짧은 쉼은 한 조각 안)', () => {
  const s = tone([[0, 0.2], [200, 0.5], [0, 0.3], [200, 0.4], [0, 0.8], [200, 0.5], [0, 0.2]])
  const segs = splitAtSilence(s, RATE, 0.6)
  assert.equal(segs.length, 2)
  assert.equal(splitAtSilence(s, RATE, 0.2).length, 3)
  assert.equal(gapLengths(splitAtSilence(s, RATE, 0.2)).length, 2)
})

test('번호 받아 적기: JSON 배열과 줄 형식', () => {
  assert.deepEqual(parseNumbered('[{"n":2,"text":"b"},{"n":1,"text":"a"}]', 2), ['a', 'b'])
  assert.deepEqual(parseNumbered('1: cat\n3) dog', 3), ['cat', null, 'dog'])
})

test('차례 맞춤: 일치 수와 차례', () => {
  assert.equal(alignMatches(['A cat.', 'A dog.'], ['a cat', 'a dog']).inOrder, true)
  const r = alignMatches(['A cat.', 'A dog.'], ['a cat a dog'])
  assert.equal(r.matched, 0); assert.equal(r.inOrder, false)
  assert.equal(alignMatches(['A cat.', 'A dog.'], ['a dog', 'a cat']).matched, 1)
})

test('문장 고르기·요청: 늘인 철자 제외, 3 ⊂ 6 ⊂ 9 앞부분 공유, 금지 없음, 상한', () => {
  assert.equal(cleanSentence('PLEEEASE?'), false)
  const a = takeWords(books, 10), b = takeWords(books, 20)
  assert.deepEqual(b.slice(0, a.length), a)
  const checks = buildChecks(books)
  assert.equal(checks.length, 7)
  assert.ok(checks.length <= MAX_TTS)
  assert.equal(checks.filter(isForbidden).length, 0)
  assert.equal(checks.find(c => c.id === 'c2').request.input[0].content.length, 10)
  assert.deepEqual(checks.find(c => c.id === 'c3').request.generation_config.speech_config.speakers.map(s => s.voice), ['Sulafat', 'Puck'])
  assert.equal(checks.find(c => c.id === 'c5').expected.length, START.wordsPerRequest)
  assert.equal(isForbidden({ request: { input: [{ content: [{ text: '안녕', annotations: [] }] }] } }), 'korean')
})

test('머리글·금액·흔들림', () => {
  assert.deepEqual(quotaHeaders(new Map([['x-ratelimit-remaining', '5'], ['content-type', 'x']])), { 'x-ratelimit-remaining': '5' })
  assert.equal(dollars({ total_output_tokens: 1e6, total_input_tokens: 0 }), 9)
  const d = drift([{ loudnessDb: -20, pitchHz: 200, secPerWord: 0.5 }, { loudnessDb: -20, pitchHz: 200, secPerWord: 0.5 }, { loudnessDb: -22, pitchHz: 200, secPerWord: 0.6 }])
  assert.equal(d.loudnessDb, -2); assert.equal(d.pitchSt, 0)
})
