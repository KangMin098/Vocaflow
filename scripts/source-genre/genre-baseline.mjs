// scripts/source-genre/genre-baseline.mjs
//
// 기출 갈래 기준표(17:24 ①) — csat_item_genre ⋈ csat_items(유형)를 집계해 유형 × 갈래 비율을 JSON 으로 낸다.
// 지문 본문은 읽지 않는다(집계 값만). 실행(cwd = .env.local 있는 main-serving):
//   pnpm dlx tsx D:/workspace/Vocaflow-source-admin/scripts/source-genre/genre-baseline.mjs > out.json

import { serviceDb } from '../textbook/_bank.mjs'

const db = await serviceDb()
const rows = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('csat_item_genre')
    .select('item_id, mode, field, register, abstraction, words, csat_items!inner(type_id, csat_types(name))')
    .range(from, from + 999)
  if (error) throw error
  rows.push(...data)
  if (data.length < 1000) break
}

const COLS = ['mode', 'field', 'register', 'abstraction']
const byType = new Map()
const all = { n: 0, words: 0, mode: {}, field: {}, register: {}, abstraction: {}, unjudged: 0 }
for (const r of rows) {
  const t = r.csat_items.type_id
  if (!byType.has(t)) byType.set(t, { type_id: t, name: r.csat_items.csat_types?.name ?? t, n: 0, words: 0, mode: {}, field: {}, register: {}, abstraction: {}, unjudged: 0 })
  for (const g of [byType.get(t), all]) {
    g.n += 1
    g.words += r.words ?? 0
    if (COLS.some((c) => r[c] == null)) g.unjudged += 1
    for (const c of COLS) if (r[c] != null) g[c][r[c]] = (g[c][r[c]] ?? 0) + 1
  }
}
const fin = (g) => ({ ...g, words: g.n ? Math.round(g.words / g.n) : 0 })
console.log(JSON.stringify({ total: fin(all), types: [...byType.values()].map(fin).sort((a, b) => a.type_id.localeCompare(b.type_id)) }, null, 1))
