// scripts/csat/compare-v3-visible.mjs
//
// 공개 비교 쌍(compare-v3-data.json)이 **양쪽 문항 화면에서 실제로 뜨는지** 센다. 조회만.
// 화면(projectV3Pairs)과 같은 조건: 이 문항 탐구 데이터가 지금 발행 분석 판본과 같고(stale 아님),
// 양쪽 결속(binding.analysis_version · units_hash)이 지금 공개 탐구(inquiry-data.json v3)와 같아야 뜬다.
//   node --tls-max-v1.2 scripts/csat/compare-v3-visible.mjs [--out <json>]
import fs from 'node:fs'
import { createScriptClient } from '../lib/supabase-client.mjs'

for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const oi = process.argv.indexOf('--out')
const out = oi > 0 ? process.argv[oi + 1] : null
const cmp = JSON.parse(fs.readFileSync('apps/web/src/lib/csat/compare-v3-data.json', 'utf8'))
const inq = JSON.parse(fs.readFileSync('apps/web/src/lib/csat/inquiry-data.json', 'utf8')).items
const ids = [...new Set(Object.values(cmp.pairs).flatMap((p) => [p.left, p.right]))]
const db = createScriptClient({ quiet: true })
const pub = new Map()
for (let i = 0; i < ids.length; i += 200) {
  const { data, error } = await db.from('csat_item_analyses').select('item_id,version').in('item_id', ids.slice(i, i + 200)).eq('status', 'published')
  if (error) throw error
  for (const r of data) pub.set(r.item_id, Math.max(pub.get(r.item_id) ?? 0, r.version))
}
const ready = (id) => inq[id] && inq[id].review === 'verified' && Number(inq[id].analysis_version) === pub.get(id)
const drift = (id, b) => {
  const now = inq[id]?.v3
  if (!now?.units_hash) return 'units 없음'
  if (b?.units_hash && now.units_hash !== b.units_hash) return 'units 다름'
  if (b?.analysis_version != null && pub.get(id) !== b.analysis_version) return `판본 ${b.analysis_version}≠${pub.get(id)}`
  return null
}
const hidden = []
let both = 0
for (const [pid, p] of Object.entries(cmp.pairs)) {
  const why = []
  for (const [side, id] of [['left', p.left], ['right', p.right]]) {
    if (!ready(id)) why.push(`${id} 탐구 stale(${inq[id]?.analysis_version}≠${pub.get(id)})`)
    const d = drift(id, p.binding?.[side])
    if (d) why.push(`${id} ${d}`)
  }
  // 문항별 목록에 양쪽 다 실려 있어야 양방향으로 조회된다
  if (!(cmp.items[p.left] ?? []).includes(pid) || !(cmp.items[p.right] ?? []).includes(pid)) why.push('items 목록 누락')
  if (why.length) hidden.push({ pid, why: [...new Set(why)] })
  else both += 1
}
const byItem = {}
for (const h of hidden) for (const w of h.why) { const id = w.split(' ')[0]; byItem[id] = (byItem[id] ?? 0) + 1 }
console.log(JSON.stringify({ pairs: Object.keys(cmp.pairs).length, visible_both_sides: both, hidden: hidden.length, byItem }))
if (out) fs.writeFileSync(out, JSON.stringify({ both, hidden }, null, 1))
