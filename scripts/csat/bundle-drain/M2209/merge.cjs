// scripts/csat/bundle-drain/M2209/merge.cjs — items.out.json 을 M2209.json 에 넣는다(기존 빠른 길 noStamp 문항은 그대로 둔다)
const fs = require('fs')
const path = require('path')
const F = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items/M2209.json')
const cur = JSON.parse(fs.readFileSync(F, 'utf8'))
const out = JSON.parse(fs.readFileSync(path.join(__dirname, 'items.out.json'), 'utf8'))
const all = { ...out.items }
for (const [k, v] of Object.entries(cur.items)) if (!all[k]) all[k] = v
const sorted = Object.fromEntries(Object.entries(all).sort((a, b) => Number(a[0].split('#')[1]) - Number(b[0].split('#')[1])))
fs.writeFileSync(F, JSON.stringify({ ...cur, items: sorted }, null, 2) + '\n')
console.log('items', Object.keys(sorted).length)
