// scripts/csat/bundle-drain/2022/merge.cjs
// gen-*.cjs 작성본을 모아 apps/web/src/lib/csat/items/2022.json 으로 적재한다. excluded.json 에 든 문항은 뺀다.
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const OUT = path.resolve(DIR, '../../../../apps/web/src/lib/csat/items/2022.json')
const excluded = fs.existsSync(path.join(DIR, 'excluded.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'excluded.json'), 'utf8')) : []
const skip = new Set(excluded.map((e) => e.id))
const all = {}
for (const f of fs.readdirSync(DIR).filter((f) => /^gen-.*\.cjs$/.test(f)).sort()) Object.assign(all, require(path.join(DIR, f)))
const items = {}
for (const id of Object.keys(all).sort((a, b) => Number(a.split('#')[1]) - Number(b.split('#')[1]))) if (!skip.has(id)) items[id] = all[id]
fs.writeFileSync(OUT, JSON.stringify({ exam: '2022', spec: 'item-v1', items }, null, 2) + '\n')
console.log(`적재 ${Object.keys(items).length} · 제외 ${skip.size}`)
