// art-src/game/words-isl3b/judge.mjs — 오려 낸 낱말 그림 아홉 장을 만들지 않은 Codex 모델이 한 번 판정한다(ai_review).
// 사용: node judge.mjs <시트 번호> [시도]  → judge/f<NN>.t<k>.json  ·  접촉 시트 raw/_contact<NN>.png (칸 번호만 붙음)
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const n = Number(process.argv[2]); const k = Number(process.argv[3] || 1); const tag = `f${String(n).padStart(2, '0')}.t${k}`
const cells = fs.readFileSync(path.join(HERE, 'cells.txt'), 'utf8').split('\n').filter((l) => l.includes('|')).map((l) => l.split('|')).slice((n - 1) * 9, n * 9)
fs.mkdirSync(path.join(HERE, 'judge'), { recursive: true })
const py = `from PIL import Image,ImageDraw\nws=${JSON.stringify(cells.map((c) => c[0]))}\nsh=Image.new('RGB',(1440,1440),(236,236,230))\nfor i,w in enumerate(ws):\n    im=Image.open('pics/'+w+'.webp').resize((480,480));sh.paste(im,((i%3)*480,(i//3)*480),im);ImageDraw.Draw(sh).text(((i%3)*480+8,(i//3)*480+6),str(i+1),fill=(0,0,0))\nsh.save('raw/_contact${String(n).padStart(2, '0')}.png')`
spawnSync('python', ['-c', py], { cwd: HERE, stdio: 'inherit' })
const want = cells.map(([w, d], i) => `${i + 1}. ${w}: ${d}`).join('\n')
const prompt = `You are an independent reviewer. The attached image is a 3x3 contact sheet (cells numbered 1-9, left to right, top to bottom) of children's vocabulary pictures drawn as needle-felt miniatures. The small black index numbers in each cell corner were added by the contact sheet, not part of the pictures: ignore them completely. The light-grey backdrop is also the contact sheet's, not part of the pictures; the pictures themselves have a transparent background. Judge each cell against what it must show:\n${want}\nFor each cell answer JSON fields: n, word, shows_meaning (true if a child would read it as that word/meaning; one picture, one meaning), text_free (no letters, numbers, words, symbols that read as text), no_human_face (no human face or person; the blue otter is allowed), no_lookalike (does not resemble any existing animated/game/film character), felt_style (needle-felt/cut-paper volume, not flat), clean_edge (no halo, no white backing), pass (all true), fix (short fix instruction if not pass else ""). Output ONLY a JSON array of 9 objects, no prose.`
const out = path.join(HERE, 'judge', `${tag}.raw.txt`)
const r = spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', HERE, '-m', process.env.JUDGE_MODEL || 'gpt-6-luna', '-i', path.join(HERE, 'raw', `_contact${String(n).padStart(2, '0')}.png`), '-o', out, '-'], { input: prompt, shell: true, encoding: 'utf8', maxBuffer: 1 << 28 })
let j = null; try { const t = fs.readFileSync(out, 'utf8'); j = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)) } catch (e) { /* 아래 */ }
fs.writeFileSync(path.join(HERE, 'judge', `${tag}.json`), JSON.stringify({ model: process.env.JUDGE_MODEL || 'gpt-6-luna', kind: 'ai_review', exit: r.status, cells: j }, null, 1))
console.log(j ? j.map((c) => `${c.n} ${c.word} ${c.pass ? 'PASS' : 'FAIL ' + c.fix}`).join('\n') : `judge failed exit ${r.status}`)
