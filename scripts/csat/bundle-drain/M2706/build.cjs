// scripts/csat/bundle-drain/M2706/build.cjs
// M2706 작성본(g*.cjs)을 모아 결속(분석 판본 · 지문 해시)을 붙여 items/M2706.json 으로 쓴다.
// 원천: input.json(case-line-export, 읽기 전용). 제외 목록 excluded.json 의 문항은 싣지 않는다.
const fs = require('fs')
const path = require('path')

const DIR = __dirname
const src = JSON.parse(fs.readFileSync(path.join(DIR, 'input.json'), 'utf8'))
const bind = Object.fromEntries(src.items.map((i) => [i.id, i]))
const excluded = fs.existsSync(path.join(DIR, 'excluded.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'excluded.json'), 'utf8')).items.map((x) => x.id) : []
const all = {}
for (const f of fs.readdirSync(DIR).filter((f) => /^g\d+\.cjs$/.test(f)).sort()) Object.assign(all, require(path.join(DIR, f)))
const items = {}
for (const id of Object.keys(all).sort((a, b) => Number(a.split('#')[1]) - Number(b.split('#')[1]))) {
  if (excluded.includes(id)) continue
  const b = bind[id]
  const { type_id, noStamp, ...rest } = all[id]
  items[id] = { type_id, analysis_version: b.bind.version, passage_sha: b.bind.passage_sha, ...(noStamp ? { noStamp } : {}), ...rest }
}
const OUT = path.resolve(DIR, '../../../../apps/web/src/lib/csat/items/M2706.json')
fs.writeFileSync(OUT, JSON.stringify({ exam: 'M2706', spec: 'item-v1', items }, null, 2) + '\n')
console.log(`M2706: ${Object.keys(items).length}문항 → ${OUT}`)
