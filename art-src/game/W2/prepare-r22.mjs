// art-src/game/W2/prepare-r22.mjs
// Preserve original large renders and mechanically validate draft dimensions/alpha.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const HERE = path.dirname(fileURLToPath(import.meta.url))
const sharp = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))('sharp')
const [word, source] = process.argv.slice(2)
const jobs = JSON.parse(fs.readFileSync(path.join(HERE, '_wip/jobs.json'), 'utf8'))
if (!jobs.some((j) => j.name === `w2-${word}`)) throw new Error('Unknown requested word')
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const raw = path.join(HERE, '_wip', `${word}.r1.png`)
if (fs.existsSync(raw)) {
  if (source && sha(raw) !== sha(source)) throw new Error('Existing render differs; never overwrite it')
} else {
  if (!source) throw new Error('No existing render')
  fs.copyFileSync(source, raw, fs.constants.COPYFILE_EXCL)
}
const m = await sharp(raw).metadata()
const stats = await sharp(raw).stats()
if (Math.max(m.width, m.height) < 1024) throw new Error('Render below required resolution')
if (!m.hasAlpha || stats.channels[3].min !== 0) throw new Error('Real transparency missing; preserve raw for batch review')
const dir = path.join(HERE, '_wip/r22')
fs.mkdirSync(dir, { recursive: true })
const out = path.join(dir, `${word}.png`)
if (fs.existsSync(out) && sha(out) !== sha(raw)) throw new Error('Existing draft differs')
if (!fs.existsSync(out)) fs.copyFileSync(raw, out, fs.constants.COPYFILE_EXCL)
const row = { word, status: 'DRAFT_REVIEW_PENDING', file: out, raw, sha256: sha(out), width: m.width, height: m.height, alpha: true, generation_tool: 'image_gen', exact_generation_model: null }
const ledger = path.join(dir, 'production.jsonl')
const previous = fs.existsSync(ledger) ? fs.readFileSync(ledger, 'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse) : []
if (!previous.some((p) => p.word === word && p.sha256 === row.sha256)) fs.appendFileSync(ledger, JSON.stringify(row) + '\n')
console.log(JSON.stringify(row))
