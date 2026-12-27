// art-src/game/phonics-context-r35/prepare.cjs
// Bind semantic proposals to current authored display groups and existing bytes.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), Module = require('node:module')
const root = path.resolve(__dirname, '../../..'), out = path.join(root, 'output/phonics-context/r35')
const req = Module.createRequire(path.join(root, 'apps/web/package.json')), sharp = req('sharp')
const bytes = p => fs.readFileSync(path.join(root, p)), sha = b => crypto.createHash('sha256').update(b).digest('hex'), read = p => JSON.parse(bytes(p))
const input = read('output/phonics-context/r35/contexts.json'), manifest = read('output/phonics-context/r35/current-factory.json').manifest
const stock = read('output/phonics-context/r35/stock.json'), prior = [...read('apps/web/src/lib/play-content/reviewed-phonics-pictures.generated.json'), ...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r34.generated.json')]
const proposals = bytes('art-src/game/phonics-context-r35/meaning-design.txt').toString('utf8').split(/\r?\n/).filter(s => s && !s.startsWith('#')).map(s => { const [word, definition, contrast, minimum_art, alias] = s.split('|'); return { word, definition, contrast, minimum_art, alias: alias || null } })
if (proposals.length !== 114 || new Set(proposals.map(r => r.word)).size !== 114 || input.rows.some(r => !proposals.some(p => p.word === r.word))) throw Error('Exact 114 unique meanings required')
const flat = src => src.replace(/\/kids\/media\/(curriculum\/(objects|things|colors|numbers|animals)|expansion\/words-[123])\.webp$/, '/kids/media/$1.svg')
function visible(w) { const row = prior.find(r => r.word === w.word && r.meanings.includes(w.ko) && JSON.stringify(r.original) === JSON.stringify(w.picture)); const p = row?.picture ?? w.picture; return p ? { ...p, src: flat(p.src) } : null }
const groups = []
function scan(value, id, role, field = '$', kind = '') {
  if (Array.isArray(value)) { if (value.length && value.every(v => v && typeof v === 'object' && v.word && v.picture)) groups.push({ id, role, kind, field, words: value.map(v => ({ word: v.word, meaning: v.ko, picture: visible(v) })) }); value.forEach((v, i) => scan(v, id, role, `${field}[${i}]`, kind)) }
  else if (value && typeof value === 'object') for (const [key, v] of Object.entries(value)) scan(v, id, role, field + '.' + key, kind)
}
for (const c of manifest.courses) for (const a of c.activities) scan(a, a.id, 'learning', '$', a.kind)
for (const q of manifest.quizzes) scan(q, q.id, 'assessment', '$', 'unit-quiz')
;(async () => {
  const rows = []
  for (const context of input.rows) {
    const proposal = proposals.find(r => r.word === context.word)
    let candidate = null
    if (proposal.alias?.startsWith('r22:')) {
      const word = proposal.alias.slice(4), file = `art-src/game/words-isl3/_wip/r22/out/pics/${word}.webp`, b = bytes(file), m = await sharp(b).metadata()
      candidate = { source_word: word, file, sha256: sha(b), picture: { src: `/kids/media/phonics-island/pics/reviewed-r35/${context.word}.webp`, x: 0, y: 0, columns: 1, rows: 1 }, size: [m.width, m.height], copy_required: true, source_picture: { x: 0, y: 0, columns: 1, rows: 1 } }
    } else if (proposal.alias) {
      const source = stock.find(s => s.word === proposal.alias)
      if (!source) throw Error('Missing existing candidate: ' + proposal.alias)
      candidate = { source_word: proposal.alias, file: source.file, sha256: source.sha256, picture: source.picture, size: source.cell_size, copy_required: false, source_picture: source.picture }
    }
    rows.push({ word: context.word, meanings: context.meanings, original: context.original, definition: proposal.definition, contrast: proposal.contrast, minimum_art: proposal.minimum_art, candidate, uses: context.uses, display_groups: groups.filter(g => g.words.some(w => w.word === context.word)), prior_review: context.prior_review })
  }
  for (const row of rows) {
    row.picture_collisions = []
    if (!row.candidate) continue
    for (const group of row.display_groups) for (const word of group.words) {
      if (word.word === row.word) continue
      const planned = rows.find(r => r.word === word.word)?.candidate?.picture
      if (JSON.stringify(planned ?? word.picture) === JSON.stringify(row.candidate.picture)) row.picture_collisions.push({ id: group.id, field: group.field, other_word: word.word })
    }
  }
  const files = ['apps/web/src/lib/play-content/phonics-island.ts', 'apps/web/src/lib/play-content/letter-frames.ts', 'apps/web/src/lib/play-content/curriculum-plan.ts', 'art-src/game/phonics-reuse-r33/inventory.json', 'art-src/game/phonics-new-r34/delivery.json', 'output/phonics-context/r35/current-factory.json', 'output/phonics-context/r35/contexts.json', 'art-src/game/phonics-context-r35/meaning-design.txt']
  const candidates = rows.filter(r => r.candidate), previews = []
  for (let offset = 0; offset < candidates.length; offset += 12) {
    const cells = []
    for (const [i, row] of candidates.slice(offset, offset + 12).entries()) {
      const c = row.candidate, b = bytes(c.file), m = await sharp(b).metadata(), p = c.source_picture, w = Math.floor(m.width / p.columns), h = Math.floor(m.height / p.rows)
      const img = await sharp(b).extract({ left: w * p.x, top: h * p.y, width: w, height: h }).resize(236, 180, { fit: 'inside' }).png().toBuffer(), meta = await sharp(img).metadata(), x = i % 4 * 270, y = Math.floor(i / 4) * 235
      cells.push({ input: img, left: x + Math.floor((270 - meta.width) / 2), top: y + 32 })
      cells.push({ input: Buffer.from(`<svg width="270" height="28"><text x="8" y="20" font-size="16">${row.word} ← ${c.source_word}</text></svg>`), left: x, top: y })
    }
    const file = `output/phonics-context/r35/candidates-${offset / 12 + 1}.png`
    await sharp({ create: { width: 1080, height: 705, channels: 4, background: '#f3f2eb' } }).composite(cells).png().toFile(path.join(root, file)); previews.push({ path: file, sha256: sha(bytes(file)) })
  }
  const result = { round: 35, scope: 'Current exact local learning/assessment meanings, display groups and old-file reuse proposals. No generated art, DB or authored answer changes.', production_model_variant: null, sources: files.map(file => ({ path: file, sha256: sha(bytes(file)) })), previews, rows }
  fs.writeFileSync(path.join(__dirname, 'input.json'), JSON.stringify(result, null, 2) + '\n')
  console.log(JSON.stringify({ meanings: rows.length, candidates: candidates.length, collision_words: candidates.filter(r => r.picture_collisions.length).map(r => r.word), no_candidate: rows.filter(r => !r.candidate).length }))
})().catch(e => { console.error(e); process.exitCode = 1 })
