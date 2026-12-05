// scripts/csat/bundle-drain/2024/build.cjs — part-*.cjs 작성본을 모아 items.out.json 을 쓴다(검사 전 단계 · 재실행 안전)
const fs = require('fs')
const path = require('path')
const parts = fs.readdirSync(__dirname).filter((f) => /^part-[a-z]\.cjs$/.test(f)).sort()
const items = {}
for (const p of parts) for (const [id, it] of require(path.join(__dirname, p))) items[id] = it
const sorted = Object.fromEntries(Object.entries(items).sort(([a], [b]) => Number(a.split('#')[1]) - Number(b.split('#')[1])))
fs.writeFileSync(path.join(__dirname, 'items.out.json'), JSON.stringify({ exam: '2024', spec: 'item-v1', items: sorted }, null, 2) + '\n')
console.log('작성', Object.keys(sorted).length)
