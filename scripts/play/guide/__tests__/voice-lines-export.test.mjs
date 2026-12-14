// scripts/play/guide/__tests__/voice-lines-export.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildManifest, clipsForBook, readBooks } from '../voice-lines-export.mjs'
import { CALLS_PER_CLIP, generationPlan, inventory } from '../../../kids/voice/gemini-tts.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const fixture = JSON.parse(fs.readFileSync(path.join(HERE, 'six-books.fixture.json'), 'utf8'))
const SRC = 'scripts/kids/voice/book-guide-lines.json'

test('each book yields 3 model + 3 pip + 1 misconception, all new', () => {
  const { clips, skipped } = clipsForBook('cat-jump', readBooks(fixture)[0].guide)
  assert.deepEqual(skipped, [])
  assert.equal(clips.length, 7)
  assert.deepEqual(clips.map(c => c.id), ['cat-jump-open', 'cat-jump-pip-open', 'cat-jump-point', 'cat-jump-pip-point', 'cat-jump-link', 'cat-jump-pip-link', 'cat-jump-misconception'])
  assert.equal(clips.filter(c => c.role === 'model').length, 4)
  assert.ok(clips.filter(c => c.role === 'pip').every(c => c.lang === 'ko'))
  assert.ok(clips.every(c => c.new === true))
})

test('empty lines and unsafe book ids are skipped, not emitted', () => {
  const r = clipsForBook('b1', { moments: { open: { en: ' ', pipKo: '안녕' } } })
  assert.deepEqual(r.clips.map(c => c.id), ['b1-pip-open'])
  assert.ok(r.skipped.includes('b1:open'))
  assert.equal(clipsForBook('../x', {}).clips.length, 0)
})

test('merge replaces one book and keeps the others', () => {
  const first = buildManifest(readBooks(fixture)).manifest
  assert.equal(first.clips.length, 42)
  const next = buildManifest([{ bookId: 'cat-jump', guide: { moments: { open: { en: 'Hi.', pipKo: '' } } } }], first).manifest
  assert.equal(next.clips.length, 36)
  assert.equal(next.clips.find(c => c.id === 'cat-jump-open').text, 'Hi.')
})

const sources = [
  { manifest: 'old.json' },
  { manifest: SRC, approved: false },
]
const clips = [
  { id: 'expansion/bag', role: 'model', text: 'bag', source: 'old.json' },
  { id: 'guide/a-open', role: 'model', text: 'The cat can jump.', source: SRC, new: true },
  { id: 'guide/a-pip-open', role: 'pip', text: '고양이!', source: SRC, new: true },
]

test('switch: unapproved source is locked even with env', () => {
  const p = generationPlan(clips, sources, { VOICE_GEN_APPROVED: '1' })
  assert.equal(p.ok, false)
  assert.deepEqual(p.locked, [{ manifest: SRC, clips: 2, approved: false, env: true }])
})

test('switch: approved source still needs VOICE_GEN_APPROVED=1', () => {
  const approved = [sources[0], { ...sources[1], approved: true }]
  assert.equal(generationPlan(clips, approved, {}).ok, false)
  assert.equal(generationPlan(clips, approved, { VOICE_GEN_APPROVED: 'yes' }).ok, false)
  assert.equal(generationPlan(clips, approved, { VOICE_GEN_APPROVED: '1' }).ok, true)
})

test('switch: sources without approved key run as before', () => {
  const p = generationPlan([clips[0]], sources, {})
  assert.equal(p.ok, true)
  assert.deepEqual(p.calls, { min: CALLS_PER_CLIP.min, max: CALLS_PER_CLIP.max })
})

test('plan counts characters per role and 2-6 calls per clip', () => {
  const p = generationPlan(clips, sources, {})
  assert.deepEqual(p.roles, { model: { clips: 2, chars: 20 }, pip: { clips: 1, chars: 4 } })
  assert.deepEqual(p.calls, { min: 6, max: 18 })
})

test('inventory carries the guide source and its clips need no original wav', () => {
  const guide = inventory().filter(c => c.source === SRC)
  assert.ok(guide.every(c => c.new && c.id.startsWith('guide/') && c.out.startsWith('/kids/media/voice-g1/guide/')))
})
