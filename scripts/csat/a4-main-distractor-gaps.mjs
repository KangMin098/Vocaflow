// scripts/csat/a4-main-distractor-gaps.mjs
//
// A4 — 평가원 정답률 60% 미만 문항의 **주 오답**(오답 가운데 가장 많이 고른 선지) 설명 빈 곳을 센다. 조회만 · 파일만.
// 결함 = 발행 판본의 그 선지에 how_to_reject 가 없거나 짧음(40자 미만) · 또는 오답이 틀린 진술인 유형(V14 예외 아님)인데
// why_tempting 이 없거나 짧음(20자 미만). 부정형 발문의 참 진술 오답은 규칙상 why_tempting 이 없다(V14) — 결함이 아니다.
//   node scripts/csat/a4-main-distractor-gaps.mjs [--out <json>]
import fs from 'node:fs'
import { createScriptClient } from '../lib/supabase-client.mjs'
import { distractorsAreTrue } from './lib-analysis-rules.mjs'

for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const oi = process.argv.indexOf('--out')
const out = oi > 0 ? process.argv[oi + 1] : null
const db = createScriptClient({ quiet: true })

async function all(q) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q().range(from, from + 999)
    if (error) throw error
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

const stats = (await all(() => db.from('csat_item_response_stats').select('exam_id,no,correct_rate,choice_rates,answer').eq('verified', true).lt('correct_rate', 60)))
  .filter((s) => !/^H/.test(s.exam_id))
const ids = stats.map((s) => `${s.exam_id}#${s.no}`)
const items = new Map()
const pub = new Map()
for (let i = 0; i < ids.length; i += 200) {
  const part = ids.slice(i, i + 200)
  const [it, an] = await Promise.all([
    db.from('csat_items').select('id,type_id,stem').in('id', part),
    db.from('csat_item_analyses').select('item_id,version,choice_analysis').in('item_id', part).eq('status', 'published'),
  ])
  if (it.error) throw it.error
  if (an.error) throw an.error
  for (const r of it.data) items.set(r.id, r)
  for (const r of an.data) if (!pub.has(r.item_id) || pub.get(r.item_id).version < r.version) pub.set(r.item_id, r)
}

const gaps = []
let checked = 0
for (const s of stats) {
  const id = `${s.exam_id}#${s.no}`
  const it = items.get(id)
  const a = pub.get(id)
  if (!it || !a || !Array.isArray(s.choice_rates)) continue
  let main = null
  s.choice_rates.forEach((r, i) => { const n = i + 1; if (n !== s.answer && r != null && (main == null || r > s.choice_rates[main - 1])) main = n })
  if (main == null) continue
  checked += 1
  const c = (a.choice_analysis ?? []).find((x) => Number(x.n) === main)
  const why = []
  if (!c) why.push('선지 항목 없음')
  else {
    if ((c.how_to_reject ?? '').length < 40) why.push('how_to_reject 짧음')
    if (!distractorsAreTrue(it.type_id, it.stem) && (c.why_tempting ?? '').length < 20) why.push('why_tempting 없음')
  }
  if (why.length) gaps.push({ item_id: id, type_id: it.type_id, version: a.version, main, rate: s.choice_rates[main - 1], correct_rate: Number(s.correct_rate), why })
}
const byType = {}
for (const g of gaps) byType[g.type_id] = (byType[g.type_id] ?? 0) + 1
console.log(JSON.stringify({ checked, gaps: gaps.length, byType }))
if (out) fs.writeFileSync(out, JSON.stringify({ checked, gaps }, null, 1))
