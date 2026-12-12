// scripts/csat/bundle-drain/2024/vc/apply.cjs — 화법조 2024: patch-*.cjs 의 말만 open · transform · 오답 긴 판 cue 에 넣는다(r/t/p · 인용 객체 · 멈춤은 그대로)
const fs = require('fs'); const path = require('path')
const F = path.join(__dirname, '../../../../../apps/web/src/lib/csat/items/2024.json')
const raw = fs.readFileSync(F, 'utf8'); const crlf = raw.includes('\r\n')
const doc = JSON.parse(raw)
const P = {}
for (const f of fs.readdirSync(__dirname).filter((x) => /^patch-.*\.cjs$/.test(x)).sort()) Object.assign(P, require(path.join(__dirname, f)))
const objs = (s) => s.filter((x) => typeof x !== 'string').map((x) => JSON.stringify(x)).sort().join('|')
let n = 0; const errs = []
const put = (id, label, frag, arr) => {
  if (!arr) return
  if (arr.length !== frag.cues.length) return errs.push(`${id} ${label}: cue ${arr.length} ≠ ${frag.cues.length}`)
  arr.forEach((s, i) => {
    if (objs(s) !== objs(frag.cues[i].s)) errs.push(`${id} ${label} c${i}: 인용 객체가 다르다`)
    else frag.cues[i].s = s
  })
}
for (const [id, p] of Object.entries(P)) {
  const it = doc.items[id]; if (!it) { errs.push(`${id} 없음`); continue }
  put(id, 'open', it.lecture.open, p.open)
  put(id, 'transform', it.lecture.transform, p.transform)
  for (const [k, arr] of Object.entries(p.L ?? {})) put(id, 'L' + k, it.lecture.lures[k].long, arr)
  for (const [k, arr] of Object.entries(p.S ?? {})) put(id, 'S' + k, it.lecture.lures[k].short, arr)
  if (p.lureHow) Object.assign(it.note.lureHow, p.lureHow)
  if (p.caseCue) it.case_line.cue = p.caseCue
  delete it.voiceTodo; n++
}
if (errs.length) { console.error(errs.join('\n')); process.exit(1) }
let out = JSON.stringify(doc, null, 2) + '\n'; if (crlf) out = out.replace(/\n/g, '\r\n')
fs.writeFileSync(F, out); console.log('적용', n)
