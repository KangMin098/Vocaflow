// scripts/csat/bundle-drain/M2609/merge.cjs — gen-*.cjs 작성본을 apps/web/src/lib/csat/items/M2609.json 에 더한다(기존 문항 보존 · 재실행 안전)
const fs = require('fs')
const path = require('path')
const F = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items/M2609.json')
const cur = JSON.parse(fs.readFileSync(F, 'utf8'))
const skip = new Set((process.env.SKIP || '').split(',').filter(Boolean))
for (const g of fs.readdirSync(__dirname).filter((f) => /^gen-.*\.cjs$/.test(f)).sort()) {
  const items = require(path.join(__dirname, g))
  for (const [id, it] of Object.entries(items)) if (!skip.has(id)) cur.items[id] = it
}
const order = Object.keys(cur.items).sort((a, b) => Number(a.split('#')[1]) - Number(b.split('#')[1]))
cur.items = Object.fromEntries(order.map((k) => [k, cur.items[k]]))
fs.writeFileSync(F, JSON.stringify(cur, null, 2) + '\n')
console.log('M2609 items', order.length)
