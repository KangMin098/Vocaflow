// art-src/game/I2/stage/deliver-r31.cjs
// Prepare one variant; reuse the existing review gate before publishing exact bytes.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(root, 'apps/web')] }))
const { reviewedAssets } = require('../../tools/register-reviewed.cjs')
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
const island = process.argv.includes('--island=3') ? 3 : 2
const work = island === 3 ? path.resolve(__dirname, '../../I3/stage') : __dirname
const planFile = path.join(work, 'production-r31.json')
function retain(file, bytes) {
  const dest = path.join(root, file)
  if (fs.existsSync(dest) && sha(fs.readFileSync(dest)) !== sha(bytes)) throw Error(`Existing file differs: ${file}`)
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, bytes)
}
;(async () => {
  const p = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  if (process.argv.includes('--prepare')) {
    const raw = p.raw_output ?? 'D:/cx/generated_images/01a2b1cc-cd60-7903-aca8-a0f8c9d1520f/exec-2c425631-8f2e-42dd-b2d1-72d46ec8e5ba.png'
    const png = fs.readFileSync(raw), meta = await sharp(png).metadata()
    const stats = await sharp(png).ensureAlpha().stats()
    if (meta.width !== 1536 || meta.height !== 1024 || (meta.hasAlpha && stats.channels[3]?.min !== 255)) throw Error('Expected opaque 1536x1024 stage')
    const webp = await sharp(png).webp({ quality: 90, effort: 6 }).toBuffer()
    fs.mkdirSync(path.join(work, '_wip'), { recursive: true })
    p.candidates = [['png', png], ['webp', webp]].map(([ext, bytes]) => {
      const file = `art-src/game/I${island}/stage/_wip/${p.asset}.r1.${ext}`
      retain(file, bytes)
      return { path: file, sha256: sha(bytes), bytes: bytes.length, size: [1536, 1024] }
    })
    p.references = (p.reference_inputs ?? ['art-src/game/F/stage-stump-island1.png', 'art-src/game/I2/home/home2-mid.png', 'art-src/game/ref/ref-pip.png', 'art-src/game/ref/ref-island1.r2.png', 'art-src/game/ref/ref-props.png']).map(file => ({ path: file, sha256: sha(fs.readFileSync(path.join(root, file))) }))
    Object.assign(p, { raw_output: raw, edit_calls: 1, status: 'INDEPENDENT_REVIEW_PENDING' })
    fs.writeFileSync(planFile, JSON.stringify(p, null, 2) + '\n')
    console.log(JSON.stringify(p.candidates)); return
  }
  const png = p.candidates.find(row => row.path.endsWith('.png')), webp = p.candidates.find(row => row.path.endsWith('.webp'))
  const reviews = Object.entries({ terra: 'gpt-6.1-terra', sol: 'gpt-6.2-sol' }).map(([judge, model]) => {
    const file = `art-src/game/I${island}/stage/judge/${judge}-${p.asset}-final.json`, bytes = fs.readFileSync(path.join(root, file)), review = JSON.parse(bytes)
    if (review.configured_model !== model || review.input_sha256 !== webp.sha256 || review.source_png_sha256 !== png.sha256) throw Error(`Review identity or input mismatch: ${file}`)
    return { path: file, sha256: sha(bytes), git_sha256: sha(Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'))), verdict: review.verdict, configured_model: model, response_model: null }
  })
  const candidate = { asset: p.asset, reviews, files: p.candidates }
  reviewedAssets(root, [candidate])
  for (const ref of p.references) if (sha(fs.readFileSync(path.join(root, ref.path))) !== ref.sha256) throw Error(`Reference changed: ${ref.path}`)
  const files = p.candidates.map(row => ({ ...row, source_candidate: row.path, path: row.path.endsWith('.png') ? `art-src/game/I${island}/stage/${p.asset}.png` : `apps/web/public/kids/papercut/${p.asset}.webp` }))
  for (const file of files) if (fs.existsSync(path.join(root, file.path)) && sha(fs.readFileSync(path.join(root, file.path))) !== file.sha256) throw Error(`Existing delivery differs: ${file.path}`)
  if (!process.argv.includes('--publish')) { console.log('Candidate, references and two model reviews verified without writes'); return }
  for (const file of files) retain(file.path, fs.readFileSync(path.join(root, file.source_candidate)))
  const receipt = { type: 'ai_review_art_delivery', ...candidate, files, logical_artworks: 1, production_tool: 'image_gen', production_model_variant: null, app_connected: false, scope: 'Original and encoded artwork acceptance; app display is separate.' }
  reviewedAssets(root, [receipt])
  fs.writeFileSync(path.join(work, 'delivery.json'), JSON.stringify(receipt, null, 2) + '\n')
  console.log('Published one reviewed variant; original stage unchanged')
})().catch(error => { console.error(error.message); process.exitCode = 1 })
