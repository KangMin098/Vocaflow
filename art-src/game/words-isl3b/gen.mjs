// art-src/game/words-isl3b/gen.mjs — 섬 5 낱말 그림 아홉 칸 시트를 Codex CLI 그림 생성으로 그린다.
// 사용(words-isl3b 에서): node gen.mjs <시트 번호 1~7> [--try 2]   → raw/f<NN>.t<k>.png  · 기록 gen-runs.jsonl
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const n = Number(process.argv[2]); const k = Number(process.argv.includes('--try') ? process.argv[process.argv.indexOf('--try') + 1] : 1)
const cells = fs.readFileSync(path.join(HERE, 'cells.txt'), 'utf8').split('\n').filter((l) => l.includes('|')).map((l) => l.split('|'))
const mine = cells.slice((n - 1) * 9, n * 9)
const CX = process.env.CODEX_HOME || path.join(process.env.USERPROFILE, '.codex')
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : [])
const list = mine.map(([w, d], i) => `${i + 1}. ${d}`).join(' ')
const prompt = `Use your built-in image generation tool exactly ONCE to create the picture described below. The attached images s1, s2, s3 are style references (the blue otter and the felt look). Do not write code, do not run shell commands, do not create or edit files; just generate the image.
Handmade needle-felt and thick cut-paper miniatures, real volume and fibres, warm key light from the upper left, NOT flat vector, NOT glossy plastic. Exactly the same style, needle-felt material, volume, light and otter as the reference sheets. Rules: no text, no letters, no numbers, no humans, no scenery or grass patches, nothing flat, no brand or other-franchise characters. One square 1:1 image, 3x3 equal cells, each picture centred and filling about 88% of its cell, wide empty gutters, nothing crosses into another cell. The only character is the blue felt otter (belly and mouth corners pale sky blue, white whiskers, about #3566B0, never violet): keep the clean medium cobalt blue, neutral daylight. BACKGROUND: fully transparent (real alpha channel), no white backing, no halo, no cast ground shadow. CELLS, left to right, top to bottom: ${list}`
const t0 = Date.now()
const r = spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', HERE, ...['s1', 's2', 's3'].flatMap((s) => ['-i', path.join(HERE, 'ref', s + '.jpg')]), '-'], { input: prompt, shell: true, encoding: 'utf8', maxBuffer: 1 << 28 })
const sid = /session id: (\S+)/.exec((r.stderr || '') + (r.stdout || ''))?.[1]
const imgs = walk(path.join(CX, 'generated_images', sid || '_none')).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => ({ f, t: fs.statSync(f).mtimeMs })).filter((x) => x.t >= t0).sort((a, b) => b.t - a.t)
const out = path.join(HERE, 'raw', `f${String(n).padStart(2, '0')}.t${k}.png`)
if (imgs.length) fs.copyFileSync(imgs[0].f, out)
fs.appendFileSync(path.join(HERE, 'gen-runs.jsonl'), JSON.stringify({ at: new Date(t0).toISOString(), sheet: n, try: k, sec: +((Date.now() - t0) / 1000).toFixed(1), exit: r.status, saved: imgs.length ? path.basename(out) : null, words: mine.map((m) => m[0]), tail: (r.stdout || '').slice(-200) }) + '\n')
console.log(imgs.length ? `saved ${out}` : `NO IMAGE exit ${r.status}\n${(r.stdout || '') + (r.stderr || '')}`.slice(-800))
