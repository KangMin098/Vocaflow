// scripts/kids/voice/__tests__/slate-directions.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { prepareDirections } from '../slate-directions.mjs'
import { bookDirections } from '../queue/cli.mjs'

const book = {
  id: 'frog', title: 'Frog', age_band: 'kids', license: 'CC BY 4.0', slate: { stem: true },
  illustrations: [{ idx: 2, alt: 'A frog jumps.' }, { idx: 0, alt: 'Hello!' }, { idx: 1 }],
  bundles: [{ status: 'draft', revision: 2, elements: { level: 2, story: { source: 'original' } } }],
}

test('only active, unvoiced original drafts are prepared in narration order', () => {
  const rows = [book, { ...book, id: 'old' }, { ...book, id: 'out', slate: { excluded: false } },
    { ...book, id: 'other', bundles: [{ ...book.bundles[0], edition_id: 'other' }] },
    { ...book, id: 'approved', bundles: [...book.bundles, { ...book.bundles[0], revision: 3, status: 'approved' }] },
    { ...book, id: 'nc', license: 'CC BY-NC 4.0' }]
  const result = prepareDirections(rows, new Set(['old']))
  assert.deepEqual(result.directions.map(d => d.book_id), ['frog'])
  assert.deepEqual(result.directions[0].sentences.map(s => s.text), ['Hello!', 'A frog jumps.'])
  assert.deepEqual(result.holds.map(h => h.reason), ['revision', 'revision', 'rights_review'])
  assert.equal(prepareDirections(rows, new Set(), new Set(['old'])).directions[0].book_id, 'old')
})

test('GDL CC-BY-4.0 spelling passes the rights gate while NC/ND/SA spellings stay held', () => {
  const rows = [{ ...book, id: 'gdl', license: 'CC-BY-4.0' }, { ...book, id: 'gdl-nc', license: 'CC-BY-NC-4.0' },
    { ...book, id: 'nd', license: 'CC BY-ND 4.0' }, { ...book, id: 'sa', license: 'CC-BY-SA-4.0' }]
  const result = prepareDirections(rows, new Set())
  assert.deepEqual(result.directions.map(d => d.book_id), ['gdl'])
  assert.deepEqual(result.holds, [{ id: 'gdl-nc', reason: 'rights_review' }, { id: 'nd', reason: 'rights_review' }, { id: 'sa', reason: 'rights_review' }])
})

const read = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'))
test('explicit STEM requests resolve the full direction without expanding the default batch', () => {
  const base = [{ book_id: 'pilot' }]
  const batch = bookDirections(base)
  assert.equal(batch.length, 11)
  assert.deepEqual(bookDirections(batch), batch)
  assert.equal(bookDirections(base, 'pilot'), base)
  for (const d of read('stem-ten-directions.json').directions) {
    assert.deepEqual(bookDirections(base, d.book_id), [d])
  }
  assert.equal(base.length, 1)
  assert.throws(() => bookDirections(base, 'unknown'), /연출표/)
})
test('new STEM questions and corrected prompts preserve distinct choices and original audio paths', () => {
  const clips = read('book-question-stem.json').clips
  const changes = read('book-question-corrections.json').clips
  assert.equal(clips.length, 30)
  assert.equal(changes.length, 7)
  const drone = clips.filter(c => c.title === 'Tell Me, What is a Drone?').map(c => changes.find(x => x.id === c.id + '-v2') ?? c)
  assert.deepEqual(drone.map(c => c.answerPage), [10, 8, 9])
  assert.equal(drone[2].evidence, 'medicines')
  assert.deepEqual(changes.filter(c => c.title === 'Clean Cat').map(c => [c.answerPage, c.evidence]), [[2, 'lap'], [7, 'jump']])
  assert.equal(new Set(clips.map(c => c.bookId)).size, 10)
  for (const c of [...clips, ...changes]) {
    assert.ok(c.pages.includes(c.answerPage))
    assert.equal(new Set(c.pages).size, c.pages.length)
    assert.ok(c.lang === 'en' && c.text.endsWith('?') && c.evidence)
    if (clips.includes(c)) assert.equal(clips.filter(x => x.bookId === c.bookId).length, 3)
  }
  const originals = [...read('book-question-lines.json').clips, ...clips]
  for (const c of changes) {
    const old = originals.find(x => x.id === c.id.replace(/-v2$/, ''))
    assert.ok(old)
    assert.equal(c.text === old.text, c.id === old.id)
  }
  assert.equal(changes.find(c => c.evidence === 'Spider').answerPage, 7)
})

test('next picture questions stay outside the paid batch and use three distinct options', () => {
  const next = read('book-question-next.json').clips
  const existing = new Set(['book-question-lines.json','book-question-stem.json'].flatMap(file => read(file).clips.map(c => c.bookId)))
  assert.equal(next.length, 12)
  assert.equal(new Set(next.map(c => c.id)).size, next.length)
  for (const c of next) {
    assert.ok(!existing.has(c.bookId))
    assert.equal(next.filter(x => x.bookId === c.bookId).length, 3)
    assert.ok(c.text.endsWith('?') && c.lang === 'en' && c.evidence && c.pages.includes(c.answerPage))
    assert.equal(c.pages.length, 3)
    assert.equal(new Set(c.pages).size, 3)
  }
})
