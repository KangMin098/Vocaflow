// art-src/game/phonics-context-r35/connect.test.cjs
const { test } = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto')
const { select } = require('./connect.cjs'), sha = b => crypto.createHash('sha256').update(b).digest('hex')
function setup() {
  const bytes = Buffer.from('existing art'), pic = { x: 0, y: 0, columns: 1, rows: 1 }
  const input = { sources: [], rows: [{ word: 'case', meanings: ['상자'], candidate: { file: 'box.webp', sha256: sha(bytes), source_picture: pic }, picture_collisions: [], uses: [] }, { word: 'hope', meanings: ['바라다'], candidate: null, picture_collisions: [], uses: [] }] }
  const encoded = Buffer.from(JSON.stringify(input)), read = p => p.endsWith('input.json') ? encoded : bytes
  const reviews = ['gpt-6.2-sol', 'gpt-6.1-terra'].map(configured_model => ({ configured_model, input_sha256: sha(encoded), items: input.rows.map(row => ({ word: row.word, meaning: row.meanings[0], design_verdict: 'PASS', reuse_verdict: row.candidate ? 'PASS' : 'NOT_AVAILABLE', source_file: row.candidate?.file ?? null, source_sha256: row.candidate?.sha256 ?? null, source_picture: row.candidate?.source_picture ?? null })) }))
  return { input, reviews, read }
}
test('requires both meaning and reuse approval; absent art stays unavailable', () => {
  const f = setup(); assert.deepEqual(select(f.input, f.reviews, f.read).accepted.map(r => r.word), ['case'])
  f.reviews[1].items[0].reuse_verdict = 'HOLD'; assert.equal(select(f.input, f.reviews, f.read).accepted.length, 0)
  f.reviews[1].items[0].reuse_verdict = 'PASS'; f.reviews[1].items[0].design_verdict = 'HOLD'
  assert.equal(select(f.input, f.reviews, f.read).remaining[0].status, 'DESIGN_HOLD')
})
test('rejects shared models, changed bytes, wrong meaning/cell, false unavailable PASS and picture collision', () => {
  for (const edit of [f => { f.reviews[1].configured_model = f.reviews[0].configured_model }, f => { f.reviews[0].input_sha256 = 'changed' }, f => { f.reviews[0].items[0].meaning = '경우' }, f => { f.reviews[0].items[0].source_picture = { x: 1 } }, f => { f.reviews[0].items[1].reuse_verdict = 'PASS' }]) { const f = setup(); edit(f); assert.throws(() => select(f.input, f.reviews, f.read)) }
  const f = setup(); assert.throws(() => select(f.input, f.reviews, p => p.endsWith('input.json') ? f.read(p) : Buffer.from('changed')))
  const collision = setup(); collision.input.rows[0].picture_collisions = [{ other_word: 'box' }]
  assert.equal(select(collision.input, collision.reviews, collision.read).accepted.length, 0)
})
