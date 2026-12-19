// scripts/kids/voice/queue/__tests__/tail-noise.test.mjs
// 끝 잡음(2026-12-19): RIFF 응답의 data 뒤 덩이를 소리로 읽지 않고, 이미 잡음이 붙은 클립·쪽은 올리기에서 뺀다.
import test from 'node:test'
import assert from 'node:assert/strict'

import { riffPcm } from '../../gemini-tts.mjs'
import { decodeAudio } from '../run.mjs'
import { endsWithNoise, selectPages, selectSentenceClips } from '../publish.mjs'

const RATE = 24000
function wav(samples, { trailing = null } = {}) {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((v, i) => data.writeInt16LE(Math.round(v * 32767), i * 2))
  const fmt = Buffer.alloc(24)
  fmt.write('fmt ', 0); fmt.writeUInt32LE(16, 4); fmt.writeUInt16LE(1, 8); fmt.writeUInt16LE(1, 10); fmt.writeUInt32LE(RATE, 12); fmt.writeUInt32LE(RATE * 2, 16); fmt.writeUInt16LE(2, 20); fmt.writeUInt16LE(16, 22)
  const dh = Buffer.alloc(8); dh.write('data', 0); dh.writeUInt32LE(data.length, 4)
  const tail = trailing ? Buffer.concat([Buffer.from('LIST'), Buffer.from(Uint32Array.of(trailing.length).buffer), trailing]) : Buffer.alloc(0)
  const body = Buffer.concat([Buffer.from('WAVE'), fmt, dh, data, tail])
  const head = Buffer.alloc(8); head.write('RIFF', 0); head.writeUInt32LE(body.length, 4)
  return Buffer.concat([head, body])
}
// 0.3초 말소리(0.5) + 0.06초 무음 — toWav 가 남기는 정상 끝
const speech = [...Array(RATE * 0.3).fill(0).map((_, i) => 0.5 * Math.sin(i / 5)), ...Array(RATE * 0.06).fill(0)]

test('riffPcm: data 덩이 크기만 — 뒤 LIST 덩이는 소리가 아니다', () => {
  const junk = Buffer.alloc(4000, 0x5a)
  const r = riffPcm(wav(speech, { trailing: junk }))
  assert.equal(r.rate, RATE)
  assert.equal(r.pcm.length, speech.length * 2)
  assert.equal(riffPcm(Buffer.from('not a wav at all')), null)
})

test('decodeAudio: RIFF 응답은 data 만, 원시 PCM 은 그대로', () => {
  const junk = Buffer.alloc(4000, 0x5a)
  const json = { steps: [{ content: [{ type: 'audio', data: wav(speech, { trailing: junk }).toString('base64') }] }] }
  assert.equal(decodeAudio(json).pcm.length, speech.length * 2)
  const raw = Buffer.alloc(100)
  const pcm = decodeAudio({ steps: [{ content: [{ type: 'audio', data: raw.toString('base64'), mime_type: 'audio/L16;rate=24000' }] }] })
  assert.equal(pcm.pcm.length, 100); assert.equal(pcm.rate, 24000)
})

test('endsWithNoise: 조용히 끝나면 false, 마지막 20ms 가 시끄러우면 true', () => {
  assert.equal(endsWithNoise(wav(speech)), false)
  const noisy = [...speech, ...Array(RATE * 0.18).fill(0).map((_, i) => (i % 2 ? 0.7 : -0.7))]
  assert.equal(endsWithNoise(wav(noisy)), true)
  assert.equal(endsWithNoise(Buffer.from('nope')), false)
})

test('올리기 고르기: 끝 잡음 문장 클립과 그 클립을 이은 쪽은 뺀다', () => {
  const H = (c) => c.repeat(64)
  const ledger = {
    clips: {
      a: { id: 'narr/B/p01s1-clear', out: '/a.wav', sha256: H('a'), seconds: 1, request: 'R1', book_id: 'B', set: 'clear', sentence: 'p01s1' },
      b: { id: 'narr/B/p02s1-clear', out: '/b.wav', sha256: H('b'), seconds: 1, request: 'R1', book_id: 'B', set: 'clear', sentence: 'p02s1' },
    },
    pages: {
      'B/clear/1': { out: '/p1.wav', sha256: H('1'), seconds: 1, sentences: ['p01s1'], starts: [0], request: 'R1' },
      'B/clear/2': { out: '/p2.wav', sha256: H('2'), seconds: 1, sentences: ['p02s1'], starts: [0], request: 'R1' },
    },
  }
  const noisy = new Set(['/b.wav'])
  const { pages, skipped } = selectPages(ledger, { items: [] }, { tailNoise: (out) => noisy.has(out) })
  assert.deepEqual(pages.map((p) => p.page), [1])
  assert.deepEqual(skipped, [{ key: 'B/clear/2', why: ['tail_noise:p02s1'] }])
  const direction = { book_id: 'B', sentences: [{ id: 'p01s1', page: 1, text: 'A.' }, { id: 'p02s1', page: 2, text: 'B.' }] }
  const r = selectSentenceClips(ledger, { items: [] }, direction, { tailNoise: (out) => noisy.has(out) })
  assert.deepEqual([...r.clips.keys()], ['p01s1'])
  assert.deepEqual(r.skipped, [{ id: 'narr/B/p02s1-clear', why: 'tail_noise' }])
  // 검사를 넘기지 않으면 예전과 같다
  assert.equal(selectPages(ledger, { items: [] }).pages.length, 2)
})
