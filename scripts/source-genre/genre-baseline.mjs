// scripts/source-genre/genre-baseline.mjs
//
// 기출 갈래 기준표(17:24 ①) — csat_item_genre ⋈ csat_items(유형)를 집계해 유형 × 갈래 비율을 JSON 으로 낸다.
// 지문 본문은 읽지 않는다(집계 값만). 같은 규칙: admin 「갈래 기준」 탭(RPC admin_csat_genre_baseline + apps/web/src/lib/factory/source-slots/genre.ts)
//   in_scope 문항만 · 아직 판정 안 됨 = mode · field · register · abstraction 가운데 하나라도 null · 비율 분모 = 그 열이 판정된 문항 · 폐지 유형(retired)은 표시만. 실행(cwd = .env.local 있는 main-serving):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/genre-baseline.mjs > out.json

import { serviceDb } from '../textbook/_bank.mjs'

const db = await serviceDb()
const rows = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('csat_item_genre')
    .select('item_id, mode, field, register, abstraction, words, csat_items!inner(type_id, in_scope, csat_types(name, status))')
    .eq('csat_items.in_scope', true)
    .range(from, from + 999)
  if (error) throw error
  rows.push(...data)
  if (data.length < 1000) break
}

const COLS = ['mode', 'field', 'register', 'abstraction']
const byType = new Map()
const all = { n: 0, words: 0, words_n: 0, mode: {}, field: {}, register: {}, abstraction: {}, unjudged: 0 }
for (const r of rows) {
  const t = r.csat_items.type_id
  if (!byType.has(t)) byType.set(t, { type_id: t, name: r.csat_items.csat_types?.name ?? t, retired: r.csat_items.csat_types?.status === 'retired', n: 0, words: 0, words_n: 0, mode: {}, field: {}, register: {}, abstraction: {}, unjudged: 0 })
  for (const g of [byType.get(t), all]) {
    g.n += 1
    if (r.words != null) { g.words += r.words; g.words_n += 1 }
    if (COLS.some((c) => r[c] == null)) g.unjudged += 1
    for (const c of COLS) if (r[c] != null) g[c][r[c]] = (g[c][r[c]] ?? 0) + 1
  }
}
// 낱말 평균은 낱말 수가 있는 문항만 분모(admin 탭 genre.ts 와 같은 규칙) · 없으면 null.
const fin = (g) => ({ ...g, words: g.words_n ? Math.round(g.words / g.words_n) : null })
console.log(JSON.stringify({ total: fin(all), types: [...byType.values()].map(fin).sort((a, b) => a.type_id.localeCompare(b.type_id)) }, null, 1))
