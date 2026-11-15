// apps/web/scripts/csat-check-tools/load-materials.mts
//
// **「짧은 확인」 재료를 `csat_check_material` 에 싣는다(S10 §1-5).** 개발 DB · 서비스 키. 기본은 dry-run, `--commit` 일 때만 쓴다.
//
//   npx tsx scripts/csat-check-tools/load-materials.mts --in <assemble 이 낸 materials.json> [--commit]
//
// 재실행 안전 — material_id 로 upsert(같은 입력이면 같은 행). 3명 모두 통과(review.votes = 3)가 아닌 행은 싣지 않고 멈춘다.
// 문장 묶음은 probe_id 만 싣는다 — 싣기 전에 그 미니 문항이 열려 있고 3명 통과이며 지금 발행 판본과 같은지 DB 에서 다시 확인한다(아니면 멈춘다).
import fs from 'node:fs'
import path from 'node:path'

import { arg, serviceDb } from '../csat-lecture/env.mts'

if (!arg('in')) throw new Error('--in 이 필요하다')
const commit = process.argv.includes('--commit')
type Row = { material_id: string; tool: string; set_id: string; seq: number; content: { probe_id?: string }; review: { votes?: number; pass?: boolean }; state: string }
const input = JSON.parse(fs.readFileSync(path.resolve(arg('in')!), 'utf8')) as { material_rev: string; rows: Row[] }
const rows = input.rows
for (const r of rows) if (r.state !== 'open' || r.review?.pass !== true || r.review.votes !== 3) throw new Error(`${r.material_id}: 3명 모두 통과가 아니다`)
if (new Set(rows.map((r) => r.material_id)).size !== rows.length) throw new Error('material_id 가 겹친다')
if (new Set(rows.map((r) => `${r.tool}|${r.set_id}|${r.seq}`)).size !== rows.length) throw new Error('묶음 안의 자리가 겹친다')

const db = await serviceDb()
// 문장 묶음이 가리키는 미니 문항 확인
const probeIds = rows.filter((r) => r.tool === 'sentence_check').map((r) => String(r.content.probe_id))
const bad: string[] = []
for (let i = 0; i < probeIds.length; i += 100) {
  const part = probeIds.slice(i, i + 100)
  const p = await db.from('csat_cause_probe').select('probe_id,item_id,kind,state,analysis_version,review').in('probe_id', part).limit(500)
  if (p.error) throw new Error(`미니 문항 조회 실패: ${p.error.message}`)
  // 보류 관문(S14) — 보류 중인 시험의 문항에서 나온 미니 문항은 재료로 싣지 않는다. 판정을 못 하면 멈춘다
  const exams = [...new Set((p.data as { item_id: string }[]).map((x) => x.item_id.split('#')[0]))]
  const held = await db.rpc('csat_ec_embargoed_exams', { p_exams: exams })
  if (held.error || !Array.isArray(held.data)) throw new Error(`보류 판정 실패: ${held.error?.message ?? '배열이 아님'}`)
  if (held.data.length) throw new Error(`보류 중인 시험의 문항은 재료로 싣지 않는다: ${held.data.join(', ')}`)
  const got = new Map((p.data as { probe_id: string; item_id: string; kind: string; state: string; analysis_version: number; review: { votes?: number } }[]).map((x) => [x.probe_id, x]))
  const a = await db.from('csat_item_analyses').select('item_id,version').eq('status', 'published').in('item_id', [...new Set([...got.values()].map((x) => x.item_id))]).limit(2000)
  if (a.error) throw new Error(`판본 조회 실패: ${a.error.message}`)
  const cur = new Map<string, number>()
  for (const x of a.data as { item_id: string; version: number }[]) cur.set(x.item_id, Math.max(cur.get(x.item_id) ?? 0, x.version))
  for (const id of part) {
    const x = got.get(id)
    if (!x || x.kind !== 'sentence' || x.state !== 'open' || x.review?.votes !== 3 || x.analysis_version !== cur.get(x.item_id)) bad.push(id)
  }
}
if (bad.length) throw new Error(`열려 있지 않거나 판본이 다른 문장 미니 문항: ${bad.join(', ')}`)

const before = await db.from('csat_check_material').select('material_id', { count: 'exact', head: true })
if (before.error) throw new Error(`적재 전 행 수 조회 실패: ${before.error.message}`)
if (commit) {
  for (let i = 0; i < rows.length; i += 200) {
    const r = await db.from('csat_check_material').upsert(rows.slice(i, i + 200), { onConflict: 'material_id' })
    if (r.error) throw new Error(`적재 실패: ${r.error.message}`)
  }
}
const after = await db.from('csat_check_material').select('material_id', { count: 'exact', head: true })
if (after.error) throw new Error(`적재 뒤 행 수 조회 실패: ${after.error.message}`)
const by = rows.reduce<Record<string, number>>((m, r) => { const k = `${r.tool}:${r.set_id}`; m[k] = (m[k] ?? 0) + 1; return m }, {})
console.log(JSON.stringify({ material_rev: input.material_rev, rows: rows.length, by_set: by, table_rows_before: before.count, table_rows_after: after.count, commit }))
