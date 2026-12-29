// art-src/game/phonics-context-r35/audit.cjs
// Freeze current local authored contexts and existing visible artwork; no DB/network.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module'), crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../..'), req = Module.createRequire(path.join(root, 'apps/web/package.json'))
const sharp = req('sharp'), esbuild = req(req.resolve('esbuild', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] }))
const out = path.join(root, 'output/phonics-context/r35'), sha = b => crypto.createHash('sha256').update(b).digest('hex')
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'))
;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const bundle = await esbuild.build({ stdin: { contents: "export {buildPhonicsIsland} from './apps/web/src/lib/play-content/phonics-island'; export {PLAY_WORDS} from './apps/web/src/lib/play-content/words'; export {LETTER_ISLAND_ART_ORDER,letterIslandWord} from './apps/web/src/lib/play-content/letter-island'; export {flatArt} from './apps/web/src/lib/play-content/flat-art';", resolveDir: root }, bundle: true, platform: 'node', format: 'cjs', write: false, tsconfig: path.join(root, 'apps/web/tsconfig.json'), plugins: [{ name: 'server-only', setup(build) { build.onResolve({ filter: /^server-only$/ }, () => ({ path: 'server-only', namespace: 'empty' })); build.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '' })) } }] })
  const m = new Module('r35-local', module); m.paths = module.paths; m._compile(bundle.outputFiles[0].text, 'r35-local.cjs')
  const lib = m.exports, manifest = lib.buildPhonicsIsland()
  fs.writeFileSync(path.join(out, 'current-factory.json'), JSON.stringify({ manifest }))
  const remaining = read('art-src/game/phonics-reuse-r33/remaining.json').context_design_required
  const inventory = read('art-src/game/phonics-reuse-r33/inventory.json')
  const activities = new Map(manifest.courses.flatMap(c => c.activities.map(a => [a.id, a])))
  const quizzes = new Map(manifest.quizzes.map(q => [q.id, q]))
  const prior = [...read('apps/web/src/lib/play-content/reviewed-phonics-pictures.generated.json'), ...read('apps/web/src/lib/play-content/reviewed-phonics-pictures-r34.generated.json')]
  const words = [...Object.values(lib.PLAY_WORDS), ...lib.LETTER_ISLAND_ART_ORDER.map(lib.letterIslandWord)]
  function collect(value) { if (Array.isArray(value)) value.forEach(collect); else if (value && typeof value === 'object') { if (value.word && value.picture) words.push(value); Object.values(value).forEach(collect) } }
  collect(manifest)
  const cache = new Map(), seen = new Set(), stock = []
  for (const word of words) {
    const replacement = prior.find(p => p.word === word.word && p.meanings.includes(word.ko) && JSON.stringify(p.original) === JSON.stringify(word.picture))
    const picture = replacement?.picture ?? word.picture
    if (!picture) continue
    const rendered = { ...picture, src: lib.flatArt(picture.src) }, file = 'apps/web/public' + rendered.src
    const key = JSON.stringify([word.word, rendered])
    if (seen.has(key) || !fs.existsSync(path.join(root, file))) continue
    seen.add(key)
    if (!cache.has(file)) { const bytes = fs.readFileSync(path.join(root, file)); cache.set(file, { bytes, meta: await sharp(bytes).metadata(), sha256: sha(bytes) }) }
    const src = cache.get(file), width = Math.floor(src.meta.width / rendered.columns), height = Math.floor(src.meta.height / rendered.rows)
    const image = await sharp(src.bytes).extract({ left: width * rendered.x, top: height * rendered.y, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    if (!image.data.some((v, i) => i % 4 === 3 && v > 0)) continue
    stock.push({ word: word.word, meaning: word.ko, picture: rendered, file, sha256: src.sha256, cell_size: [width, height] })
  }
  fs.writeFileSync(path.join(out, 'stock.json'), JSON.stringify(stock, null, 2) + '\n')
  const rows = remaining.map(r => {
    const original = inventory.rows.find(i => i.word === r.word)
    return { word: r.word, meanings: r.meanings, original: r.original, prior_review: r.review, uses: original.uses, contexts: [...new Set(original.uses.map(u => u.activity_id ?? u.quiz_id))].map(id => ({ id, body: activities.get(id) ?? quizzes.get(id) })) }
  })
  fs.writeFileSync(path.join(out, 'contexts.json'), JSON.stringify({ round: 35, rows }, null, 2) + '\n')
  console.log(JSON.stringify({ remaining: rows.length, stock: stock.length, units: manifest.units.length, courses: manifest.courses.length, quizzes: manifest.quizzes.length }))
  console.log(stock.map(s => s.word).sort().join(' '))
})().catch(e => { console.error(e); process.exitCode = 1 })
