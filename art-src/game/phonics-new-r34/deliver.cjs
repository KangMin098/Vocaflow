// art-src/game/phonics-new-r34/deliver.cjs
// Publish exact candidate bytes only when both independent models accept them.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../..')
const sha = b => crypto.createHash('sha256').update(b).digest('hex')
function acceptedCards(plan, reviews, readBytes) {
  const models = reviews.map(r => r.configured_model)
  if (models.length !== 2 || new Set(models).size !== 2 || !models.includes('gpt-6.2-sol') || !models.includes('gpt-6.1-terra')) throw Error('Two explicitly selected independent models required')
  const tables = reviews.map(r => {
    const map = new Map(r.items.map(item => [item.word, item]))
    if (map.size !== r.items.length || map.size !== plan.items.length) throw Error('Review must cover the exact unique planned words')
    return map
  })
  const accepted = [], blocked = []
  for (const item of plan.items) {
    const png = item.candidates?.find(c => c.path.endsWith('.png')), webp = item.candidates?.find(c => c.path.endsWith('.webp'))
    if (!png || !webp) throw Error('Candidate missing: ' + item.word)
    for (const row of [png, webp, ...(item.references ?? [])]) if (sha(readBytes(row.path)) !== row.sha256) throw Error('Candidate/reference bytes changed: ' + row.path)
    const votes = tables.map(t => t.get(item.word))
    for (const vote of votes) {
      if (!vote || !item.meanings.includes(vote.meaning) || vote.source_png !== png.path || vote.source_png_sha256 !== png.sha256 || vote.input_webp !== webp.path || vote.input_sha256 !== webp.sha256) throw Error('Unbound review: ' + item.word)
      if (!['PASS', 'HOLD', 'FAIL'].includes(vote.verdict)) throw Error('Unknown verdict: ' + item.word)
    }
    if (item.technical_ok && votes.every(v => v.verdict === 'PASS')) accepted.push({ item, png, webp })
    else blocked.push({ word: item.word, meanings: item.meanings, technical_ok: item.technical_ok, votes: votes.map((v, i) => ({ model: models[i], verdict: v.verdict, reason: v.reason })) })
  }
  return { accepted, blocked }
}
module.exports = { acceptedCards }
if (require.main === module) {
  const read = file => fs.readFileSync(path.join(root, file))
  const plan = JSON.parse(read('art-src/game/phonics-new-r34/production.json'))
  const reviews = ['sol', 'terra'].map(name => JSON.parse(read(`art-src/game/phonics-new-r34/judge/${name}-art.json`)))
  const { accepted, blocked } = acceptedCards(plan, reviews, read)
  const baseReceipt = JSON.parse(read('art-src/game/phonics-reuse-r33/delivery.json'))
  if (sha(read(baseReceipt.generated.path)) !== baseReceipt.generated.sha256) throw Error('Accepted R33 table changed')
  const base = JSON.parse(read(baseReceipt.generated.path))
  const files = [], bindings = []
  for (const { item, png, webp } of accepted) {
    if (base.some(row => row.word === item.word)) throw Error('R33 word must not be replaced')
    const destinations = [`art-src/game/phonics-new-r34/assets/${item.word}.png`, `apps/web/public/kids/media/phonics-island/pics/reviewed-r34/${item.word}.webp`]
    for (const [i, row] of [png, webp].entries()) {
      const file = destinations[i], target = path.join(root, file)
      if (fs.existsSync(target) && sha(fs.readFileSync(target)) !== row.sha256) throw Error('Existing delivery differs: ' + file)
      if (process.argv.includes('--publish')) { fs.mkdirSync(path.dirname(target), { recursive: true }); if (!fs.existsSync(target)) fs.writeFileSync(target, read(row.path)) }
      if (!fs.existsSync(target) || sha(fs.readFileSync(target)) !== row.sha256) throw Error('Unpublished or changed final bytes: ' + file)
      files.push({ path: file, sha256: row.sha256, bytes: row.bytes, size: row.size, source_candidate: row.path })
    }
    bindings.push({ word: item.word, meanings: item.meanings, original: item.original, picture: { src: destinations[1].slice('apps/web/public'.length), x: 0, y: 0, columns: 1, rows: 1 }, source_sha256: webp.sha256 })
  }
  const generated = 'apps/web/src/lib/play-content/reviewed-phonics-pictures-r34.generated.json'
  const expected = Buffer.from(JSON.stringify(bindings, null, 2) + '\n')
  if (process.argv.includes('--publish')) fs.writeFileSync(path.join(root, generated), expected)
  if (!fs.existsSync(path.join(root, generated)) || sha(read(generated)) !== sha(expected)) throw Error('Generated R34 display bindings changed')
  if (process.argv.includes('--publish')) {
    const records = ['sol', 'terra'].map((name, i) => {
      const file = `art-src/game/phonics-new-r34/judge/${name}-art.json`, bytes = read(file)
      return { path: file, sha256: sha(bytes), git_sha256: sha(Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'))), configured_model: reviews[i].configured_model, response_model: null }
    })
    fs.writeFileSync(path.join(__dirname, 'delivery.json'), JSON.stringify({ round: 34, scope: 'New accepted word artwork and exact display bindings; app acceptance separate', production_tool: 'image_gen', production_model_variant: null, reviews: records, files, generated: { path: generated, sha256: sha(expected) }, accepted: bindings, blocked, preserved_r33: baseReceipt.generated }, null, 2) + '\n')
  }
  console.log(JSON.stringify({ accepted: bindings.length, blocked: blocked.length, files: files.length, preserved_r33: base.length }))
}
