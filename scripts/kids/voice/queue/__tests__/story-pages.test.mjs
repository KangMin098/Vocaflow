// scripts/kids/voice/queue/__tests__/story-pages.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'

import { toWav } from '../../gemini-tts.mjs'
import { readWav, readyStoryPages, storyPageRecords } from '../run.mjs'
import { selectPages } from '../publish.mjs'

const cfg = { page_gap_seconds: 0.35, model: 'm' }
const seg = (sentence, order, o = {}) => ({ key: `k-${sentence}`, id: `id-${sentence}`, book_id: 'b1', set: 'story', group: 'narration', sentence, order, style: 'S', ...o })
const clip = (sentence, request) => ({ id: `id-${sentence}`, book_id: 'b1', set: 'story', sentence, request, out: `/x/${sentence}.wav`, style: 'S' })
const tone = (n) => { const pcm = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) pcm.writeInt16LE(i % 2 ? 8000 : -8000, i * 2); return toWav(pcm, 24000).wav }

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
