// art-src/game/quality-r48/verify.cjs
// Local files only. Review packet and image hashes are independent of optional browser captures.
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../../..')
const bytes = file => readFileSync(path.join(root, file))
const hash = data => createHash('sha256').update(data).digest('hex')
const dir = 'art-src/game/quality-r48/'
const read = key => JSON.parse(bytes(dir + key + '.json'))
const records = JSON.parse(bytes('apps/web/src/lib/play-content/reviewed-phonics-pictures-r48.generated.json'))
function verify(key) {
  const input = read(key)
  const reviews = ['terra','sol'].map(id => read(id + '-' + key))
  const data = bytes(dir + key + '.json').toString().replaceAll('\r\n','\n')
  const digests = [hash(data), hash(data.replaceAll('\n','\r\n'))]
  assert.equal(new Set(reviews.map(v => v.selected_model)).size, 2)
  for (const review of reviews) assert.ok(digests.includes(review.input_sha256), key)
  return input.items.filter(item => {
    for (const file of [item.png, item.webp].filter(Boolean)) assert.equal(hash(bytes(file.path)), file.sha256)
    return reviews.every(review => {
      const vote = review.items.find(row => row.word === item.word)
      assert.equal(vote.webp_sha256, item.webp.sha256)
      if (item.png) assert.equal(vote.png_sha256, item.png.sha256)
      return vote.verdict === 'PASS'
    })
  })
}
const sources = ['context0','context2','context5'].flatMap(verify)
const displayed = verify('context-app')
assert.deepEqual(records, displayed.map(({ webp, ...binding }) => binding))
assert.equal(new Set(records.map(r => r.word)).size, records.length)
for (const row of records) {
  const item = sources.find(i => i.word === row.word)
  assert.deepEqual(item.original, row.original)
  assert.deepEqual(item.meanings, row.meanings)
  assert.equal(hash(bytes('apps/web/public' + row.picture.src)), item.webp.sha256)
  assert.ok(item.uses.some(u => u.visual && u.activity_id === read('targets')[row.word]))
}
console.log('Verified display and artwork bindings', records.length)

const cells = read('cells').cells
const held = new Set(read('holds').items.map(item => item.word))
assert.equal(new Set(cells.map(item => item.word)).size, cells.length)
for (const cell of cells) {
  assert.equal(held.has(cell.word), cell.display === null)
  if (cell.display) {
    const binding = JSON.parse(bytes(cell.table)).find(row => row.word === cell.word)
    assert.deepEqual(binding.original, cell.original)
    assert.equal('apps/web/public' + binding.picture.src, cell.display.path)
    assert.equal(hash(bytes(cell.display.path)), cell.display.sha256)
  }
}
console.log('Verified indexed words', cells.length, 'held', held.size)
