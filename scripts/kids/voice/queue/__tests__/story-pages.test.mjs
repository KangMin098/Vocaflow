// scripts/kids/voice/queue/__tests__/story-pages.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

import { toWav } from '../../gemini-tts.mjs'
import { readWav, readyStoryPages, refrainPageRecords, shiftStarts, storyPageRecords, wavSeconds } from '../run.mjs'
import { selectPages } from '../publish.mjs'

const cfg = { page_gap_seconds: 0.35, model: 'm' }
const seg = (sentence, order, o = {}) => ({ key: `k-${sentence}`, id: `id-${sentence}`, book_id: 'b1', set: 'story', group: 'narration', sentence, order, style: 'S', ...o })
const clip = (sentence, request) => ({ id: `id-${sentence}`, book_id: 'b1', set: 'story', sentence, request, out: `/x/${sentence}.wav`, style: 'S' })
const tone = (n) => { const pcm = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) pcm.writeInt16LE(i % 2 ? 8000 : -8000, i * 2); return toWav(pcm, 24000).wav }

test('되풀이 쪽은 발화·원본 해시·최신 판정이 맞아야 하며 쪽 안의 반복도 순서대로 둔다', () => {
  const wav = tone(24000)
  const source = { ...clip('p01s1', 'r'), set: 'clear', sha256: createHash('sha256').update(wav).digest('hex') }
  const request = { id: 'r', state: 'done', segments: [{ id: source.id, text: 'Hi!' }], verdicts: [{ id: source.id, pass: true }] }
  const queue = { items: [request] }
  const direction = { book_id: 'b1', sentences: [
    { page: 1, id: 'p01s1', say_text: 'Hi!' },
    { page: 2, id: 'p02s1', say_text: 'Hi!', refrain_of: 'p01s1' },
    { page: 2, id: 'p02s2', say_text: 'Hi!', refrain_of: 'p01s1' },
  ] }
  const ledger = { clips: { one: source }, pages: {} }
  const build = () => refrainPageRecords(queue, ledger, direction, cfg, () => wav)
  const [page] = build()
  ledger.pages[page.key] = page.record
  const select = () => selectPages(ledger, queue, { directions: [direction] }).pages
  assert.deepEqual(select()[0].sentence_starts.map(t => t.sentence), ['p02s1', 'p02s2'])
  assert.ok(page.record.starts[1] > page.record.starts[0])
  direction.sentences[1].say_text = 'Bye!'
  assert.deepEqual(build(), [])
  assert.deepEqual(select(), [])
  direction.sentences[1].say_text = 'Hi!'
  assert.throws(() => refrainPageRecords(queue, ledger, direction, cfg, () => tone(12000)), /hash_mismatch/)
  queue.items.push({ ...request, id: 'later', state: 'fix', verdicts: [{ id: source.id, pass: false }] })
  assert.deepEqual(select(), [])
})

// 쪽 1: 문장 3개가 두 요청(r1 해설자, r2 인물)으로 갈림 · 쪽 2: 아직 하나 빠짐
const q = { items: [
  { id: 'r1', state: 'done', segments: [seg('p01s01', 0), seg('p01s03', 2), seg('p02s01', 3)] },
  { id: 'r2', state: 'done', segments: [seg('p01s02', 1, { voice: 'Puck' }), seg('p02s02', 4)] },
] }
const ledger = { clips: { a: clip('p01s01', 'r1'), b: clip('p01s03', 'r1'), c: clip('p01s02', 'r2'), d: clip('p02s01', 'r1') } }

test('이야기 쪽: 여러 요청에 갈린 문장을 문장 차례로 모으고, 덜 모인 쪽은 뺀다', () => {
  const ready = readyStoryPages(q, ledger, 'b1')
  assert.deepEqual(ready.map((r) => r.page), [1])
  assert.deepEqual(ready[0].clips.map((c) => c.sentence), ['p01s01', 'p01s02', 'p01s03'])
  assert.deepEqual(ready[0].clips.map((c) => c.request), ['r1', 'r2', 'r1'])
})

test('WAV 읽기: toWav 출력에서 표본·rate 를 되읽는다', () => {
  const w = readWav(tone(2400))
  assert.equal(w.rate, 24000)
  assert.ok(w.samples.length > 0)
})

test('이야기 쪽 장부: 문장·시각·요청이 같은 길이 · publish --set story 가 고른다', () => {
  const recs = storyPageRecords(q, ledger, { id: 'r2', book_id: 'b1', segments: q.items[1].segments }, cfg, () => tone(2400))
  assert.equal(recs.length, 1)
  const { key, record } = recs[0]
  assert.equal(key, 'b1/story/1')
  assert.equal(record.out, '/kids/media/narr/b1/page-01-story.wav')
  assert.deepEqual(record.requests, ['r1', 'r2', 'r1'])
  assert.equal(record.starts.length, 3)
  assert.ok(record.starts[1] > record.starts[0])
  const { pages, skipped } = selectPages({ clips: ledger.clips, pages: { [key]: record } }, q, { set: 'story' })
  assert.deepEqual(skipped, [])
  assert.equal(pages.length, 1)
  assert.equal(pages[0].sentence_starts.length, 3)
})

test('쪽 seconds = 쓴 WAV 실제 길이(쪽 사이 무음·끝 무음을 toWav 가 깎아도 어긋나지 않음)', () => {
  // 소리 뒤에 긴 무음이 붙은 조각 — 이어 붙인 뒤 toWav 가 끝 무음을 깎는다
  const withTail = () => { const n = 2400, z = 24000; const pcm = Buffer.alloc((n + z) * 2); for (let i = 0; i < n; i++) pcm.writeInt16LE(i % 2 ? 8000 : -8000, i * 2); const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]) }
  const [{ record, wav }] = storyPageRecords(q, ledger, { id: 'r2', book_id: 'b1', segments: q.items[1].segments }, cfg, withTail)
  assert.equal(record.seconds, Math.round(wavSeconds(wav) * 100) / 100)
  assert.equal(wavSeconds(wav), (wav.length - 44) / 48000)
  assert.ok(record.seconds < 3 * 1.1 + 0.7) // 이어 붙인 길이(무음 포함 ≈3.9초)보다 짧다
})

test('쪽 문장 시작 = 쓴 WAV 기준(toWav 가 앞 무음을 깎은 만큼 당김 · 0 미만은 0)', () => {
  // 앞에 1초 무음이 붙은 조각 — 첫 문장 소리는 쓴 파일에서 0.06초(되살린 여유) 무렵에 시작해야 한다
  const withLead = () => { const z = 24000, n = 2400; const pcm = Buffer.alloc((z + n) * 2); for (let i = 0; i < n; i++) pcm.writeInt16LE(i % 2 ? 8000 : -8000, (z + i) * 2); const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]) }
  const [{ record, wav }] = storyPageRecords(q, ledger, { id: 'r2', book_id: 'b1', segments: q.items[1].segments }, cfg, withLead)
  assert.equal(record.starts[0], 0)
  // 조각 길이 1.1초 + 쪽 사이 0.35초 → 이어 붙인 시작 1.45 · 깎인 앞 무음 0.94 → 0.51
  assert.ok(Math.abs(record.starts[1] - 0.51) < 0.002, String(record.starts[1]))
  assert.ok(record.starts[2] < wavSeconds(wav))
  assert.deepEqual(shiftStarts([0, 0.5, 2], 0.7), [0, 0, 1.3])
  assert.deepEqual(shiftStarts([0, 1.2345], 0), [0, 1.235])
})
