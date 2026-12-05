// scripts/csat/bundle-drain/gold/merge-b.cjs
// items-b.out.json 을 회차 파일에 보탠다. 기존 문항은 건드리지 않는다(같은 id 는 덮어쓰지 않고 멈춘다).
//   node merge-b.cjs            → apps/web/src/lib/csat/items/<회차>.json 에 병합
//   node merge-b.cjs --dry DIR  → DIR/<회차>.json 에 이번 문항만 써서 검사용으로 둔다
const fs = require('fs')
const path = require('path')
const D = __dirname
const out = JSON.parse(fs.readFileSync(path.join(D, 'items-b.out.json'), 'utf8'))
const dry = process.argv.indexOf('--dry')
const dir = dry >= 0 ? process.argv[dry + 1] : path.resolve(D, '../../../../apps/web/src/lib/csat/items')
const byExam = {}
for (const [id, it] of Object.entries(out.items)) (byExam[id.split('#')[0]] ??= {})[id] = it
for (const [exam, items] of Object.entries(byExam)) {
  const f = path.join(dir, `${exam}.json`)
  const cur = dry < 0 && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { exam, spec: 'item-v1', items: {} }
  for (const id of Object.keys(items)) if (cur.items[id]) throw new Error(`${id} 이미 있음 — 덮어쓰지 않는다`)
  Object.assign(cur.items, items)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(f, JSON.stringify(cur, null, 2) + '\n')
  console.log(exam, Object.keys(items).join(' '))
}
