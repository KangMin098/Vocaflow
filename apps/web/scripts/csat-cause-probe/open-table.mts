// apps/web/scripts/csat-cause-probe/open-table.mts
//
// 따라가 보기 열림 표 — 묶음(batch 접두)에 실린 문항마다 **오답 선지별로** 화면이 따라가 보기를 여는지 센다.
// 화면 · 응답지 진입과 같은 `probeAvailability` 를 같은 행(state open · 발행 판본)으로 부른다. 조회만 · DB 쓰기 없음.
//   npx tsx scripts/csat-cause-probe/open-table.mts --batch fill-a1- [--out <json>]
import fs from 'node:fs'
import { arg, serviceDb } from '../csat-lecture/env.mts'
import { probeAvailability, type ProbeRow } from '../../src/lib/csat/cause-probe/availability'

const prefix = arg('batch') ?? 'fill-a1-'
const out = arg('out')
const db = await serviceDb()

const { data: tagged, error: e1 } = await db.from('csat_cause_probe').select('item_id').like('batch', `${prefix}%`)
if (e1) throw e1
const ids = [...new Set((tagged ?? []).map((r: { item_id: string }) => r.item_id))].sort()

const rows: ProbeRow[] = []
const pub = new Map<string, number>()
const answer = new Map<string, number>()
for (let i = 0; i < ids.length; i += 50) {
  const part = ids.slice(i, i + 50)
  const [p, a, it] = await Promise.all([
    db.from('csat_cause_probe').select('probe_id,item_id,analysis_version,probe_rev,kind,state,content,answer,target_option,review').in('item_id', part).eq('state', 'open'),
    db.from('csat_item_analyses').select('item_id,version').in('item_id', part).eq('status', 'published'),
    db.from('csat_items').select('id,answer').in('id', part),
  ])
  for (const r of [p, a, it]) if (r.error) throw r.error
  rows.push(...((p.data ?? []) as ProbeRow[]))
  for (const r of (a.data ?? []) as { item_id: string; version: number }[]) pub.set(r.item_id, Math.max(pub.get(r.item_id) ?? 0, r.version))
  for (const r of (it.data ?? []) as { id: string; answer: number | string | null }[]) if (r.answer != null) answer.set(r.id, Number(r.answer))
}

type Line = { item: string; answer: number | null; version: number | null; open: number[]; closed: number[]; hintOnly: number[] }
const table: Line[] = ids.map((id) => {
  const mine = rows.filter((r) => r.item_id === id)
  const ans = answer.get(id) ?? null
  const v = pub.get(id) ?? null
  const line: Line = { item: id, answer: ans, version: v, open: [], closed: [], hintOnly: [] }
  for (const c of [1, 2, 3, 4, 5]) {
    if (c === ans) continue
    const a = probeAvailability(mine, v, c)
    if (a.available) line.open.push(c)
    else if (a.hintOnly) line.hintOnly.push(c)
    else line.closed.push(c)
  }
  return line
})
const all = table.filter((l) => l.closed.length === 0 && l.hintOnly.length === 0).length
const none = table.filter((l) => l.open.length === 0)
const partial = table.filter((l) => l.open.length > 0 && (l.closed.length > 0 || l.hintOnly.length > 0))
const summary = { batch: prefix, items: table.length, every_wrong_opens: all, partial: partial.length, never_opens: none.length, never_opens_items: none.map((l) => l.item), partial_items: partial.map((l) => `${l.item}(닫힘 ${[...l.closed, ...l.hintOnly].join('·')})`), no_answer: table.filter((l) => l.answer == null).map((l) => l.item) }
console.log(JSON.stringify(summary))
if (out) fs.writeFileSync(out, JSON.stringify({ summary, table }, null, 1))
