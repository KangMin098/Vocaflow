// art-src/game/stage/deliver-r32.cjs
// Prepare four non-destructive edits; publish only byte-bound independent PASSes.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(root, 'apps/web')] }))
const { reviewedAssets } = require('../tools/register-reviewed.cjs')
const sha = b => crypto.createHash('sha256').update(b).digest('hex')
const planFile = path.join(__dirname, 'production-r32.json')
const retain = (file, bytes) => {
  const dest = path.join(root, file)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  if (fs.existsSync(dest) && sha(fs.readFileSync(dest)) !== sha(bytes)) throw Error('Existing bytes differ: ' + file)
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, bytes)
}
;(async () => {
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  if (process.argv.includes('--prepare')) {
    for (const item of plan.items) {
      const png = fs.readFileSync(item.raw_output), meta = await sharp(png).metadata()
      const stats = await sharp(png).ensureAlpha().stats()
      if (meta.width !== 1536 || meta.height !== 1024 || (meta.hasAlpha && stats.channels[3]?.min !== 255)) throw Error('Expected opaque 1536x1024: ' + item.asset)
      const webp = await sharp(png).webp({ quality: 90, effort: 6 }).toBuffer()
      item.candidates = [['png', png], ['webp', webp]].map(([ext, bytes]) => {
        const file = `art-src/game/stage/_wip/r32/${item.asset}.${ext}`
        retain(file, bytes)
        return { path: file, sha256: sha(bytes), bytes: bytes.length, size: [1536, 1024] }
      })
      item.references = item.reference_inputs.map(file => ({ path: file, sha256: sha(fs.readFileSync(path.join(root, file))) }))
      item.status = 'INDEPENDENT_REVIEW_PENDING'
      item.edit_calls = 1
    }
    fs.writeFileSync(planFile, JSON.stringify(plan, null, 2) + '\n')
    console.log('Prepared four edits, originals unchanged'); return
  }
  let published = 0
  for (const item of plan.items) {
    const png = item.candidates.find(x => x.path.endsWith('.png')), webp = item.candidates.find(x => x.path.endsWith('.webp'))
    const reviews = Object.entries({ sol: 'gpt-6.2-sol', terra: 'gpt-6.1-terra' }).map(([name, model]) => {
      const file = `art-src/game/stage/judge/${name}-${item.asset}-r32.json`
      const bytes = fs.readFileSync(path.join(root, file)), review = JSON.parse(bytes)
      if (review.configured_model !== model || review.input_sha256 !== webp.sha256 || review.source_png_sha256 !== png.sha256) throw Error('Review binding differs: ' + file)
      return { path: file, sha256: sha(bytes), git_sha256: sha(Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'))), verdict: review.verdict, configured_model: model, response_model: null }
    })
    if (reviews.some(x => x.verdict !== 'PASS')) { console.log('Not published: ' + item.asset); continue }
    reviewedAssets(root, [{ asset: item.asset, files: item.candidates, reviews }])
    for (const ref of item.references) if (sha(fs.readFileSync(path.join(root, ref.path))) !== ref.sha256) throw Error('Reference changed: ' + ref.path)
    const files = item.candidates.map(row => ({ ...row, source_candidate: row.path, path: row.path.endsWith('.png') ? `art-src/game/I${item.island}/stage/${item.asset}.png` : `apps/web/public/kids/papercut/${item.asset}.webp` }))
    if (process.argv.includes('--publish')) {
      for (const row of files) retain(row.path, fs.readFileSync(path.join(root, row.source_candidate)))
      const receipt = { type: 'ai_review_art_delivery', asset: item.asset, reviews, files, logical_artworks: 1, production_tool: 'image_gen', production_model_variant: null, scope: 'Artwork acceptance; app display independently reviewed separately.' }
      reviewedAssets(root, [receipt])
      const receiptFile = `art-src/game/I${item.island}/stage/delivery-${item.scene}-r32.json`
      retain(receiptFile, Buffer.from(JSON.stringify(receipt, null, 2) + '\n'))
    }
    published++
  }
  console.log(`${published}/4 reviewed variants ${process.argv.includes('--publish') ? 'published' : 'verified without writes'}`)
})().catch(e => { console.error(e); process.exitCode = 1 })
