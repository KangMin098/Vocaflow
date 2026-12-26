// art-src/game/tools/register-reviewed.cjs
// Register byte-bound deliveries without re-encoding or deleting unrelated art.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const ROOT = path.resolve(__dirname, '../../..')
const RECEIPTS = ['art-src/game/I3/delivery.json', 'art-src/game/I2/home/delivery-home2-far.json', 'art-src/game/I2/home/delivery-home2-mid.json', 'art-src/game/I3/home/delivery.json', 'art-src/game/I2/stage/delivery.json', 'art-src/game/I3/stage/delivery.json', 'art-src/game/I2/stage/delivery-desk-r32.json', 'art-src/game/I2/stage/delivery-cave-r32.json', 'art-src/game/I3/stage/delivery-desk-r32.json', 'art-src/game/I3/stage/delivery-cave-r32.json']
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex')

function reviewedAssets(root = ROOT, receipts = RECEIPTS) {
  const assets = {}
  for (const input of receipts) {
    const file = typeof input === 'string' ? input : input.asset ?? 'candidate receipt'
    const receipt = typeof input === 'string' ? JSON.parse(fs.readFileSync(path.join(root, input), 'utf8')) : input
    const models = new Set()
    for (const row of receipt.reviews) {
      const bytes = fs.readFileSync(path.join(root, row.path))
      if (digest(bytes) !== row.git_sha256 && digest(bytes) !== row.sha256) throw Error(`Review bytes changed: ${row.path}`)
      const review = JSON.parse(bytes)
      if (row.verdict !== 'PASS' || review.verdict !== 'PASS' || row.configured_model !== review.configured_model) throw Error(`Review not accepted: ${row.path}`)
      const finalSha = review.input_sha256 ?? review.final_sha256
      if (!receipt.files.some(asset => asset.sha256 === finalSha)) throw Error(`Unbound review: ${row.path}`)
      models.add(row.configured_model)
    }
    if (receipt.reviews.length < 2 || models.size < 2) throw Error(`Two distinct tool-selected models required: ${file}`)
    for (const row of receipt.files) {
      const bytes = fs.readFileSync(path.join(root, row.path))
      if (digest(bytes) !== row.sha256) throw Error(`Art bytes changed: ${row.path}`)
      if (!row.path.startsWith('apps/web/public/kids/papercut/') || !row.path.endsWith('.webp')) continue
      if (!row.size?.every(n => Number.isInteger(n) && n > 0) || row.size.length !== 2 || row.bytes !== bytes.length) throw Error(`Invalid image metadata: ${row.path}`)
      const key = path.basename(row.path, '.webp')
      assets[key] = { src: row.path.slice('apps/web/public'.length), w: row.size[0], h: row.size[1], bytes: bytes.length }
    }
  }
  return assets
}

function registerOnly() {
  const assets = reviewedAssets()
  const file = path.join(ROOT, 'apps/web/src/components/kids/papercut/game-art/assets.generated.ts')
  let source = fs.readFileSync(file, 'utf8')
  for (const [key, asset] of Object.entries(assets)) {
    const line = `  '${key}': { src: '${asset.src}', w: ${asset.w}, h: ${asset.h}, bytes: ${asset.bytes} },`
    const pattern = new RegExp(`^  '${key}':.*$`, 'm')
    if (pattern.test(source)) source = source.replace(pattern, line)
    else {
      if (!source.includes('} as const')) throw Error('Asset registry terminator missing')
      source = source.replace('} as const', line + '\n} as const')
    }
  }
  fs.writeFileSync(file, source)
  console.log(`Registered ${Object.keys(assets).length} reviewed asset(s); image bytes unchanged`)
}
module.exports = { reviewedAssets }
if (require.main === module) registerOnly()
