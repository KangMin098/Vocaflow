// scripts/csat/bundle-drain/M2406/build.cjs — gen-*.cjs 작성본을 items.out.json 으로 모은다(검사 통과분 적재는 merge.cjs)
const fs = require('fs')
const path = require('path')
const items = {}
for (const f of fs.readdirSync(__dirname).filter((f) => /^gen-.*\.cjs$/.test(f)).sort()) Object.assign(items, require(path.join(__dirname, f)))
const sorted = Object.fromEntries(Object.entries(items).sort((a, b) => Number(a[0].split('#')[1]) - Number(b[0].split('#')[1])))
fs.writeFileSync(path.join(__dirname, 'items.out.json'), JSON.stringify({ exam: 'M2406', spec: 'item-v1', items: sorted }, null, 2) + '\n')
console.log('items', Object.keys(sorted).length)
