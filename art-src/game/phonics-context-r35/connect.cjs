// art-src/game/phonics-context-r35/connect.cjs
// Reuse unchanged source bytes only with two bound meaning/art acceptances.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../..'), prefix = 'art-src/game/phonics-context-r35/'
const sha = b => crypto.createHash('sha256').update(b).digest('hex')
const samePicture = (a, b) => !!a && !!b && ['src', 'x', 'y', 'columns', 'rows'].every(k => a[k] === b[k])
function select(input, reviews, read, inputPath = prefix + 'input.json') {
  if (reviews.length !== 2 || new Set(reviews.map(r => r.configured_model)).size !== 2 || !['gpt-6.2-sol', 'gpt-6.1-terra'].every(m => reviews.some(r => r.configured_model === m))) throw Error('Two independently selected models required')
  const tables = reviews.map(r => {
    if (r.input_sha256 !== sha(read(inputPath))) throw Error('Review input changed')
    const map = new Map(r.items.map(i => [i.word, i]))
    if (map.size !== input.rows.length || map.size !== r.items.length) throw Error('Exact unique review coverage required')
    return map
  })
  for (const source of input.sources) if (sha(read(source.path)) !== source.sha256) throw Error('Authored input/provenance changed: ' + source.path)
  const accepted = [], remaining = []
  for (const row of input.rows) {
    const votes = tables.map(t => t.get(row.word))
    for (const vote of votes) {
      if (!vote || !row.meanings.includes(vote.meaning) || !['PASS', 'HOLD'].includes(vote.design_verdict) || !['PASS', 'HOLD', 'FAIL', 'NOT_AVAILABLE'].includes(vote.reuse_verdict)) throw Error('Invalid review: ' + row.word)
      if (row.candidate && (vote.source_file !== row.candidate.file || vote.source_sha256 !== row.candidate.sha256 || !samePicture(vote.source_picture, row.candidate.source_picture))) throw Error('Source/cell not bound: ' + row.word)
      if (!row.candidate && vote.reuse_verdict !== 'NOT_AVAILABLE') throw Error('Missing art cannot pass: ' + row.word)
    }
    if (row.candidate && sha(read(row.candidate.file)) !== row.candidate.sha256) throw Error('Existing source changed: ' + row.word)
    if (row.candidate?.comparison_file && sha(read(row.candidate.comparison_file)) !== row.candidate.comparison_sha256) throw Error('Comparison source changed: ' + row.word)
    const designPassed = votes.every(v => v.design_verdict === 'PASS')
    if (designPassed && row.candidate && !row.picture_collisions.length && votes.every(v => v.reuse_verdict === 'PASS')) accepted.push(row)
    else remaining.push({ word: row.word, meanings: row.meanings, definition: row.definition, contrast: row.contrast, minimum_art: row.minimum_art, status: designPassed ? 'NEW_CONTEXT_ART_REQUIRED' : 'DESIGN_HOLD', candidate_file: row.candidate?.file ?? null, picture_collisions: row.picture_collisions, votes: votes.map((v, i) => ({ model: reviews[i].configured_model, design_verdict: v.design_verdict, reuse_verdict: v.reuse_verdict, reason: v.reason, design_reason: v.design_reason })), uses: row.uses })
  }
  return { accepted, remaining }
}
module.exports = { select }
if (require.main === module) {
  const read = p => fs.readFileSync(path.join(root, p)), json = p => JSON.parse(read(p))
  const inputPath = prefix + 'input-final.json'
  const input = json(inputPath), reviews = ['sol', 'terra'].map(n => json(prefix + `judge/${n}-final-context.json`))
  const result = select(input, reviews, read, inputPath)
  const previous = ['art-src/game/phonics-reuse-r33/delivery.json', 'art-src/game/phonics-new-r34/delivery.json'].map(p => json(p).generated)
  const preserved = previous.map(r => { if (sha(read(r.path)) !== r.sha256) throw Error('Previous approved binding changed'); return r })
  const oldWords = new Set(previous.flatMap(p => json(p.path).map(r => r.word)))
  const bindings = [], files = []
  for (const row of result.accepted) {
    if (oldWords.has(row.word)) throw Error('Existing accepted word must not be replaced')
    const c = row.candidate, file = c.copy_required ? 'apps/web/public' + c.picture.src : c.file
    if (c.copy_required && process.argv.includes('--publish')) {
      const target = path.join(root, file); fs.mkdirSync(path.dirname(target), { recursive: true })
      if (fs.existsSync(target) && sha(read(file)) !== c.sha256) throw Error('Different final file already exists')
      if (!fs.existsSync(target)) fs.writeFileSync(target, read(c.file))
    }
    if (!fs.existsSync(path.join(root, file)) || sha(read(file)) !== c.sha256) throw Error('Final existing bytes differ: ' + file)
    files.push({ word: row.word, source: c.file, path: file, sha256: c.sha256, copied: c.copy_required, ...(c.comparison_file ? { comparison: { path: c.comparison_file, sha256: c.comparison_sha256 } } : {}) })
    bindings.push({ word: row.word, meanings: row.meanings, original: row.original, picture: c.picture, source_sha256: c.sha256, ...(c.pictureCue ? { pictureCue: c.pictureCue } : {}), ...(c.comparisonPicture ? { comparisonPicture: c.comparisonPicture } : {}) })
  }
  const generated = 'apps/web/src/lib/play-content/reviewed-phonics-pictures-r35.generated.json', expected = Buffer.from(JSON.stringify(bindings, null, 2) + '\n')
  if (process.argv.includes('--publish')) {
    fs.writeFileSync(path.join(root, generated), expected)
    const reviewFiles = ['sol', 'terra'].map((n, i) => { const file = prefix + `judge/${n}-final-context.json`, b = read(file); return { path: file, sha256: sha(b), git_sha256: sha(Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'))), configured_model: reviews[i].configured_model, response_model: null } })
    fs.writeFileSync(path.join(__dirname, 'delivery.json'), JSON.stringify({ round: 35, scope: 'Existing artwork reused for exact current meanings; no new artwork generated; app acceptance separate', input: { path: inputPath, sha256: sha(read(inputPath)) }, reviews: reviewFiles, preserved, files, generated: { path: generated, sha256: sha(expected) }, accepted: bindings }, null, 2) + '\n')
    fs.writeFileSync(path.join(__dirname, 'remaining.json'), JSON.stringify({ round: 35, new_context_art_required: result.remaining.filter(r => r.status === 'NEW_CONTEXT_ART_REQUIRED'), design_hold: result.remaining.filter(r => r.status === 'DESIGN_HOLD'), scope: 'New visual compositions/panels or diagrams needed after exact existing-stock review; not a request for one new single card per word', rows: result.remaining }, null, 2) + '\n')
  }
  if (!fs.existsSync(path.join(root, generated)) || sha(read(generated)) !== sha(expected)) throw Error('Unaccepted generated mapping')
  console.log(JSON.stringify({ meanings: input.rows.length, reused: bindings.length, copied_existing: files.filter(f => f.copied).length, remaining: result.remaining.length, design_hold: result.remaining.filter(r => r.status === 'DESIGN_HOLD').length }))
}
