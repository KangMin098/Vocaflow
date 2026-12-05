// scripts/csat/bundle-drain/2026/crew-s/merge.cjs — items.out.json 을 apps/web/src/lib/csat/items/<회차>.json 에 더한다(기존 문항 보존 · 재실행 안전)
const fs = require('fs')
const path = require('path')
const out = JSON.parse(fs.readFileSync(path.join(__dirname, 'items.out.json'), 'utf8'))
const DIR = path.resolve(__dirname, '../../../../../apps/web/src/lib/csat/items')
for (const [id, it] of Object.entries(out.items)) {
  const exam = id.split('#')[0]
  const f = path.join(DIR, `${exam}.json`)
  const cur = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { exam, spec: 'item-v1', items: {} }
  cur.items[id] = it
  fs.writeFileSync(f, JSON.stringify(cur, null, 2) + '\n')
  console.log(exam, id)
}
