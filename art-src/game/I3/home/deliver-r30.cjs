// art-src/game/I3/home/deliver-r30.cjs
// --prepare preserves one tool output; --check reads; --publish requires four bound reviews.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const root = path.resolve(__dirname, '../../../..')
const sharp = require(require.resolve('sharp', { paths: [path.join(root, 'apps/web')] }))
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
const planFile = path.join(__dirname, 'production-r30.json')
const models = { terra: 'gpt-6.1-terra', sol: 'gpt-6.2-sol' }
function retain(file, bytes) {
  const dest = path.join(root, file)
  if (fs.existsSync(dest) && sha(fs.readFileSync(dest)) !== sha(bytes)) throw Error(`Preserved file differs: ${file}`)
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, bytes)
}
async function describe(file) {
  const bytes = fs.readFileSync(path.join(root, file)), meta = await sharp(bytes).metadata()
  const pixels = await sharp(bytes).ensureAlpha().raw().toBuffer()
  let min = 255, max = 0
  for (let i = 3; i < pixels.length; i += 4) { min = Math.min(min, pixels[i]); max = Math.max(max, pixels[i]) }
  if (meta.width !== 1536 || meta.height !== 1024) throw Error(`Unexpected size: ${file}`)
  return { path: file, sha256: sha(bytes), bytes: bytes.length, size: [meta.width, meta.height], alpha: [min, max] }
}
;(async () => {
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'))
  if (process.argv.includes('--prepare')) {
    const revisionFile = path.join(__dirname, 'revision-r2.json')
    const revisionRecord = fs.existsSync(revisionFile) ? JSON.parse(fs.readFileSync(revisionFile, 'utf8')) : null
    const revision = revisionRecord?.status === 'NOT_ADOPTED' ? null : revisionRecord
    const version = revision?.revision ?? 1
    fs.mkdirSync(path.join(__dirname, '_wip'), { recursive: true })
    const raw = revision?.raw_output ?? 'D:/cx/generated_images/01a2b1cc-cd60-7903-aca8-a0f8c9d1520f/exec-d2a47568-fac7-40e5-bb75-9f9a68f0525d.png'
    const png = fs.readFileSync(raw)
    retain(`art-src/game/I3/home/_wip/home3-mid.r${version}.png`, png)
    retain(`art-src/game/I3/home/_wip/home3-mid.r${version}.webp`, await sharp(png).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toBuffer())
    for (const item of plan.items) {
      if (item.asset === 'home3-mid' && item.candidates && (item.revision ?? 1) !== version) {
        item.history = [...(item.history ?? []), { revision: item.revision ?? 1, review_id: item.review_id ?? item.asset, candidates: item.candidates, app_verdict: revision.application_review.verdict }]
      }
      const files = item.asset === 'home3-mid' ? [`art-src/game/I3/home/_wip/home3-mid.r${version}.png`, `art-src/game/I3/home/_wip/home3-mid.r${version}.webp`] : [item.png, item.webp]
      item.candidates = await Promise.all(files.map(describe))
      if (item.asset === 'home3-mid') {
        if (item.candidates.some(row => row.alpha[0] !== 0 || row.alpha[1] < 250)) throw Error('Missing transparent terrain alpha')
        Object.assign(item, { raw_output: raw, revision: version, review_id: version > 1 ? `home3-mid-r${version}` : item.asset, edit_calls: version, generation_calls: 0, revision_record: revision ? 'art-src/game/I3/home/revision-r2.json' : null })
      }
    }
    const refs = ['art-src/game/E/home1-mid.png', 'art-src/game/E/home1-front.png', 'art-src/game/I3/island3-level-map.png', 'art-src/game/ref/ref-pip.png', 'art-src/game/ref/ref-island1.r2.png', 'art-src/game/ref/ref-props.png']
    plan.references = refs.map(file => ({ path: file, sha256: sha(fs.readFileSync(path.join(root, file))) }))
    plan.status = 'INDEPENDENT_REVIEW_PENDING'
    fs.writeFileSync(planFile, JSON.stringify(plan, null, 2) + '\n')
    console.log(JSON.stringify(plan.items.map(item => ({ asset: item.asset, candidates: item.candidates }))))
    return
  }
  const reviews = [], files = []
  for (const item of plan.items) {
    const png = item.candidates.find(file => file.path.endsWith('.png'))
    const webp = item.candidates.find(file => file.path.endsWith('.webp'))
    for (const [judge, model] of Object.entries(models)) {
      const file = `art-src/game/I3/home/judge/${judge}-${item.review_id ?? item.asset}-final.json`, bytes = fs.readFileSync(path.join(root, file)), review = JSON.parse(bytes)
      if (review.verdict !== 'PASS' || review.configured_model !== model || review.input_sha256 !== webp.sha256 || review.source_png_sha256 !== png.sha256) throw Error(`Unaccepted review: ${file}`)
      reviews.push({ path: file, sha256: sha(bytes), git_sha256: sha(Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'))), verdict: review.verdict, configured_model: model, response_model: null, model_binding: 'existing controller-selected session; original explicit selector' })
    }
    for (const candidate of item.candidates) {
      const bytes = fs.readFileSync(path.join(root, candidate.path))
      if (sha(bytes) !== candidate.sha256) throw Error(`Candidate changed: ${candidate.path}`)
      const ext = path.extname(candidate.path), dest = item.asset !== 'home3-mid' ? candidate.path : ext === '.png' ? 'art-src/game/I3/home/home3-mid.png' : 'apps/web/public/kids/papercut/home3-mid.webp'
      if (fs.existsSync(path.join(root, dest)) && sha(fs.readFileSync(path.join(root, dest))) !== candidate.sha256) {
        const oldSha = sha(fs.readFileSync(path.join(root, dest)))
        const preserved = (item.history ?? []).flatMap(h => h.candidates).find(old => old.sha256 === oldSha)
        if (!preserved || sha(fs.readFileSync(path.join(root, preserved.path))) !== oldSha) throw Error(`Existing delivery differs without preserved draft: ${dest}`)
      }
      files.push({ ...candidate, path: dest, source_candidate: candidate.path })
    }
  }
  for (const ref of plan.references) if (sha(fs.readFileSync(path.join(root, ref.path))) !== ref.sha256) throw Error(`Reference changed: ${ref.path}`)
  if (!process.argv.includes('--publish')) { console.log('Verified both layer roles and four reviews without writing'); return }
  // Validate every role first. Reused sky files are never copied or encoded.
  for (const file of files) if (file.source_candidate !== file.path) fs.writeFileSync(path.join(root, file.path), fs.readFileSync(path.join(root, file.source_candidate)))
  const receipt = { type: 'ai_review_art_delivery', asset: 'home3-mid', logical_artworks: 1, reused_artworks: 1, production_tool: 'image_gen', production_model_variant: null, reviews, files, app_connected: false, scope: 'Phonics terrain and reuse suitability of the existing sky; application verification is separate.' }
  fs.writeFileSync(path.join(__dirname, 'delivery.json'), JSON.stringify(receipt, null, 2) + '\n')
  console.log('Published one terrain layer; reused the existing sky without copying')
})().catch(error => { console.error(error.message); process.exitCode = 1 })
