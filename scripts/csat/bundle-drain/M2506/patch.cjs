// scripts/csat/bundle-drain/M2506/patch.cjs — 작성본 문구 고치기(작업용): node patch.cjs <patches.json>  [[file, old, new], …]
const fs = require('fs')
const path = require('path')
const list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
let bad = 0
for (const [f, a, b] of list) {
  const p = path.join(__dirname, f)
  const s = fs.readFileSync(p, 'utf8')
  const n = s.split(a).length - 1
  if (n !== 1) { console.log(`✗ ${f} (${n}) ${a.slice(0, 40)}`); bad++; continue }
  fs.writeFileSync(p, s.replace(a, () => b))
}
console.log(bad ? `실패 ${bad}` : `적용 ${list.length}`)
