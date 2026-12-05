// scripts/csat/bundle-drain/2014A/build.cjs — gen-*.cjs 작성본을 모아 stage.json({exam, items}) 을 쓴다
const fs = require('fs')
const path = require('path')
const items = {}
for (const f of fs.readdirSync(__dirname).filter((x) => /^gen-.*\.cjs$/.test(x)).sort()) Object.assign(items, require(path.join(__dirname, f)))
const cur = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../../apps/web/src/lib/csat/items/2014A.json'), 'utf8'))
for (const id of Object.keys(items)) if (cur.items[id]) delete items[id]
fs.writeFileSync(path.join(__dirname, 'stage.json'), JSON.stringify({ exam: '2014A', items }, null, 1) + '\n')
console.log('staged', Object.keys(items).length)
