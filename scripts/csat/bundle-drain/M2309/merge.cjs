// scripts/csat/bundle-drain/M2309/merge.cjs — items.out.json 작성본을 회차 파일에 합친다(빠른 노선 noStamp 문항은 그대로 둔다)
const fs = require('fs')
const path = require('path')
const F = path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items/M2309.json')
const cur = JSON.parse(fs.readFileSync(F, 'utf8'))
const out = JSON.parse(fs.readFileSync(path.join(__dirname, 'items.out.json'), 'utf8'))
const keep = new Set(['M2309#26', 'M2309#27', 'M2309#30'])
const all = { ...cur.items }
for (const [k, v] of Object.entries(out.items)) if (!keep.has(k)) all[k] = v
const sorted = Object.fromEntries(Object.entries(all).sort((a, b) => Number(a[0].split('#')[1]) - Number(b[0].split('#')[1])))
fs.writeFileSync(F, JSON.stringify({ ...cur, items: sorted }, null, 2) + '\n')
console.log('items', Object.keys(sorted).length)
