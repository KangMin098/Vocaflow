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
})
