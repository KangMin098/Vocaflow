// art-src/game/words-isl2-large/judge.mjs — 낱말 그림 아홉 장씩 접촉 시트로 묶어 만들지 않은 Codex 모델이 한 번 판정한다(ai_review).
// 사용: node judge.mjs <낱말>,<낱말>,...(아홉 이하) <시트 이름>  → judge/<시트 이름>.json
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const ws = process.argv[2].split(','); const tag = process.argv[3]
const table = Object.fromEntries(fs.readFileSync(path.join(HERE, 'words.txt'), 'utf8').split('\n').filter((l) => l.includes('|')).map((l) => l.split('|')))
const py = `from PIL import Image,ImageDraw\nws=${JSON.stringify(ws)}\nsh=Image.new('RGB',(1440,1440),(236,236,230))\nfor i,w in enumerate(ws):\n    im=Image.open('pics/'+w+'.webp').resize((480,480));sh.paste(im,((i%3)*480,(i//3)*480),im);ImageDraw.Draw(sh).text(((i%3)*480+8,(i//3)*480+6),str(i+1),fill=(0,0,0))\nsh.save('raw/_contact-${tag}.png')`
spawnSync('python', ['-c', py], { cwd: HERE, stdio: 'inherit' })
const want = ws.map((w, i) => `${i + 1}. ${w}: ${table[w]}`).join('\n')
const prompt = `You are an independent reviewer. The attached image is a 3x3 contact sheet (cells numbered, left to right, top to bottom) of children's vocabulary pictures drawn as needle-felt miniatures. The small black index numbers in each cell corner and the light-grey backdrop were added by the contact sheet, not part of the pictures (the pictures themselves have a transparent background): ignore them completely. Judge each cell against what it must show:\n${want}\nFor each cell give JSON fields: n, word, shows_meaning (a child reads it as that word; one picture, one meaning), text_free (no letters, numbers, words), no_human_face (no human face or person), no_lookalike (does not resemble any existing animated/game/film character), felt_style (needle-felt/cut-paper volume, not flat), clean_edge (no halo, no white backing), pass (all true), fix (short fix if not pass else ""). Output ONLY a JSON array, no prose.`
const out = path.join(HERE, 'judge', `${tag}.raw.txt`)
const r = spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', HERE, '-m', process.env.JUDGE_MODEL || 'gpt-6-luna', '-i', path.join(HERE, 'raw', `_contact-${tag}.png`), '-o', out, '-'], { input: prompt, shell: true, encoding: 'utf8', maxBuffer: 1 << 28 })
let j = null; try { const t = fs.readFileSync(out, 'utf8'); j = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)) } catch (e) { /* 아래 */ }
fs.writeFileSync(path.join(HERE, 'judge', `${tag}.json`), JSON.stringify({ model: process.env.JUDGE_MODEL || 'gpt-6-luna', kind: 'ai_review', exit: r.status, cells: j }, null, 1))
console.log(j ? j.map((c) => `${c.n} ${c.word} ${c.pass ? 'PASS' : 'FAIL ' + c.fix}`).join('\n') : `judge failed exit ${r.status}`)
