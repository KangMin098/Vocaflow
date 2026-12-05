// scripts/csat/bundle-drain/gold-c/convert.cjs — 묶음 공부 문항(묶음당 1)을 item-v1 단독 문항으로 옮긴다 → items.out.json (재실행 안전 · 손으로 고친 fix.json 을 덮어 적용)
const fs = require('fs')
const path = require('path')
const B = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/bundles')
const inp = JSON.parse(fs.readFileSync(path.join(__dirname, 'input.json'), 'utf8'))
const fixF = path.join(__dirname, 'fix.json')
const fix = fs.existsSync(fixF) ? JSON.parse(fs.readFileSync(fixF, 'utf8')) : {}
const PICK = { 'blank-01': '2026#34', 'claim-01': '2026#20', 'gist-01': '2026#22', 'grammar-01': 'M2609#29', 'imply-01': '2026#21', 'insert-01': '2026#38', 'irrelevant-01': '2026#35', 'order-01': 'M2609#36', 'summary-01': '2026#40', 'vocab-01': 'M2609#30' }
const items = {}
for (const [bid, id] of Object.entries(PICK)) {
  const b = JSON.parse(fs.readFileSync(path.join(B, `${bid}.json`), 'utf8'))
  const lec = JSON.parse(fs.readFileSync(path.join(B, `${bid}.lecture.json`), 'utf8')).items[id]
  const src = inp.items.find((x) => x.id === id)
  const { cue, ...note } = b.itemNotes[id]
  const quotes = (cue.match(/[A-Za-z][A-Za-z'’\- ]*[A-Za-z]/g) ?? []).map((s) => s.trim())
  const it = {
    type_id: src.type_id,
    analysis_version: src.bind.version,
    passage_sha: src.bind.passage_sha,
    source_bundle: bid,
    note,
    case_line: { cue, evidence: note.evidence, quotes },
    lecture: { spec: 'v2.2', open: lec.open, transform: lec.transform, lures: lec.lures },
  }
  const f = fix[id]
  if (f) for (const [k, v] of Object.entries(f)) setPath(it, k, v)
  items[id] = it
}
function setPath(o, p, v) {
  const ks = p.split('.')
  let c = o
  for (const k of ks.slice(0, -1)) c = c[k]
  c[ks.at(-1)] = v
}
fs.writeFileSync(path.join(__dirname, 'items.out.json'), JSON.stringify({ items }, null, 2) + '\n')
console.log(Object.keys(items).length)
