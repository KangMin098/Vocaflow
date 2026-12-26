// art-src/game/I2/home/prepare-r28.cjs
// Preserve tool outputs and encode candidates; never writes app assets or old art.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(root, 'apps/web')] }))
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
const raw = {
  'home2-far': 'D:/cx/generated_images/01a2b1cc-cd60-7903-aca8-a0f8c9d1520f/exec-6d5a0a7e-0e92-4eb0-a633-a3c79c9d29fe.png',
  'home2-mid': 'D:/cx/generated_images/01a2b1cc-cd60-7903-aca8-a0f8c9d1520f/exec-6e9a24da-3534-4760-9bee-5dd269ded688.png',
}
function retain(file, bytes) {
  if (fs.existsSync(file)) {
    if (sha(fs.readFileSync(file)) !== sha(bytes)) throw Error(`Preserved candidate differs: ${file}`)
  } else fs.writeFileSync(file, bytes)
}
;(async () => {
  const plan = JSON.parse(fs.readFileSync(path.join(__dirname, 'production-r28.json'), 'utf8'))
  fs.mkdirSync(path.join(__dirname, '_wip'), { recursive: true })
  for (const item of plan.items) {
    const png = fs.readFileSync(raw[item.asset])
    const meta = await sharp(png).metadata()
    if (meta.width !== 1536 || meta.height !== 1024) throw Error(`Wrong dimensions: ${item.asset}`)
    const webp = await sharp(png).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toBuffer()
    const candidates = []
    for (const [ext, bytes] of [['png', png], ['webp', webp]]) {
      const relative = `art-src/game/I2/home/_wip/${item.asset}.r1.${ext}`
      retain(path.join(root, relative), bytes)
      const decoded = await sharp(bytes).ensureAlpha().raw().toBuffer()
      let min = 255, max = 0
      for (let i = 3; i < decoded.length; i += 4) { min = Math.min(min, decoded[i]); max = Math.max(max, decoded[i]) }
      if (item.transparent ? min !== 0 || max < 250 : min !== 255) throw Error(`Invalid alpha: ${relative}`)
      candidates.push({ path: relative, sha256: sha(bytes), bytes: bytes.length, size: [meta.width, meta.height], alpha: [min, max] })
    }
    Object.assign(item, { raw_output: raw[item.asset], generation_calls: 0, edit_calls: 1, candidates })
  }
  plan.status = 'INDEPENDENT_REVIEW_PENDING'
  plan.references = ['art-src/game/ref/ref-pip.png', 'art-src/game/ref/ref-island1.r2.png', 'art-src/game/ref/ref-props.png', 'art-src/game/E/home1-far.png', 'art-src/game/E/home1-mid.png', 'art-src/game/E/home1-front.png'].map(file => ({ path: file, sha256: sha(fs.readFileSync(path.join(root, file))) }))
  fs.writeFileSync(path.join(__dirname, 'production-r28.json'), JSON.stringify(plan, null, 2) + '\n')
  console.log(JSON.stringify(plan.items.map(item => ({ asset: item.asset, candidates: item.candidates }))))
})().catch(error => { console.error(error.message); process.exitCode = 1 })
