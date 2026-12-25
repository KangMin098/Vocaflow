// art-src/game/cutout/codex-sheet.mjs
// 17회차 — 움직임용 원화 「조각 판」을 Codex CLI 내장 이미지 생성으로 그린다(PLAN.md §1).
// 판 하나 = 조각 여러 개를 넓게 띄워 한 장에. 투명 PNG 를 먼저 요청하고, 알파가 없으면 청록(#00FFFF) 바탕으로 다시 그린다.
// 단계 상한: 생성 한 번 6분(넘으면 그 판은 실패로 적고 다음으로). 판정은 하지 않는다(두 판정은 따로).
// 사용(art-src/game 에서): node cutout/codex-sheet.mjs <sheet id>[,<sheet id>...] [--key cyan] [--fix "..."]
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const GAME = path.resolve(HERE, '..')
const CX = process.env.CODEX_HOME || path.join(process.env.USERPROFILE || '', '.codex')
const sharp = createRequire(path.resolve(GAME, '../../apps/web/package.json'))('sharp')
const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d }
const LIMIT_MS = 6 * 60 * 1000
const LOG = path.join(HERE, 'codex-runs.jsonl')

const STYLE = 'Same handmade papercraft style as the attached reference: layered cut cardstock with soft paper fibre texture and thin paper edges, flat even studio light.'
const RULES = (key) => [
  key === 'cyan'
    ? 'Background: one flat solid pure cyan colour (#00FFFF) filling the whole canvas, no gradient, no texture, no floor. Cyan must not appear anywhere on the pieces.'
    : 'Background: fully TRANSPARENT (PNG alpha). No backdrop, no floor, no paper sheet behind the pieces.',
  'NO shadows of any kind (no drop shadow, no cast shadow, no ground shadow), no stand, no cardboard disc, no base.',
  'Every piece is separate, with wide empty space between pieces (no piece touches another). Each piece appears exactly once.',
  'At each joint end, the piece continues past the joint with a rounded end (a round cap about 12% of the piece length) so it can overlap the neighbouring piece.',
  'No text, no letters, no numbers, no labels, no humans, no logos. Do not make it look like any existing cartoon, game or brand character.',
].join(' ')

const PIP = 'PIP, the pink paper axolotl from the attached reference image (same colours, same proportions, same paper look)'
export const SHEETS = {
  'pip-head': { refs: ['ref/ref-pip.png'], text: `Cut-out puppet parts of ${PIP}, laid out flat in a row, front view, same scale as the reference: (1) the HEAD only — the round pink face with its pink cheek blush, WITHOUT eyes, WITHOUT mouth, WITHOUT the beanie and WITHOUT the gills (a blank smooth pink face shape, with a rounded neck tab at the bottom); (2) the BEANIE only — the green ribbed beanie with the two cream stripes and the small yellow shell on top, empty inside (no head under it).` },
  'pip-gills': { refs: ['ref/ref-pip.png'], text: `Cut-out puppet parts of ${PIP}, laid out flat in two rows, same scale as the reference: SIX single feathery pink gill stalks, each one separate — top row three LEFT-side gills (upper, middle, lower), bottom row three RIGHT-side gills (upper, middle, lower, mirror images). Each gill has a rounded root tab where it joins the head.` },
  'pip-body': { refs: ['ref/ref-pip.png'], text: `Cut-out puppet parts of ${PIP}, laid out flat, front view, same scale as the reference: (1) the TORSO only — the yellow sleeveless top with the navy-and-red compass pendant on its yellow cord, and the navy cuffed shorts with the yellow button, WITHOUT head, arms, legs or tail (rounded tabs at the neck, shoulders and hips); (2) the TAIL only — the pink tail as one piece with a rounded root tab.` },
  'pip-limbs': { refs: ['ref/ref-pip.png'], text: `Cut-out puppet parts of ${PIP}, laid out flat in a grid, same scale as the reference, all pink skin: EIGHT separate limb pieces — left upper arm, left lower arm with a simple round hand (no fingers), right upper arm, right lower arm with a simple round hand, left upper leg, left lower leg with a simple round foot (no toes), right upper leg, right lower leg with a simple round foot. Each piece is a short rounded paper capsule with rounded joint caps at both ends.` },
}

function run(cmd, args, input) {
  return new Promise((resolve) => {
    const ch = spawn(cmd, args, { cwd: GAME, shell: true })
    let out = ''
    const timer = setTimeout(() => { out += '\n[TIMEOUT]'; ch.kill() }, LIMIT_MS)
    ch.stdout.on('data', (d) => { out += d })
    ch.stderr.on('data', (d) => { out += d })
    if (input !== undefined) { ch.stdin.write(input); ch.stdin.end() }
    ch.on('close', (code) => { clearTimeout(timer); resolve({ code, out }) })
  })
}
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [])

export async function draw(id, key = 'alpha', fix = '') {
  const s = SHEETS[id]
  const dir = path.join(HERE, '_wip', id.split('-')[0])
  fs.mkdirSync(dir, { recursive: true })
  const k = 1 + Math.max(0, ...fs.readdirSync(dir).map((f) => f.match(new RegExp(`^${id}\\.r(\\d+)\\.png$`))).filter(Boolean).map((m) => Number(m[1])))
  const names = s.refs.map((r, i) => `${i + 1}) ${path.basename(r)}`).join(', ')
  const prompt = `Use your built-in image generation tool exactly ONCE to create the image described below. The attached images are the references, in this order: ${names}. Do not write code, do not run shell commands, do not create or edit files yourself; just generate the one image.\n\n${s.text} ${STYLE} ${RULES(key)}${fix ? ` FIX FROM REVIEW: ${fix}` : ''}`
  const t0 = Date.now()
  const r = await run('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', GAME, ...s.refs.flatMap((f) => ['-i', path.join(GAME, f)]), '-'], prompt)
  const sid0 = r.out.match(/session id:\s*([0-9a-f-]{36})/i)?.[1]
  const imgs = sid0 ? walk(path.join(CX, 'generated_images', sid0)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs) : []
  let saved = null
  if (imgs.length) {
    const out = path.join(dir, `${id}.r${k}.png`)
    const meta = await sharp(imgs[0]).metadata()
    await sharp(imgs[0]).png().toFile(out)
    const { data, info } = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    let clear = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] < 16) clear++
    saved = { rel: path.relative(GAME, out).replace(/\\/g, '/'), w: meta.width, h: meta.height, src_alpha: !!meta.hasAlpha, clear_ratio: +(clear / (info.width * info.height)).toFixed(3) }
  }
  const row = { at: new Date(t0).toISOString(), id, k, key, engine: 'codex-cli image_generation (r17 cutout)', gen_sec: +((Date.now() - t0) / 1000).toFixed(1), exit: r.code, timeout: r.out.includes('[TIMEOUT]'), saved, fix: fix || null }
  fs.appendFileSync(LOG, JSON.stringify(row) + '\n')
  return row
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ids = (argv.find((a, i) => !a.startsWith('--') && !['--key', '--fix'].includes(argv[i - 1])) || '').split(',').filter(Boolean)
  await Promise.all(ids.map(async (id) => console.log(JSON.stringify(await draw(id, opt('--key', 'alpha'), opt('--fix', ''))))))
}
