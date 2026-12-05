// scripts/csat/bundle-drain/M2106/build.cjs — gen-*.cjs 를 모아 stage.json 을 쓰고, 검사용 merged.check.json(현 items/M2106.json + stage)을 만든다
const fs = require('fs')
const path = require('path')
const items = {}
for (const f of fs.readdirSync(__dirname).filter((x) => /^gen-.*\.cjs$/.test(x)).sort()) Object.assign(items, require(path.join(__dirname, f)))
const excluded = JSON.parse(fs.readFileSync(path.join(__dirname, 'excluded.json'), 'utf8')).excluded.map((e) => e.id)
for (const id of excluded) delete items[id]
const cur = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../../apps/web/src/lib/csat/items/M2106.json'), 'utf8'))
for (const id of Object.keys(cur.items)) delete items[id]
const sorted = Object.fromEntries(Object.entries(items).sort((a, b) => Number(a[0].split('#')[1]) - Number(b[0].split('#')[1])))
fs.writeFileSync(path.join(__dirname, 'stage.json'), JSON.stringify({ exam: 'M2106', items: sorted }, null, 1) + '\n')
const merged = { ...cur, items: { ...cur.items, ...sorted } }
fs.writeFileSync(path.join(__dirname, 'merged.check.json'), JSON.stringify(merged, null, 1) + '\n')
console.log('staged', Object.keys(sorted).length)
