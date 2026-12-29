// art-src/game/phonics-new-r34/deliver.test.cjs
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto')
const { acceptedCards } = require('./deliver.cjs')
const bytes = Buffer.from('candidate'), hash = crypto.createHash('sha256').update(bytes).digest('hex')
const plan = { items: [{ word: 'wash', meanings: ['씻다'], technical_ok: true, candidates: [{ path: 'wash.png', sha256: hash }, { path: 'wash.webp', sha256: hash }], references: [] }] }
const review = model => ({ configured_model: model, items: [{ word: 'wash', meaning: '씻다', source_png: 'wash.png', source_png_sha256: hash, input_webp: 'wash.webp', input_sha256: hash, verdict: 'PASS' }] })
test('publishes intersection only and keeps blocked items separate', () => {
  const reviews = [review('gpt-6.2-sol'), review('gpt-6.1-terra')]
  assert.equal(acceptedCards(plan, reviews, () => bytes).accepted.length, 1)
  reviews[1].items[0].verdict = 'HOLD'
  assert.equal(acceptedCards(plan, reviews, () => bytes).blocked.length, 1)
})
test('rejects same models, altered input and another meaning', () => {
  const reviews = () => [review('gpt-6.2-sol'), review('gpt-6.1-terra')]
  assert.throws(() => acceptedCards(plan, [review('gpt-6.2-sol'), review('gpt-6.2-sol')], () => bytes))
  assert.throws(() => acceptedCards(plan, reviews(), () => Buffer.from('changed')))
  const wrong = reviews(); wrong[1].items[0].meaning = '목욕하다'; assert.throws(() => acceptedCards(plan, wrong, () => bytes))
})
