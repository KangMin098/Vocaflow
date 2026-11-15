// scripts/csat/skeleton/standards-cross.mjs
// H1 — 평가원 「교육과정 근거」(트랙 A 수집 · _s/standards/<exam>.json) × v5 1층 과제 교차표. 파일만 읽는다.
//   node scripts/csat/skeleton/standards-cross.mjs --standards <_s/standards> --materials <_v/materials> --listening <_v/listening> --out <file.json>
import fs from 'node:fs'
import path from 'node:path'
import { loadListeningTasks } from '../virtual/materials.mjs'

const arg = (k) => process.argv[process.argv.indexOf(k) + 1]
const DIR = arg('--standards'), LT = loadListeningTasks(arg('--listening'))
const task = new Map()
for (const line of fs.readFileSync(path.join(arg('--materials'), 'items.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line)
  task.set(r.item_id, r.section === 'listening' ? LT.get(r.item_id)?.task ?? null : r.primary_task ?? null)
}
const cross = {}, perTask = {}, guidance = {}, noTask = []
let items = 0
for (const f of fs.readdirSync(DIR).filter((x) => /^\d{4}\.json$/.test(x))) {
  const era = Number(f.slice(0, 4)) >= 2021 ? '2015' : '2009'
  for (const it of JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))) {
    items++
    const t = task.get(it.item_id)
    if (!t) { noTask.push(it.item_id); continue }
    const key = `${era}|${t}`
    const p = (perTask[key] ??= { items: 0, guidanceOnly: 0, combos: {} })
    p.items++
    if (it.guidance_only) { p.guidanceOnly++; guidance[t] = (guidance[t] ?? 0) + 1 }
    const codes = [...new Set(it.standard_codes)].sort()
    const combo = codes.join(' + ') || '(지침만)'
    p.combos[combo] = (p.combos[combo] ?? 0) + 1
    for (const c of codes) { const row = ((cross[era] ??= {})[c] ??= {}); row[t] = (row[t] ?? 0) + 1 }
  }
}
// 과제마다: 코드 조합 수 · 가장 흔한 조합의 비율(한 과제가 한 가지 공식 근거에 묶이는 정도)
const summary = Object.fromEntries(Object.entries(perTask).sort().map(([k, p]) => {
  const combos = Object.entries(p.combos).sort((a, b) => b[1] - a[1])
  return [k, { items: p.items, guidanceOnly: p.guidanceOnly, distinctCombos: combos.length, topCombo: combos[0][0], topShare: +(combos[0][1] / p.items).toFixed(2), combos: Object.fromEntries(combos) }]
}))
// 코드마다: 그 코드를 근거로 든 문항이 어느 과제에 흩어지나
const byCode = Object.fromEntries(Object.entries(cross).map(([era, rows]) => [era, Object.fromEntries(Object.entries(rows).sort().map(([c, r]) => [c, Object.fromEntries(Object.entries(r).sort((a, b) => b[1] - a[1]))]))]))
fs.writeFileSync(arg('--out'), JSON.stringify({ items, noTask, summary, byCode }, null, 1))
console.log('items', items, 'noTask', noTask.length, noTask.slice(0, 8).join(' '))
for (const [k, v] of Object.entries(summary)) console.log(k, `n${v.items} 지침만 ${v.guidanceOnly} 조합 ${v.distinctCombos} 최다 ${v.topShare}`, JSON.stringify(v.combos))
for (const [c, r] of Object.entries(byCode['2015'])) console.log(c, JSON.stringify(r))
