// scripts/kids/voice/__tests__/gemini-tts.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { inventory, sameSpeech, toWav } from '../gemini-tts.mjs'

test('transcript match ignores punctuation and case, tolerates tiny Korean drift', () => {
  assert.equal(sameSpeech('Bread. Cup.', 'bread cup', 'en'), true)
  assert.equal(sameSpeech('bag', 'bad', 'en'), false)
  assert.equal(sameSpeech('안녕! 나는 핍이야. 큰 재생 단추를 누르면 소리 섬으로 출발해!', '안녕 나는 핍이야 큰 재생 단추를 누르면 소리섬으로 출발해', 'ko'), true)
  assert.equal(sameSpeech('빵', '밥', 'ko'), false)
})

test('wav trims silence, pads and wraps 24 kHz mono', () => {
  const pcm = new Int16Array(24000); for (let i = 9000; i < 15000; i++) pcm[i] = i % 2 ? 4000 : -4000
  const { wav, seconds } = toWav(Buffer.from(pcm.buffer))
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wav.readUInt32LE(24), 24000)
  assert.ok(seconds > 0.25 && seconds < 0.4)
})

test('inventory skips read-along pages and covers every role', () => {
  const clips = inventory()
  assert.ok(!clips.some(c => /curriculum\/[a-z]+-page-\d+$/.test(c.id)))
  for (const role of ['model', 'quiz', 'pip', 'cheer']) assert.ok(clips.some(c => c.role === role), role)
  assert.equal(new Set(clips.map(c => c.out)).size, clips.length)
})

test('영·미 철자 차이는 같은 말로 본다', () => {
  assert.equal(sameSpeech('The grey cat is long.', 'The gray cat is long.'), true)
  assert.equal(sameSpeech('The grey cat is long.', 'The great cat is long.'), false)
  assert.equal(sameSpeech('Pink is my favourite fruit!', 'Pink is my favorite fruit.', 'en'), true)
  assert.equal(sameSpeech('favorites', 'favourites', 'en'), true)
  assert.equal(sameSpeech('favourite', 'favorites', 'en'), false)
  assert.equal(sameSpeech('Pula', 'Paula', 'en'), false)
})

test('3.8 요청은 읽을 글과 말투를 나눈다(지시문이 text 에 섞이지 않는다)', async () => {
  const { interactionBody } = await import('../gemini-tts.mjs')
  const b = interactionBody('Which cat is long?', { voice: 'Sulafat', style: 'warm narrator' }, 'gemini-3.8-flash-tts')
  const part = b.input[0].content[0]
  assert.equal(part.text, 'Which cat is long?')
  assert.deepEqual(part.annotations, [{ type: 'speech_metadata', style: 'warm narrator' }])
  assert.deepEqual(b.generation_config.speech_config, [{ voice: 'Sulafat' }])
  assert.equal(b.model, 'gemini-3.8-flash-tts')
})

test('숫자 낱말과 숫자 표기는 같은 말로 본다', () => {
  assert.equal(sameSpeech('One, two, three red apples!', '1 2 3 red apples'), true)
  assert.equal(sameSpeech('One, two, three red apples!', '1 2 4 red apples'), false)
  assert.equal(sameSpeech('Someone is here.', 'Some 1 is here.'), false)
})

test('붙임표 수는 다른 숫자와 잘못 일치하지 않는다', () => {
  assert.equal(sameSpeech('twenty-one', '201'), false)
})

test('question pilot excludes cheers and stays separate from ordinary production', () => {
  const pilot = inventory(true)
  assert.equal(pilot.length, 36)
  assert.equal(new Set(pilot.map(c => c.out)).size, 36)
  assert.ok(pilot.every(c => c.role === 'model' && c.lang === 'en' && c.id.startsWith('book-questions/')))
  assert.ok(inventory().every(c => !c.id.startsWith('book-questions/')))
})

test('N5 셈 그림책 — 숫자+수 낱말 한 번 읽기 · + = 는 plus equals', async () => {
  const { sameSpeech } = await import('../gemini-tts.mjs')
  assert.equal(sameSpeech('0 Zero cats.', 'zero cats', 'en'), true)
  assert.equal(sameSpeech('1 One cat.', 'One. One cat.', 'en'), true)
  assert.equal(sameSpeech('Snail + Fish + Butterfly + Pig + Ant + Worm', 'snail plus fish plus butterfly plus pig plus ant plus worm', 'en'), true)
  assert.equal(sameSpeech('1 + 1 + 1 + 1 + 1 + 1 = 6', 'one plus one plus one plus one plus one plus one equals six', 'en'), true)
  // 실제로 다른 말은 여전히 걸린다
  assert.equal(sameSpeech('Spider has eight legs.', 'A spider has eight legs.', 'en'), false)
  assert.equal(sameSpeech('2 Two cats.', 'three cats', 'en'), false)
  assert.equal(sameSpeech('Snail + Fish', 'snail fish', 'en'), false)
  // 독립 검토 D-V1(2026-12-21): 되풀이 수를 하나 빠뜨린 낭독은 통과가 아니다 — 짝은 대본의 「숫자 + 같은 수 낱말」만
  assert.equal(sameSpeech('Two, two!', 'Two!', 'en'), false)
  assert.equal(sameSpeech('one two three, three two one', 'one two three two one', 'en'), false)
  assert.equal(sameSpeech('Tick tock, one, one.', 'Tick tock, one.', 'en'), false)
  assert.equal(sameSpeech('3 Three', '3', 'en'), true)
  assert.equal(sameSpeech('3 Three', 'three three', 'en'), true)
  assert.equal(sameSpeech('3 Three', 'four', 'en'), false)
})
