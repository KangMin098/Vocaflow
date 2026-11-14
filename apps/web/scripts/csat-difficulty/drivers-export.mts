// apps/web/scripts/csat-difficulty/drivers-export.mts
//
// **난도 요인(difficulty.drivers) 표준 범주 드레인 — 1단계(export).** 읽기 전용(DB 에 쓰지 않는다).
// 문항마다 최신 발행 판본의 drivers 문장을 청크로 뽑는다. 범주 정의 · 판정 규칙은 공유 폴더의
// `_s/difficulty-index.md` §4 가 정본이다(여기에 다시 쓰지 않는다).
//
//   npx tsx scripts/csat-difficulty/drivers-export.mts --out <폴더> [--size 1400]
//
// 출력: <폴더>/chunk-NN.json = [{ key: "<item_id>|<version>|<index>", text }]
// 재실행 안전: 이미 chunk-NN.out.json 이 있는 청크도 다시 쓰지만 out 파일은 건드리지 않는다
// (같은 입력이면 같은 키 · 같은 순서 — item_id · version · index 정렬).
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'

const out = path.resolve(arg('out') ?? '../../scripts/csat/difficulty-drain')
const size = Number(arg('size', '1400'))

const db = await serviceDb()
type Row = { item_id: string; version: number; difficulty: { drivers?: unknown } | null }
const rows: Row[] = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db
    .from('csat_item_analyses')
    .select('item_id, version, difficulty')
    .eq('status', 'published')
    .order('item_id')
    .order('version', { ascending: false })
    .range(from, from + 999)
  if (error) throw new Error(error.message)
  rows.push(...((data ?? []) as Row[]))
  if (!data || data.length < 1000) break
}
// 문항마다 최신 발행 판본 하나
const latest = new Map<string, Row>()
for (const r of rows) if (!latest.has(r.item_id)) latest.set(r.item_id, r)

const recs: { key: string; text: string }[] = []
let skipped = 0
for (const r of [...latest.values()].sort((a, b) => a.item_id.localeCompare(b.item_id))) {
  const drivers = Array.isArray(r.difficulty?.drivers) ? r.difficulty!.drivers : []
  drivers.forEach((t, i) => {
    if (typeof t === 'string' && t.trim()) recs.push({ key: `${r.item_id}|${r.version}|${i}`, text: t.trim() })
    else skipped += 1
  })
}
fs.mkdirSync(out, { recursive: true })
let n = 0
for (let i = 0; i < recs.length; i += size) {
  n += 1
  writeJson(path.join(out, `chunk-${String(n).padStart(2, '0')}.json`), recs.slice(i, i + size))
}
console.log(`items=${latest.size} drivers=${recs.length} skipped_empty=${skipped} chunks=${n} → ${out}`)
