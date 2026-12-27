// art-src/game/phonics-reuse-r33/connect.test.cjs
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto')
const { acceptedBindings } = require('./connect.cjs')
const bytes = Buffer.from('existing approved picture'), digest = crypto.createHash('sha256').update(bytes).digest('hex')
const picture = { src: '/kids/pic.webp', x: 0, y: 0, columns: 1, rows: 1 }
const inventory = { rows: [{ word: 'shop', meanings: ['가게'], picture: { ...picture, src: '/kids/atlas.webp', columns: 4, rows: 4 }, raster: { file: 'original.webp', sha256: digest }, reuse_state: 'REUSE_REVIEW_PENDING', candidates: [{ file: 'pic.webp', sha256: digest, picture }] }] }
const review = model => ({ configured_model: model, items: [{ word: 'shop', meaning: '가게', source: 'pic.webp', source_sha256: digest, picture, verdict: 'PASS', reason: 'Clear shop.' }] })
test('binds both reviews and preserves HOLD instead of passing it', () => {
  const reviews = [review('gpt-6.2-sol'), review('gpt-6.1-terra')]
  assert.equal(acceptedBindings(inventory, reviews, () => bytes).bindings.length, 1)
  reviews[0].items[0].picture = inventory.rows[0].picture
  assert.equal(acceptedBindings(inventory, reviews, () => bytes).bindings.length, 1)
  reviews[1].items[0].verdict = 'HOLD'
  assert.equal(acceptedBindings(inventory, reviews, () => bytes).bindings.length, 0)
})
test('rejects changed bytes, same models, missing reviews and wrong senses', () => {
  const reviews = () => [review('gpt-6.2-sol'), review('gpt-6.1-terra')]
  assert.throws(() => acceptedBindings(inventory, reviews(), () => Buffer.from('changed')))
  assert.throws(() => acceptedBindings(inventory, [review('gpt-6.2-sol'), review('gpt-6.2-sol')], () => bytes))
  const missing = reviews(); missing[1].items = []; assert.throws(() => acceptedBindings(inventory, missing, () => bytes))
  const sense = reviews(); sense[1].items[0].meaning = '쇼핑하다'; assert.throws(() => acceptedBindings(inventory, sense, () => bytes))
  const coordinates = reviews(); coordinates[1].items[0].picture = { ...picture, x: 1 }; assert.throws(() => acceptedBindings(inventory, coordinates, () => bytes))
})
