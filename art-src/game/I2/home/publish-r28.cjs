// art-src/game/I2/home/publish-r28.cjs
// Publish only candidates bound to two existing, explicitly selected review models.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../../..')
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
const plan = JSON.parse(fs.readFileSync(path.join(__dirname, 'production-r28.json'), 'utf8'))
const models = { terra: 'gpt-6.1-terra', sol: 'gpt-6.2-sol' }
const pending = plan.items.map(item => {
  const png = item.candidates.find(file => file.path.endsWith('.png'))
  const webp = item.candidates.find(file => file.path.endsWith('.webp'))
  const reviews = Object.entries(models).map(([judge, model]) => {
    const file = `art-src/game/I2/home/judge/${judge}-${item.asset}-final.json`
    const bytes = fs.readFileSync(path.join(root, file))
    const review = JSON.parse(bytes)
    if (review.verdict !== 'PASS' || review.input_sha256 !== webp.sha256 || review.source_png_sha256 !== png.sha256 || review.configured_model !== model) throw Error(`Unaccepted review: ${file}`)
    return { path: file, sha256: sha(bytes), git_sha256: sha(Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'))), verdict: review.verdict, configured_model: model, model_binding: 'existing controller-selected session; original explicit selector', response_model: null }
  })
  const files = [png, webp].map(candidate => {
    const bytes = fs.readFileSync(path.join(root, candidate.path))
    if (sha(bytes) !== candidate.sha256) throw Error(`Candidate changed: ${candidate.path}`)
    const ext = path.extname(candidate.path)
    const file = ext === '.png' ? `art-src/game/I2/home/${item.asset}.png` : `apps/web/public/kids/papercut/${item.asset}.webp`
    if (fs.existsSync(path.join(root, file)) && sha(fs.readFileSync(path.join(root, file))) !== candidate.sha256) throw Error(`Existing delivery differs: ${file}`)
    return { ...candidate, path: file, source_candidate: candidate.path, bytes_buffer: bytes }
  })
  return { item, reviews, files }
})
// Every review and byte is checked before the first delivery write.
if (process.argv.includes('--check')) { console.log(`Verified ${pending.length} byte-bound candidate pairs without publishing`); process.exit(0) }
for (const { item, reviews, files } of pending) {
  for (const file of files) fs.writeFileSync(path.join(root, file.path), file.bytes_buffer)
  const receipt = { type: 'ai_review_art_delivery', asset: item.asset, logical_artworks: 1, production_tool: 'image_gen', production_model_variant: null, reviews, files: files.map(({ bytes_buffer, ...file }) => { void bytes_buffer; return file }), app_connected: false, scope: 'Original PNG and final WebP acceptance; app display is separate.' }
  fs.writeFileSync(path.join(__dirname, `delivery-${item.asset}.json`), JSON.stringify(receipt, null, 2) + '\n')
}
console.log(`Published ${pending.length} reviewed home layers; historical originals unchanged`)
