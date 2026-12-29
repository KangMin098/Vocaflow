// art-src/game/story-isl6/drift.mjs — 한 편의 첫 쪽과 끝 쪽(주인공이 나오는 쪽)에서 Ren 의 비례·망토·머리 고리가 달라졌는지 다른 모델이 한 번 본다.
// 사용: node drift.mjs <i6-l26-u1>  → drift/<id>.json {drift,page,what,fix}. PNG 는 폴더 또는 C: 보관소.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const u = process.argv[2]; const sid = 'unit-fit6-' + u
const REQ = 'D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json'
const story = JSON.parse(fs.readFileSync(REQ, 'utf8')).stories.find((s) => s.unit === u)
const ns = story.page_list.filter((p) => p.hero_in_picture).map((p) => p.page)
const first = ns[0]; const last = ns[ns.length - 1]
const py = `from PIL import Image\nimport os\nR=r'${HERE}'\nA='C:/Users/kille/art-archive-world-b/story-isl6'\nsh=Image.new('RGB',(1440,480),(236,236,230))\nfor i,n in enumerate([${first},${last}]):\n    f=R+('/${sid}/p%d.png'%n)\n    if not os.path.exists(f): f=A+('/${sid}/p%d.png'%n)\n    sh.paste(Image.open(f).convert('RGB').resize((720,480)),(i*720,0))\nsh.save(R+'/drift2/_${u}.png')`
fs.mkdirSync(path.join(HERE, 'drift2'), { recursive: true })
spawnSync('python', ['-c', py], { stdio: 'inherit' })
const prompt = `Image 1: left = first page, right = last page of the same picture book (hero Ren, a snow leopard). Image 2 = Ren's character sheet. Compare Ren on the LEFT with Ren on the RIGHT: did his body proportion (head to body about 1:2.4), cloak, or the head ring/band-and-tuft change noticeably? Output ONLY JSON: {"drift": true|false, "what": "short reason", "fix": "one sentence telling the right page's painter how to restore Ren to match the left page and the sheet"}.`
const out = path.join(HERE, 'drift2', `${u}.raw.txt`)
spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', HERE, '-m', 'gpt-6-luna', '-i', path.join(HERE, 'drift2', `_${u}.png`), '-i', path.join(HERE, 'ref', 'ren', 'cast-ren.jpg'), '-o', out, '-'], { input: prompt, shell: true, encoding: 'utf8', timeout: 600000 })
let j = null; try { const t = fs.readFileSync(out, 'utf8'); j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) } catch (e) { /* 빈 */ }
fs.writeFileSync(path.join(HERE, 'drift2', `${u}.json`), JSON.stringify({ kind: 'ai_review', first, last, ...j }, null, 1)); console.log(u, first, last, JSON.stringify(j))
