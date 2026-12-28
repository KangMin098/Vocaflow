// art-src/game/story-own-s4/judge.mjs — 한 권의 쪽 그림을 접촉 시트(1쪽 + 다음 8쪽씩)로 묶어 만들지 않은 Codex 모델이 판정한다(ai_review).
// 사용: node judge.mjs <own4-a-1> [시도]  → judge/<id>.t<k>.json
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const id = process.argv[2]; const k = process.argv[3] || '1'
const b = JSON.parse(fs.readFileSync(path.join(HERE, 'request.json'), 'utf8')).books.find((x) => x.id === id)
const pages = b.page_list; const rest = pages.slice(1); const cells = []
for (let i = 0; i < rest.length; i += 8) cells.push([pages[0], ...rest.slice(i, i + 8)])
fs.mkdirSync(path.join(HERE, 'judge'), { recursive: true }); let all = []
cells.forEach((grp, ci) => {
  const ns = grp.map((p) => p.page)
  const py = `from PIL import Image,ImageDraw\nns=${JSON.stringify(ns)}\nR=r'${HERE}'
P='C:/Users/kille/art-archive-world-b/live/story-own-s4'\nrows=(len(ns)+2)//3\nsh=Image.new('RGB',(1440,rows*320),(236,236,230))\nfor i,n in enumerate(ns):\n    try: im=Image.open(P+'/${id}/p%d.png'%n).convert('RGB').resize((480,320))\n    except Exception: continue\n    sh.paste(im,((i%3)*480,(i//3)*320));ImageDraw.Draw(sh).text(((i%3)*480+8,(i//3)*320+6),str(n),fill=(255,0,0))\nsh.save(R+'/judge/_contact-${id}-${ci}.png')`
  spawnSync('python', ['-c', py], { stdio: 'inherit' })
  const want = grp.map((p) => `${p.page}. "${p.text}"`).join('\n')
  const prompt = `You are an independent reviewer of a children's picture book. The attached image is a contact sheet of the book's pages (the small red page numbers were added by the contact sheet, they are NOT part of the pictures: never a text_free violation). Page 1 is the reference page. Every person in this book is drawn as an animal standing on two legs: ${b.cast_line}. Pages and sentences:\n${want}\nFor each page n give JSON fields: n, matches_text (shows what the sentence says: objects, counts, colours, actions; nothing important missing), nothing_extra (no important character/object the sentence does not mention), text_free, no_human (no human face or person; the cast animals are fine), cast_ok (each cast animal keeps the same species, colours and outfit as on page 1 and the neighbours; no extra species), stage_consistent (same world, colours, light as page 1), felt_style (cut-paper/needle-felt volume, rich cloth texture, layered clothing, soft two-layer light), full_bleed (no frame/border/white strip), pass (all true), fix (short fix if not pass else ""). Output ONLY a JSON array, no prose.`
  const out = path.join(HERE, 'judge', `${id}.t${k}.${ci}.raw.txt`)
  spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', HERE, '-m', process.env.JUDGE_MODEL || 'gpt-6-luna', '-i', path.join(HERE, 'judge', `_contact-${id}-${ci}.png`), '-o', out, '-'], { input: prompt, shell: true, encoding: 'utf8', maxBuffer: 1 << 28 })
  try { const t = fs.readFileSync(out, 'utf8'); const j = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)); all = all.concat(ci === 0 ? j : j.filter((c) => c.n !== 1)) } catch (e) { /* 빈 판정 */ }
})
fs.writeFileSync(path.join(HERE, 'judge', `${id}.t${k}.json`), JSON.stringify({ model: process.env.JUDGE_MODEL || 'gpt-6-luna', kind: 'ai_review', cells: all }, null, 1))
console.log(all.map((c) => `${c.n} ${c.pass ? 'PASS' : 'FAIL ' + c.fix}`).join('\n'))
