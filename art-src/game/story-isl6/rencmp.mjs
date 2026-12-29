// art-src/game/story-isl6/rencmp.mjs — 새 Ren 참조(머리:몸 1:2.4)와 견줘 한 편의 Ren 이 눈에 띄게 다른지 다른 모델이 한 번 본다(ai_review). 사용: node rencmp.mjs <i6-l26-u1>  → rencmp/<id>.json
// PNG 는 C: 보관소(디스크 부족)에 있거나 폴더에 있다 — 둘 다 찾는다.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const u = process.argv[2]; const sid = 'unit-fit6-' + u
const REQ = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json'
const story = JSON.parse(fs.readFileSync(REQ, 'utf8')).stories.find((s) => s.unit === u)
const ns = story.page_list.filter((p) => p.hero_in_picture).map((p) => p.page).slice(0, 9)
const py = `from PIL import Image,ImageDraw\nimport os\nns=${JSON.stringify(ns)}\nR=r'${HERE}'\nA='C:/Users/kille/art-archive-world-b/story-isl6'\nsh=Image.new('RGB',(1440,((len(ns)+2)//3)*320),(236,236,230))\nfor i,n in enumerate(ns):\n    f=R+('/${sid}/p%d.png'%n)\n    if not os.path.exists(f): f=A+('/${sid}/p%d.png'%n)\n    im=Image.open(f).convert('RGB').resize((480,320)); sh.paste(im,((i%3)*480,(i//3)*320))\nsh.save(R+'/rencmp/_${u}.png')`
fs.mkdirSync(path.join(HERE, 'rencmp'), { recursive: true })
spawnSync('python', ['-c', py], { stdio: 'inherit' })
const prompt = `Image 1 is a contact sheet of pages of a children's picture book; image 2 is the NEW character sheet of the hero Ren (snow leopard; head to body 1:2.4, slimmer and taller than a chibi figure). Is Ren on the pages of image 1 noticeably different from the new sheet in body proportion (too short/chubby/big-headed), face, colours or outfit? Output ONLY JSON: {"noticeably_different": true|false, "what": "short reason"}.`
const out = path.join(HERE, 'rencmp', `${u}.raw.txt`)
spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', HERE, '-m', 'gpt-6-luna', '-i', path.join(HERE, 'rencmp', `_${u}.png`), '-i', path.join(HERE, 'ref', 'ren', 'cast-ren.jpg'), '-o', out, '-'], { input: prompt, shell: true, encoding: 'utf8', timeout: 600000 })
let j = null; try { const t = fs.readFileSync(out, 'utf8'); j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) } catch (e) { /* 빈 */ }
fs.writeFileSync(path.join(HERE, 'rencmp', `${u}.json`), JSON.stringify({ kind: 'ai_review', ...j }, null, 1)); console.log(u, JSON.stringify(j))
