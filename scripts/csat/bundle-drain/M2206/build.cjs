// scripts/csat/bundle-drain/M2206/build.cjs — part*.cjs 작성본을 모아 items.out.json 과 회차 파일(M2206.json)을 쓴다
const fs = require('fs')
const path = require('path')
const items = {}
for (const f of fs.readdirSync(__dirname).filter((x) => /^part\d+\.cjs$/.test(x)).sort()) {
  delete require.cache[require.resolve(path.join(__dirname, f))]
  Object.assign(items, require(path.join(__dirname, f)))
}
const ordered = Object.fromEntries(Object.entries(items).sort((a, b) => Number(a[0].split('#')[1]) - Number(b[0].split('#')[1])))
const out = JSON.stringify({ exam: 'M2206', spec: 'item-v1', items: ordered }, null, 2) + '\n'
fs.writeFileSync(path.join(__dirname, 'items.out.json'), out)
if (process.argv.includes('--write')) fs.writeFileSync(path.resolve(__dirname, '../../../../apps/web/src/lib/csat/items/M2206.json'), out)
console.log(Object.keys(ordered).length, 'items')
