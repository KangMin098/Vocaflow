// scripts/kids/voice/queue/__tests__/batch.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { BATCH_TRIES_MAX, batchAudio, batchBody, batchEligible, batchEstimate, collectBatches, pickBatch, submitBatches } from '../batch.mjs'

const cfg = { pause_mark: '<long pause>', model: 'm-tts', reset_hour_kst: 17, tokens_per_second: 25, dollars_per_million: 9 }
const seg = (t, n) => ({ n, text: t, style: 'Clear model reading.', voice: 'Sulafat', key: `k${t}` })
const item = (id, extra = {}) => ({ id, state: 'queued', approved: true, voices: ['Sulafat'], priority: 1, added: '2026-12-24', seconds: 40, segments: [seg(`${id}a`, 1), seg(`${id}b`, 2)], history: [], ...extra })
const now = () => new Date('2026-12-25T09:00:00Z')
const wav = (n = 4800) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n * 2, 40); return Buffer.concat([h, Buffer.alloc(n * 2)]) }
const reply = (status, json) => ({ status, text: async () => JSON.stringify(json) })

test('몸통: 문장마다 part · speechMetadata.style · 마지막 빼고 쉼 · 말투 지시는 글에 없음', () => {
  const b = batchBody(item('x'), cfg)
  const parts = b.contents[0].parts
  assert.equal(parts.length, 2)
  assert.equal(parts[0].text, 'xa <long pause>')
  assert.equal(parts[1].text, 'xb')
  assert.deepEqual(parts[0].speechMetadata, { style: 'Clear model reading.' })
  assert.equal(b.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, 'Sulafat')
  assert.throws(() => batchBody(item('y', { voices: ['A', 'B'] }), cfg))
})

test('고르기: 승인·대기·목소리 하나·잃은 횟수 상한 미만만', () => {
  const q = { items: [item('a'), item('b', { approved: null }), item('c', { voices: ['A', 'B'] }), item('d', { state: 'sent' }), item('e', { batch_tries: BATCH_TRIES_MAX }), item('f', { batch_tries: 1 })] }
  assert.deepEqual(pickBatch(q).map((i) => i.id), ['a', 'f'])
  assert.equal(batchEligible(q.items[0]), true)
  assert.deepEqual(pickBatch(q, { max: 1 }).map((i) => i.id), ['a'])
  const e = batchEstimate([item('a', { seconds: 8000 })], cfg)
  assert.equal(e.dollars_batch * 2, e.dollars_interactive)
})

test('제출: 묶음마다 작업 하나 · 보낸 항목 sent · 거절이면 대기 그대로 멈춤', async () => {
  const q = { items: [item('a'), item('b'), item('c')], days: {} }
  const calls = []
  let n = 0
  const fetchImpl = async (url, opt) => { calls.push({ url, body: JSON.parse(opt.body), key: opt.headers['x-goog-api-key'] }); n++; return n === 1 ? reply(200, { name: 'batches/one' }) : reply(400, { error: 'x' }) }
  const made = await submitBatches(q, cfg, { key: 'K', items: q.items, jobSize: 2, now, fetchImpl, log: () => {} })
  assert.equal(made.length, 1)
  assert.ok(calls[0].url.endsWith('/models/m-tts:batchGenerateContent'))
  assert.ok(!calls[0].url.includes('K'))
  assert.equal(calls[0].key, 'K')
  assert.deepEqual(calls[0].body.batch.input_config.requests.requests.map((r) => r.metadata.key), ['a', 'b'])
  assert.deepEqual(q.items.map((i) => i.state), ['sent', 'sent', 'queued'])
  assert.equal(q.items[0].batch, 'batches/one')
  assert.equal(q.days['2026-12-25'].batch.requests, 2)
  assert.equal(q.days['2026-12-25'].tts_calls.production, 0) // 대화형 몫은 쓰지 않는다
})

test('거두기: 성공 작업 → finish · 소리 없으면 halve · 기다리는 작업은 그대로', async () => {
  const a = item('a', { state: 'sent', batch: 'batches/one' }), b = item('b', { state: 'sent', batch: 'batches/one' }), c = item('c', { state: 'sent', batch: 'batches/two' })
  const q = { items: [a, b, c], days: {}, batches: [{ name: 'batches/one', display: 'one', ids: ['a', 'b'], state: 'pending', collected: [] }, { name: 'batches/two', display: 'two', ids: ['c'], state: 'pending', collected: [] }] }
  const fetchImpl = async (url) => url.endsWith('/batches/one')
    ? reply(200, { done: true, metadata: { state: 'BATCH_STATE_SUCCEEDED' }, response: { inlinedResponses: { inlinedResponses: [{ metadata: { key: 'a' }, response: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: wav().toString('base64') } }] } }] } }, { metadata: { key: 'b' }, response: { candidates: [{ finishReason: 'OTHER' }] } }] } } })
    : reply(200, { metadata: { state: 'BATCH_STATE_RUNNING' } })
  const finished = [], halved = []
  const out = await collectBatches(q, { key: 'K', now, fetchImpl, log: () => {}, finish: async (it, audio) => { finished.push([it.id, audio.rate, audio.pcm.length]); it.state = 'done' }, halve: (it, why) => { halved.push([it.id, why]); it.state = 'split' } })
  assert.deepEqual(finished, [['a', 24000, 9600]])
  assert.deepEqual(halved.map((h) => h[0]), ['b'])
  assert.equal(q.batches[0].state, 'done')
  assert.equal(q.batches[1].state, 'pending')
  assert.equal(c.state, 'sent')
  assert.equal(out.collected, 1)
  assert.equal(a.batch, undefined)
})

test('거두기: 실패·만료 작업은 항목을 대기로(batch_tries+1) · 받아 적기 멈춤이면 sent 그대로 다음에 이어감', async () => {
  const a = item('a', { state: 'sent', batch: 'batches/x' })
  const q = { items: [a], days: {}, batches: [{ name: 'batches/x', display: 'x', ids: ['a'], state: 'pending', collected: [] }] }
  await collectBatches(q, { key: 'K', now, fetchImpl: async () => reply(200, { done: true, metadata: { state: 'BATCH_STATE_EXPIRED' } }), log: () => {}, finish: async () => {}, halve: () => {} })
  assert.equal(a.state, 'queued'); assert.equal(a.batch_tries, 1); assert.equal(q.batches[0].state, 'lost')

  const b = item('b', { state: 'sent', batch: 'batches/y' }), c = item('c', { state: 'sent', batch: 'batches/y' })
  const q2 = { items: [b, c], days: {}, batches: [{ name: 'batches/y', display: 'y', ids: ['b', 'c'], state: 'pending', collected: [] }] }
  const ok = { candidates: [{ content: { parts: [{ inlineData: { data: wav().toString('base64') } }] } }] }
  const f = async () => reply(200, { done: true, metadata: { state: 'BATCH_STATE_SUCCEEDED' }, response: { inlinedResponses: { inlinedResponses: [{ metadata: { key: 'b' }, response: ok }, { metadata: { key: 'c' }, response: ok }] } } })
  class Stop extends Error {}
  let first = true
  const out = await collectBatches(q2, { key: 'K', now, fetchImpl: f, log: () => {}, isStop: (e) => e instanceof Stop, finish: async (it) => { if (it.id === 'c' && first) { first = false; throw new Stop() } it.state = 'done' }, halve: () => {} })
  assert.equal(out.stopped, true)
  assert.equal(b.state, 'done'); assert.equal(c.state, 'sent'); assert.equal(q2.batches[0].state, 'pending')
  await collectBatches(q2, { key: 'K', now, fetchImpl: f, log: () => {}, finish: async (it) => { it.state = 'done' }, halve: () => {} })
  assert.equal(c.state, 'done'); assert.equal(q2.batches[0].state, 'done')
})

test('소리 풀기: RIFF 는 data 덩이만', () => {
  const a = batchAudio({ candidates: [{ content: { parts: [{ inlineData: { data: Buffer.concat([wav(10), Buffer.from('LIST1234')]).toString('base64') } }] } }] })
  assert.equal(a.pcm.length, 20)
  assert.equal(batchAudio({ candidates: [] }), null)
})
