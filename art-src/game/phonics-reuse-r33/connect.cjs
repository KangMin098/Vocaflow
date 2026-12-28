// art-src/game/phonics-reuse-r33/connect.cjs
// Gate display bindings by two independent source/meaning-bound reviews.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../..')
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
const pictureKey = p => [p.src, p.x, p.y, p.columns, p.rows].join('|')
function acceptedBindings(inventory, reviews, readBytes) {
  const models = reviews.map(r => r.configured_model)
  if (models.length !== 2 || new Set(models).size !== 2 || !models.includes('gpt-6.2-sol') || !models.includes('gpt-6.1-terra')) throw Error('Two distinct explicitly selected review models required')
  const candidates = inventory.rows.filter(r => r.reuse_state === 'REUSE_REVIEW_PENDING')
  const tables = reviews.map(review => {
    const table = new Map()
    for (const item of review.items) {
      if (table.has(item.word)) throw Error('Duplicate review word: ' + item.word)
      table.set(item.word, item)
    }
    if (table.size !== candidates.length) throw Error('Review does not cover the exact candidate set')
    return table
  })
  const bindings = [], pending = []
  for (const row of candidates) {
    const source = row.candidates[0], votes = tables.map(table => table.get(row.word))
    if (sha(readBytes(source.file)) !== source.sha256 || sha(readBytes(row.raster.file)) !== row.raster.sha256) throw Error('Changed source or original: ' + row.word)
    for (const vote of votes) {
      // Reviewers recorded either the original empty binding or the replacement
      // coordinates; the exact replacement file/hash and meaning are mandatory.
      if (!vote || vote.source !== source.file || vote.source_sha256 !== source.sha256 || !row.meanings.includes(vote.meaning) || ![pictureKey(source.picture), pictureKey(row.picture)].includes(pictureKey(vote.picture))) throw Error('Unbound source, meaning or picture review: ' + row.word)
      if (!['PASS', 'HOLD', 'FAIL'].includes(vote.verdict)) throw Error('Unknown verdict: ' + row.word)
    }
    if (votes.every(v => v.verdict === 'PASS')) bindings.push({ word: row.word, meanings: row.meanings, original: row.picture, picture: source.picture, source_sha256: source.sha256 })
    else pending.push({ word: row.word, meanings: row.meanings, original: row.picture, votes: votes.map(v => ({ model: models[votes.indexOf(v)], verdict: v.verdict, reason: v.reason })) })
  }
  return { bindings, pending }
}
module.exports = { acceptedBindings }
if (require.main === module) {
  const batches = [{ inventory: 'inventory.json', review: 'reuse' }]
  if (fs.existsSync(path.join(__dirname, 'supplement.json'))) batches.push({ inventory: 'supplement.json', review: 'supplement' })
  const result = { bindings: [], pending: [] }, records = [], inventories = [], seen = new Set()
  for (const batch of batches) {
    const inventoryFile = path.join(__dirname, batch.inventory)
    const inventory = JSON.parse(fs.readFileSync(inventoryFile, 'utf8'))
    const reviews = ['sol', 'terra'].map(name => JSON.parse(fs.readFileSync(path.join(__dirname, `judge/${name}-${batch.review}.json`), 'utf8')))
    const checked = acceptedBindings(inventory, reviews, file => fs.readFileSync(path.join(root, file)))
    for (const item of [...checked.bindings, ...checked.pending]) { if (seen.has(item.word)) throw Error('Duplicate binding across batches: ' + item.word); seen.add(item.word) }
    result.bindings.push(...checked.bindings); result.pending.push(...checked.pending)
    inventories.push({ path: `art-src/game/phonics-reuse-r33/${batch.inventory}`, sha256: sha(fs.readFileSync(inventoryFile)) })
    for (const [i, name] of ['sol', 'terra'].entries()) {
      const file = `art-src/game/phonics-reuse-r33/judge/${name}-${batch.review}.json`, bytes = fs.readFileSync(path.join(root, file))
      records.push({ path: file, sha256: sha(bytes), git_sha256: sha(Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'))), configured_model: reviews[i].configured_model, response_model: null })
    }
  }
  const target = 'apps/web/src/lib/play-content/reviewed-phonics-pictures.generated.json'
  const expected = JSON.stringify(result.bindings, null, 2) + '\n'
  if (!process.argv.includes('--write') && (!fs.existsSync(path.join(root, target)) || sha(fs.readFileSync(path.join(root, target))) !== sha(Buffer.from(expected)))) throw Error('Generated display bindings differ from independently accepted records')
  if (process.argv.includes('--write')) {
    fs.writeFileSync(path.join(root, target), expected)
    const receipt = { round: 33, scope: 'Display bindings only; existing media and authored course/quiz data unchanged', inventories, reviews: records, generated: { path: target, sha256: sha(fs.readFileSync(path.join(root, target))) }, accepted: result.bindings, pending: result.pending }
    fs.writeFileSync(path.join(__dirname, 'delivery.json'), JSON.stringify(receipt, null, 2) + '\n')
  }
  console.log(JSON.stringify({ accepted: result.bindings.length, not_accepted: result.pending.length, new_images: 0, media_bytes_changed: 0 }))
}
