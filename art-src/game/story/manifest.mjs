// art-src/game/story/manifest.mjs
// 이야기 쪽 그림 목록 — 쪽마다 마지막 독립 판정을 읽어 통과면 p<n>.webp(quality 82)를 만들고 sha256 을 적는다.
// 사용(apps/web 의 sharp 를 쓴다): node art-src/game/story/manifest.mjs   → art-src/game/story/manifest.json
// 재실행 안전(webp·목록을 덮어씀). DB·Storage 에는 쓰지 않는다 — 어드민이 글그림 대조 뒤 올린다.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { STORY_PAGES } from './story-prompts.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const sharp = createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const judgeDir = path.join(GAME, 'judge')

const out = []
for (const [sid, unitNo, n, text] of STORY_PAGES) {
  const id = `story-${sid}-p${n}`
  const files = fs.readdirSync(judgeDir).filter((f) => f.startsWith(`story-${sid}-p${n}-r`)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const verdicts = files.map((f) => { const d = JSON.parse(fs.readFileSync(path.join(judgeDir, f), 'utf8')); const k = Object.keys(d).find((x) => x !== '_meta'); return { file: f, attempt: Number(f.match(/-r(\d+)\.json$/)[1]), ...d[k] } })
  const last = verdicts[verdicts.length - 1]
  const png = path.join(HERE, sid, `p${n}.png`)
  const row = { story_id: sid, unitNo, page: n, text, attempts: verdicts.length }
  if (last?.verdict === 'pass' && fs.existsSync(png)) {
    const webp = path.join(HERE, sid, `p${n}.webp`)
    await sharp(png).webp({ quality: 82 }).toFile(webp)
    const meta = await sharp(png).metadata()
    Object.assign(row, { verdict: 'pass', png: `art-src/game/story/${sid}/p${n}.png`, png_sha256: sha(png), webp: `art-src/game/story/${sid}/p${n}.webp`, webp_sha256: sha(webp), width: meta.width, height: meta.height, passed_attempt: last.attempt, judge: 'codex-cli-independent (ai_review)' })
  } else {
    Object.assign(row, { verdict: last ? last.verdict : 'pending', status: last ? (verdicts.length >= 5 ? 'incomplete-5-fails' : 'retrying') : 'not-judged', last_fix: last?.fix ?? null })
  }
  out.push(row)
}
fs.writeFileSync(path.join(HERE, 'manifest.json'), JSON.stringify(out, null, 2) + '\n')
const pass = out.filter((r) => r.verdict === 'pass').length
console.log(`manifest: ${pass}/${out.length} pass`)
for (const r of out.filter((r) => r.verdict !== 'pass')) console.log(`  ${r.verdict.padEnd(7)} ${r.story_id} p${r.page} (시도 ${r.attempts})`)
