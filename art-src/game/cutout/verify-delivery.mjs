// art-src/game/cutout/verify-delivery.mjs
// Validate both independent reviews against original and delivered bytes.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const digest = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const resolve = (relative) => {
  const file = path.resolve(GAME, relative)
  if (path.relative(GAME, file).startsWith('..') || path.isAbsolute(path.relative(GAME, file))) throw new Error('Path outside art directory')
  return file
}
const manifest = JSON.parse(fs.readFileSync(process.argv[2] || path.join(GAME, 'cutout/delivery-r20.json'), 'utf8').replace(/^\uFEFF/, ''))
if (manifest.schema !== 1 || !manifest.sets?.length) throw new Error('Invalid delivery manifest')
let total = 0
for (const set of manifest.sets) {
  const reviews = [set.first_review, set.second_review].map((ref) => {
    const file = resolve(ref.path)
    if (digest(file) !== ref.sha256) throw new Error(`Review changed: ${ref.path}`)
    const review = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (review.verdict !== 'pass' || !Object.keys(review.checks || {}).length || Object.values(review.checks).some((value) => value !== true)) throw new Error(`Review not pass: ${ref.path}`)
    if (!ref.model || review._meta?.model !== ref.model) throw new Error(`Review model mismatch: ${ref.path}`)
    return review
  })
  if (set.first_review.model === set.second_review.model) throw new Error('Independent models must differ')
  const sources = set.files.map((file) => file.source)
  if (!sources.length || new Set(sources).size !== sources.length) throw new Error('Missing or duplicate delivery sources')
  for (const review of reviews) {
    const reviewed = Object.keys(review._meta.files || {})
    if (reviewed.length !== sources.length || reviewed.some((source) => !sources.includes(source))) throw new Error(`Incomplete delivery: ${set.name}`)
  }
  for (const file of set.files) {
    if (!reviews.every((review) => review._meta.files[file.source] === file.sha256)) throw new Error(`Review SHA mismatch: ${file.source}`)
    if (digest(resolve(file.source)) !== file.sha256 || digest(resolve(file.destination)) !== file.sha256) throw new Error(`Image SHA mismatch: ${file.destination}`)
    if (file.destination.endsWith('/rig.json')) {
      const rig = JSON.parse(fs.readFileSync(resolve(file.destination), 'utf8'))
      for (const [name, part] of Object.entries(rig.parts || {})) {
        const partFile = resolve(path.posix.join(path.posix.dirname(file.destination), part.file))
        if (!fs.existsSync(partFile)) throw new Error(`Missing rig part: ${name}`)
        if (part.parent && !rig.parts[part.parent]) throw new Error(`Missing rig parent: ${name}`)
      }
    }
    total++
  }
}
console.log(JSON.stringify({ sets: manifest.sets.length, files: total, verified: true }))
