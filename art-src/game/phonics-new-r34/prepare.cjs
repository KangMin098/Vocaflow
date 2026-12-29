// art-src/game/phonics-new-r34/prepare.cjs
// Preserve tool outputs; only resize/encode exact candidates for independent review.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../..'), sharp = require(require.resolve('sharp', { paths: [path.join(root, 'apps/web')] }))
const sha = b => crypto.createHash('sha256').update(b).digest('hex')
const arg = name => process.argv.find(v => v.startsWith(`--${name}=`))?.slice(name.length + 3)
;(async () => {
  const planFile = path.join(__dirname, 'production.json'), plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  const item = plan.items.find(r => r.word === arg('word'))
  if (!item || !arg('raw')) throw Error('Exact planned word and raw output required')
  const bytes = fs.readFileSync(arg('raw')), meta = await sharp(bytes).metadata()
  const folder = path.join(__dirname, '_wip'); fs.mkdirSync(folder, { recursive: true })
  const source = `art-src/game/phonics-new-r34/_wip/${item.word}.png`
  if (fs.existsSync(path.join(root, source)) && sha(fs.readFileSync(path.join(root, source))) !== sha(bytes)) throw Error('Existing candidate must not be overwritten')
  fs.writeFileSync(path.join(root, source), bytes)
  const webp = await sharp(bytes).resize({ width: 512, height: 512, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ lossless: true, effort: 4 }).toBuffer()
  const runtime = `art-src/game/phonics-new-r34/_wip/${item.word}.webp`; fs.writeFileSync(path.join(root, runtime), webp)
  const stats = await sharp(bytes).stats()
  item.raw_output = arg('raw')
  item.candidates = [{ path: source, sha256: sha(bytes), bytes: bytes.length, size: [meta.width, meta.height] }, { path: runtime, sha256: sha(webp), bytes: webp.length, size: [512, 512] }]
  item.technical_ok = meta.width >= 1024 && meta.height >= 1024 && meta.width === meta.height && meta.hasAlpha && stats.channels[3]?.min === 0 && stats.channels[3]?.max > 0
  item.status = item.technical_ok ? 'INDEPENDENT_REVIEW_PENDING' : 'TECHNICAL_HOLD'
  item.calls = 1
  item.references = item.reference_inputs.map(file => ({ path: file, sha256: sha(fs.readFileSync(path.join(root, file))) }))
  fs.writeFileSync(planFile, JSON.stringify(plan, null, 2) + '\n')
  console.log(JSON.stringify({ word: item.word, size: [meta.width, meta.height], transparent: meta.hasAlpha, technical_ok: item.technical_ok }))
})().catch(e => { console.error(e); process.exitCode = 1 })
