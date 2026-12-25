// art-src/game/story/manifest.mjs
// 이야기 쪽 그림 목록 — 쪽마다 마지막 독립 판정을 읽어 통과면 p<n>.webp(quality 82)를 만들고 sha256 을 적는다.
// 사용(apps/web 의 sharp 를 쓴다): node art-src/game/story/manifest.mjs   → art-src/game/story/manifest.json
// 재실행 안전(webp·목록을 덮어씀). DB·Storage 에는 쓰지 않는다 — 어드민이 글그림 대조 뒤 올린다.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { ALL_PAGES, ALL_MASTERS as MASTERS, STORY_PAGES, isR8, isR9, isFix, isFix10, isFix11, isR13 } from './story-prompts.mjs'
import { masterFile } from './story-r8.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const sharp = createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const judgeDir = path.join(GAME, 'judge')

const out = []
for (const p of ALL_PAGES) {
  const [sid, unitNo, n, text] = p
  const id = `story-${sid}-p${n}`
  const files = fs.readdirSync(judgeDir).filter((f) => f.startsWith(`story-${sid}-p${n}-r`) && !f.endsWith('.small.json')) // 9회차: 작은 모델 판정(.small.json)은 증거로만 둔다.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const verdicts = files.map((f) => { const d = JSON.parse(fs.readFileSync(path.join(judgeDir, f), 'utf8')); const k = Object.keys(d).find((x) => x !== '_meta'); return { file: f, attempt: Number(f.match(/-r(\d+)\.json$/)[1]), ...d[k] } })
  const last = verdicts[verdicts.length - 1]
  const png = path.join(HERE, sid, `p${n}.png`)
  // 시도 횟수(8회차 정정): 판정 파일 수가 아니라 실제 시도 번호 — 그림만 받고 판정 전에 버린 시도·저장 실패로 다시 받은 시도도 번호를 먹는다.
  //   7회차 목록은 판정 파일 수를 적어 sky-things p5 · colors p2 가 「시도 1 · 통과 2」로 어긋났다.
  const imgKs = [path.join(HERE, sid), path.join(HERE, '_wip', sid)].flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d) : [])).map((f) => f.match(new RegExp(`^p${n}\\.r(\\d+)\\.png$`))).filter(Boolean).map((m) => Number(m[1]))
  const attempts = Math.max(0, ...imgKs, ...verdicts.map((v) => v.attempt))
  const wasR7 = STORY_PAGES.some((q) => q[0] === sid && q[2] === n)
  const r7pass = isR8(p) && wasR7 ? verdicts.filter((v) => v.verdict === 'pass').sort((a, b) => a.attempt - b.attempt)[0] : null
  const row = { story_id: sid, unitNo, page: n, text, attempts, judged: verdicts.length, round: isR13(p) ? 'r13' : isFix11(p) ? 'r11-fix' : isFix10(p) ? 'r10-fix' : isFix(p) ? 'r9-fix' : isR9(p) ? 'r9' : isR8(p) ? (wasR7 ? 'r8-redraw' : 'r8') : 'r7' }
  if (r7pass) row.redraw_from_attempt = r7pass.attempt + 1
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
// 원화 목록 — 낱말 · 원본 쪽 · 얼림 여부 · sha256 (원화 파일이 아직 없으면 pending)
const masters = Object.entries(MASTERS).map(([word, m]) => { const f = path.join(GAME, masterFile(word)); return { word, from: m.from, frozen_r7: m.frozen, file: `art-src/game/${masterFile(word)}`, sha256: fs.existsSync(f) ? sha(f) : null } })
fs.writeFileSync(path.join(HERE, 'masters', 'masters.json'), JSON.stringify(masters, null, 2) + '\n')
const pass = out.filter((r) => r.verdict === 'pass').length
console.log(`manifest: ${pass}/${out.length} pass`)
for (const r of out.filter((r) => r.verdict !== 'pass')) console.log(`  ${r.verdict.padEnd(7)} ${r.story_id} p${r.page} (시도 ${r.attempts})`)
