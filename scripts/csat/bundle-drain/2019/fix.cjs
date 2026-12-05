// scripts/csat/bundle-drain/2019/fix.cjs — 작성본 일괄 치환 도우미: node fix.cjs <gen 파일> <치환 json [[찾을 말, 바꿀 말], ...]>
const fs = require('fs')
const f = process.argv[2]
let s = fs.readFileSync(f, 'utf8')
const R = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'))
for (const [a, b] of R) {
  if (!s.includes(a)) {
    console.error('없음:', a.slice(0, 80))
    process.exitCode = 1
    continue
  }
  s = s.split(a).join(b)
}
fs.writeFileSync(f, s)
