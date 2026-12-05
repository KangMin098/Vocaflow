// scripts/csat/bundle-drain/fast/runs.cjs <exam> <id> — 지문 8낱말 연속 일치 위치 찾기(item-check 와 같은 낱말 규칙)
const [,, ex, id] = process.argv
const src = require(`./${ex}/input.json`).items.find((i) => i.id === id)
const it = require(`./${ex}/items.out.json`).items[id]
const words = (s) => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean)
const pw = words(src.sentences.map((s) => s.text).join(' '))
const strs = []
const L = it.lecture
for (const f of [L.open, L.transform, ...Object.values(L.lures).flatMap((l) => [l.long, l.short])]) for (const c of f.cues) for (const x of c.s) strs.push(typeof x === 'string' ? x : x.en)
strs.push(it.case_line.cue, ...Object.values(it.note.lureHow))
const w = words(strs.join(' \n '))
const g = new Set(); for (let i = 0; i + 8 <= pw.length; i++) g.add(pw.slice(i, i + 8).join(' '))
for (let i = 0; i + 8 <= w.length; i++) if (g.has(w.slice(i, i + 8).join(' '))) console.log(w.slice(i, i + 8).join(' '))
