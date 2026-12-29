// art-src/game/words-isl2-large/gen.mjs — 섬 2 낱말 큰 그림(한 장에 한 그림)을 Codex CLI 그림 생성으로 그린다.
// 사용: node gen.mjs <낱말>[,<낱말>...] [--try 2]  → raw/<낱말>.t<k>.png · 기록 gen-runs.jsonl
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const argv = process.argv.slice(2); const k = Number(argv.includes('--try') ? argv[argv.indexOf('--try') + 1] : 1)
const table = Object.fromEntries(fs.readFileSync(path.join(HERE, 'words.txt'), 'utf8').split('\n').filter((l) => l.includes('|')).map((l) => l.split('|')))
const CX = process.env.CODEX_HOME || path.join(process.env.USERPROFILE, '.codex')
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [])
for (const w of argv[0].split(',')) {
  const prompt = `Use your built-in image generation tool exactly ONCE to create the picture described below. The attached images s1, s2, s3 are style references (the felt look). Do not write code, do not run shell commands, do not create or edit files; just generate the image.
Handmade needle-felt and thick cut-paper miniature, real volume and fibres, warm key light from the upper left, NOT flat vector, NOT glossy plastic. Same style, material, volume and light as the reference sheets. Rules: no text, no letters, no numbers, no humans, no scenery or grass patch, nothing flat, no brand or other-franchise characters, no cast ground shadow. ONE single picture only, centred, filling about 88% of the square 1:1 image, large and detailed so it stays crisp at 1024 px. BACKGROUND: fully transparent (real alpha channel), no white backing, no halo. THE PICTURE: ${table[w]}`
  const t0 = Date.now()
  const r = spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', HERE, ...['s1', 's2', 's3'].flatMap((s) => ['-i', path.join(HERE, 'ref', s + '.jpg')]), '-'], { input: prompt, shell: true, encoding: 'utf8', maxBuffer: 1 << 28 })
  const sid = /session id: (\S+)/.exec((r.stderr || '') + (r.stdout || ''))?.[1]
  const imgs = walk(path.join(CX, 'generated_images', sid || '_none')).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => ({ f, t: fs.statSync(f).mtimeMs })).filter((x) => x.t >= t0).sort((a, b) => b.t - a.t)
  const out = path.join(HERE, 'raw', `${w}.t${k}.png`)
  if (imgs.length) fs.copyFileSync(imgs[0].f, out)
  fs.appendFileSync(path.join(HERE, 'gen-runs.jsonl'), JSON.stringify({ at: new Date(t0).toISOString(), word: w, try: k, sec: +((Date.now() - t0) / 1000).toFixed(1), exit: r.status, saved: imgs.length ? path.basename(out) : null }) + '\n')
  console.log(w, imgs.length ? 'saved' : `NO IMAGE exit ${r.status}`)
}
