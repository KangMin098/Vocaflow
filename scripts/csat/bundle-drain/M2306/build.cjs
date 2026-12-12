// scripts/csat/bundle-drain/M2306/build.cjs — 작성본(gen-*.cjs)을 결속(판본 · 지문 해시 · 유형)과 묶어 items.out.json 과 회차 파일로 적는다.
// 실행: node build.cjs [--out-only] [--skip id,id] · 회차 파일의 기존 문항(fast lane noStamp 27 · 42 · 45)은 그대로 둔다.
const fs = require('fs')
const path = require('path')
const DIR = __dirname
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))
const skipArg = process.argv.indexOf('--skip')
const skip = new Set(skipArg > 0 ? process.argv[skipArg + 1].split(',') : [])
const parts = ['gen-a.cjs', 'gen-b.cjs', 'gen-c.cjs', 'gen-d.cjs'].filter((f) => fs.existsSync(path.join(DIR, f)))
const written = Object.assign({}, ...parts.map((f) => require(path.join(DIR, f))))
const items = {}
for (const id of Object.keys(written).sort((a, b) => +a.split('#')[1] - +b.split('#')[1])) {
  if (skip.has(id)) continue
  const b = bind[id]
  if (!b) throw new Error(`원천에 없음: ${id}`)
  const { note, case_line, noStamp, lecture } = written[id]
  items[id] = { type_id: b.type_id, analysis_version: b.bind.version, passage_sha: b.bind.passage_sha, ...(noStamp ? { noStamp: true } : {}), note, case_line, lecture }
}
fs.writeFileSync(path.join(DIR, 'items.out.json'), JSON.stringify({ exam: 'M2306', spec: 'item-v1', items }, null, 2) + '\n')
if (!process.argv.includes('--out-only')) {
  const FILE = path.resolve(DIR, '../../../../apps/web/src/lib/csat/items/M2306.json')
  const cur = JSON.parse(fs.readFileSync(FILE, 'utf8'))
  const merged = { ...cur.items, ...items }
  const order = Object.keys(merged).sort((a, b) => +a.split('#')[1] - +b.split('#')[1])
  fs.writeFileSync(FILE, JSON.stringify({ exam: 'M2306', spec: 'item-v1', items: Object.fromEntries(order.map((k) => [k, merged[k]])) }, null, 2) + '\n')
}
console.log(`작성 ${Object.keys(items).length}`)
