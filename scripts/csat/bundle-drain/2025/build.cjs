// scripts/csat/bundle-drain/2025/build.cjs
// 2025 수능 단독 문항 item-v1 작성본 조립 — 원천 input.json(case-line-export, 읽기 전용) · 본문 part-a.cjs · part-b.cjs.
// 출력: apps/web/src/lib/csat/items/2025.json (excluded.json 에 적힌 문항은 뺀다 · 재실행 안전)
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))
const OUT = path.resolve(DIR, '../../../../apps/web/src/lib/csat/items/2025.json')
const excludedFile = path.join(DIR, 'excluded.json')
const excluded = new Set(fs.existsSync(excludedFile) ? JSON.parse(fs.readFileSync(excludedFile, 'utf8')).map((e) => e.id) : [])

/** 문자열 조각: '@영어' 는 영어 인용 {en}, '>k' 는 {to:'sentence:k'} */
const seg = (x) => (x.startsWith('@') ? { en: x.slice(1) } : /^>\d+$/.test(x) ? { to: `sentence:${x.slice(1)}` } : x)
const cue = (r, t, s, p = 500) => ({ r, t, p, s: s.map(seg) })

function build(id, d) {
  const b = bind[id]
  if (!b) throw new Error(`원천에 없음 ${id}`)
  const line = `${b.takeaway.core} ${b.takeaway.method}`
  const tr = d.tr.map(([t, s], i, a) => cue('evidence', t, i === a.length - 1 ? [...s, line] : s, t === 'answer' ? 900 : 700))
  const lures = {}
  for (const [n, l] of Object.entries(d.lures)) {
    lures[n] = {
      long: { cues: [cue('trap', `sentence:${l.k}`, l.a, 600), cue('eliminate', `reject:${n}`, l.b, 400)] },
      short: { cues: [cue('eliminate', `reject:${n}`, l.s, 400)] },
    }
  }
  return {
    type_id: b.type_id,
    ...(d.noStamp ? { noStamp: true } : {}),
    analysis_version: b.bind.version,
    passage_sha: b.bind.passage_sha,
    note: d.note,
    case_line: { cue: d.cl[0], evidence: d.cl[1], quotes: d.cl[2] ?? [] },
    lecture: {
      spec: 'v2.2',
      open: {
        cues: [cue('intro', 'head', d.open[0]), cue('intro', 'ability', d.open[1])],
        pauses: [{ after: 'c1', ask: 'pick-option', prompt: d.op[0], options: d.op[1], accept: d.op[2] ?? 0 }],
      },
      transform: { cues: tr, pauses: [{ after: 'c1', ask: 'pick-sentence', prompt: d.tp[0], accept: d.tp[1] }] },
      lures,
    },
  }
}

const all = { ...require('./part-a.cjs'), ...(fs.existsSync(path.join(DIR, 'part-b.cjs')) ? require('./part-b.cjs') : {}) }
const items = {}
for (const s of src.items) if (all[s.id] && !excluded.has(s.id)) items[s.id] = build(s.id, all[s.id])
fs.writeFileSync(OUT, JSON.stringify({ exam: '2025', spec: 'item-v1', items }, null, 2) + '\n')
console.log('written', Object.keys(items).length)
