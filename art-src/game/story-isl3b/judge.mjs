// art-src/game/story-isl3b/judge.mjs — 한 편의 쪽 그림을 접촉 시트(쪽 번호·문장)로 묶어 만들지 않은 Codex 모델이 한 번 판정한다(ai_review).
// 사용: node judge.mjs <l14-u1> [시도]  → judge/<id>.t<k>.json
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const short = process.argv[2]; const k = process.argv[3] || '1'; const sid = 'unit-fit3-i3-' + short
const st = JSON.parse(spawnSync('python', ['-X', 'utf8', '-c', `import sys,json;sys.path.insert(0,r'${HERE}');from stories import load;s=load()['${sid}'];print(json.dumps([[p['n'],p['text']] for p in s['pages']],ensure_ascii=False))`], { encoding: 'utf8' }).stdout)
const ns = st.map((x) => x[0])
const py = `from PIL import Image,ImageDraw\nns=${JSON.stringify(ns)}\nR=r'${HERE}'\ncols=3;rows=(len(ns)+2)//3\nsh=Image.new('RGB',(1440,rows*320),(236,236,230))\nfor i,n in enumerate(ns):\n    f=R+('/ref/${short}.p1.png' if n==1 else '/${sid}/p%d.png'%n)\n    try: im=Image.open(f).convert('RGB').resize((480,320))\n    except Exception: continue\n    sh.paste(im,((i%3)*480,(i//3)*320));ImageDraw.Draw(sh).text(((i%3)*480+8,(i//3)*320+6),str(n),fill=(255,0,0))\nsh.save(R+'/judge/_contact-${short}.png')`
fs.mkdirSync(path.join(HERE, 'judge'), { recursive: true })
spawnSync('python', ['-c', py], { stdio: 'inherit' })
const want = st.map(([n, t]) => `${n}. "${t}"`).join('\n')
const prompt = `You are an independent reviewer of a children's picture book. The attached image is a contact sheet of the book's pages (red page numbers in the corner were added by the sheet, ignore them). Page 1 is the reference page (stage, light, materials). The hero "I" is Pip, a pink felt axolotl. Pages and their sentences:\n${want}\nFor each page n give JSON fields: n, matches_text (shows what the sentence says: objects, counts, colours, actions; nothing important missing), nothing_extra (no important people/animals/objects the sentence does not mention), text_free (no letters/numbers/logos), no_human (no human face or person), hero_ok (if a character appears it is the same pink axolotl; no other character stands in for "I"), stage_consistent (same stage, colours, light, camera distance as page 1 and neighbouring pages), felt_style (cut-paper/needle-felt volume), full_bleed (no frame, border or white strip), pass (all true), fix (short fix if not pass else ""). Output ONLY a JSON array, no prose.`
const out = path.join(HERE, 'judge', `${short}.t${k}.raw.txt`)
const r = spawnSync('codex', ['exec', '--skip-git-repo-check', '-s', 'read-only', '-C', HERE, '-m', process.env.JUDGE_MODEL || 'gpt-6-luna', '-i', path.join(HERE, 'judge', `_contact-${short}.png`), '-o', out, '-'], { input: prompt, shell: true, encoding: 'utf8', maxBuffer: 1 << 28 })
let j = null; try { const t = fs.readFileSync(out, 'utf8'); j = JSON.parse(t.slice(t.indexOf('['), t.lastIndexOf(']') + 1)) } catch (e) { /* 아래 */ }
fs.writeFileSync(path.join(HERE, 'judge', `${short}.t${k}.json`), JSON.stringify({ model: process.env.JUDGE_MODEL || 'gpt-6-luna', kind: 'ai_review', exit: r.status, cells: j }, null, 1))
console.log(j ? j.map((c) => `${c.n} ${c.pass ? 'PASS' : 'FAIL ' + c.fix}`).join('\n') : `judge failed exit ${r.status}`)
