// scripts/csat/bundle-drain/M2406/merge.cjs — items.out.json 을 items/M2406.json 에 더한다(빠른 노선 noStamp 문항 보존 · 재실행 안전)
const fs = require('fs')
const path = require('path')
const out = JSON.parse(fs.readFileSync(path.join(__dirname, 'items.out.json'), 'utf8'))
const f = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items/M2406.json')
const cur = JSON.parse(fs.readFileSync(f, 'utf8'))
for (const [id, it] of Object.entries(out.items)) {
  if (cur.items[id] && cur.items[id].noStamp) throw new Error(`${id} 빠른 노선 문항 — 덮지 않음`)
  cur.items[id] = it
}
cur.items = Object.fromEntries(Object.entries(cur.items).sort((a, b) => Number(a[0].split('#')[1]) - Number(b[0].split('#')[1])))
fs.writeFileSync(f, JSON.stringify(cur, null, 2) + '\n')
console.log('M2406', Object.keys(cur.items).length)
