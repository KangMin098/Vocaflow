// scripts/csat/bundle-drain/M2606/rep.cjs <file> <pairs.json> — 작성본 문자열 치환(줄바꿈 뒤 들여쓰기는 무시하고 찾는다). 하나라도 없으면 실패
const fs = require('fs')
const [f, p] = process.argv.slice(2)
let t = fs.readFileSync(f, 'utf8')
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
for (const [a, b] of JSON.parse(fs.readFileSync(p, 'utf8'))) {
  const re = new RegExp(a.split(/\n\s*/).map(esc).join('\\n(\\s*)'))
  const m = t.match(re)
  if (!m) {
    console.error('MISSING', a)
    process.exit(1)
  }
  const ind = m[1] ?? ''
  t = t.replace(m[0], () => b.replace(/\n\s*/g, '\n' + ind))
}
fs.writeFileSync(f, t)
console.log('ok')
