// scripts/csat/method/m5/overlay/export-analyses.mjs
// 분석 overlay 입력 — 평가원 문항의 발행 분석 최신판을 유형별로 내보낸다(SELECT 전용 · DB 쓰기 없음).
//   출력 scripts/csat/method/m5/overlay/in/<type>.json · 2차 holdout(2023 · M2409 · 2018)은 뺀다.
//   유형 보고(csat_type_reports kice)도 함께 내보낸다. 재실행 안전(덮어쓴다).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { isKiceExam } from '../../../lib-exam-id.mjs'

const D = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(D, '../../../../..')
for (const f of ['apps/web/.env.local', '.env.local']) {
  try {
    for (const line of fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch { /* 다음 후보 */ }
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const HOLD2 = new Set(['2023', 'M2409', '2018'])
const ledger = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/csat/method/ledger/criteria.json'), 'utf8'))
const TYPES = Object.keys(ledger.types)

async function all(q) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q().range(from, from + 999)
    if (error) throw new Error(error.message)
    out.push(...data)
    if (data.length < 1000) return out
  }
}
const items = (await all(() => db.from('csat_items').select('id, exam_id, no, type_id').in('type_id', TYPES).order('id')))
  .filter((it) => isKiceExam(it.exam_id) && !HOLD2.has(it.exam_id))
const byId = new Map(items.map((it) => [it.id, it]))
const ids = [...byId.keys()]
const rows = []
for (let i = 0; i < ids.length; i += 200) {
  const { data, error } = await db.from('csat_item_analyses')
    .select('item_id, version, design_intent, measured_ability, solve_procedure, choice_analysis, answer_locus')
    .in('item_id', ids.slice(i, i + 200)).eq('status', 'published')
  if (error) throw new Error(error.message)
  rows.push(...data)
}
const latest = new Map()
for (const r of rows) if (!latest.has(r.item_id) || latest.get(r.item_id).version < r.version) latest.set(r.item_id, r)
const { data: reps, error: repErr } = await db.from('csat_type_reports')
  .select('type_id, organizer, grade, recurring_traps, failure_modes, procedure_steps, answer_locus_pattern').eq('status', 'published').eq('organizer', 'kice')
if (repErr) throw new Error(repErr.message)
fs.mkdirSync(path.join(D, 'in'), { recursive: true })
const sum = {}
for (const t of TYPES) {
  const its = [...latest.values()].filter((r) => byId.get(r.item_id).type_id === t).sort((a, b) => a.item_id.localeCompare(b.item_id))
  const report = (reps ?? []).filter((r) => r.type_id === t)
  fs.writeFileSync(path.join(D, 'in', `${t}.json`), JSON.stringify({ type_id: t, report, items: its }, null, 1) + '\n')
  sum[t] = { items: its.length, reports: report.length }
}
console.log(JSON.stringify(sum))
