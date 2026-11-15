// apps/web/scripts/csat-traps/export.mts
//
// **오답 함정 표준 계열(S3 H11) 드레인 — 1단계(export).** 읽기 전용. `csat_dx_option_trap` 의 선지마다
// 문항 유형 · 옛 문구(trap_key) · 분석의 「끌리는 이유」 를 청크로 뽑는다. 계열 정의 · 경계 규칙의 정본은
// 공유 폴더 `_s/trap-families.md`(여기에 다시 쓰지 않는다).
//
//   npx tsx scripts/csat-traps/export.mts --out <폴더> [--size 1400]
//
// 출력: <폴더>/chunk-NN.json = [{ key: "<item_id>|<option_no>|<analysis_version>", type, trap, why }]
// 재실행 안전: 같은 DB 상태면 같은 청크(item_id · option_no 정렬). out 파일은 건드리지 않는다.
// ⚠️ why 에는 지문 인용이 섞일 수 있다 — 출력 폴더는 저장소 밖(공유 폴더)에 둔다.
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'

const out = path.resolve(arg('out') ?? '../../scripts/csat/trap-drain')
const size = Number(arg('size', '1400'))
const db = await serviceDb()

async function all<T>(table: string, select: string, order: string[], filter?: (q: ReturnType<ReturnType<typeof db.from>['select']>) => unknown): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(select)
    if (filter) q = filter(q) as typeof q
    for (const o of order) q = q.order(o)
    const { data, error } = await q.range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...((data ?? []) as T[]))
    if (!data || data.length < 1000) break
  }
  return rows
}

type Trap = { item_id: string; option_no: number; trap_key: string; analysis_version: number }
type Ana = { item_id: string; version: number; choice_analysis: { n?: number; why_tempting?: string }[] | null }
const traps = await all<Trap>('csat_dx_option_trap', 'item_id,option_no,trap_key,analysis_version', ['item_id', 'option_no'])
const items = await all<{ id: string; type_id: string | null }>('csat_items', 'id,type_id', ['id'])
const anas = await all<Ana>('csat_item_analyses', 'item_id,version,choice_analysis', ['item_id', 'version'])
const typeOf = new Map(items.map((i) => [i.id, i.type_id ?? '?']))
const why = new Map<string, string>()
for (const a of anas) for (const c of a.choice_analysis ?? []) if (c?.n != null && typeof c.why_tempting === 'string') why.set(`${a.item_id}|${c.n}|${a.version}`, c.why_tempting)

let noWhy = 0
const recs = traps.map((t) => {
  const key = `${t.item_id}|${t.option_no}|${t.analysis_version}`
  const w = why.get(key) ?? ''
  if (!w) noWhy += 1
  return { key, type: typeOf.get(t.item_id) ?? '?', trap: t.trap_key, why: w.length > 220 ? `${w.slice(0, 220)}…` : w }
})
fs.mkdirSync(out, { recursive: true })
let n = 0
for (let i = 0; i < recs.length; i += size) {
  n += 1
  writeJson(path.join(out, `chunk-${String(n).padStart(2, '0')}.json`), recs.slice(i, i + size))
}
console.log(`options=${recs.length} without_why=${noWhy} chunks=${n} → ${out}`)
