// apps/web/scripts/csat-virtual/chart-load.mts
//
// **도표 문항의 도표 수치 적재** — 공유 폴더 `_v/charts/<exam_id>.json`(저장소 밖)을 개발 DB 새 표 `csat_item_chart_data` 에 넣는다
// (마이그레이션 20261115090000). 내부 분석 · 검증용 · 서버 전용. 기존 표는 쓰지 않는다.
//
//   npx tsx scripts/csat-virtual/chart-load.mts --dir <_v/charts 폴더>            (검사만)
//   npx tsx scripts/csat-virtual/chart-load.mts --dir <_v/charts 폴더> --commit   (upsert)
//
// 재실행 안전: item_id 기준 upsert. 검증에 통과하지 못했거나(verified=false) 표 글이 빈 문항은 넣지 않고 수를 출력한다.
// 복구: 표 롤백(`drop table public.csat_item_chart_data`).
import fs from 'node:fs'
import path from 'node:path'
import { arg, flag, serviceDb } from '../csat-lecture/env.mts'

interface Src {
  item_id: string; chart_title?: string | null; unit?: string | null; chart_type?: string | null; categories?: unknown; series?: unknown
  notes?: string | null; embed: string; method: string; verified: boolean; partial?: boolean; check?: unknown; chart_text?: string | null
}
if (!arg('dir')) throw new Error('--dir 이 필요하다')
const dir = path.resolve(arg('dir')!)
const rows: Record<string, unknown>[] = []
const skipped: Record<string, number> = {}
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Src | Src[]
  for (const it of Array.isArray(raw) ? raw : [raw]) {
    const why = !it.verified ? '검증 실패' : !it.chart_text?.trim() ? '표 글 없음' : !['vector', 'raster'].includes(it.embed) || !['vector-text', 'image-read'].includes(it.method) ? '형식' : null
    if (why) { skipped[why] = (skipped[why] ?? 0) + 1; continue }
    rows.push({ item_id: it.item_id, chart_type: it.chart_type ?? null, chart_title: it.chart_title ?? null, unit: it.unit ?? null, chart_text: it.chart_text!.trim(), data: { categories: it.categories ?? null, series: it.series ?? null, check: it.check ?? null }, embed: it.embed, method: it.method, verified: true, partial: Boolean(it.partial), notes: it.notes ?? null, source: 'kice-board' })
  }
}
console.log(JSON.stringify({ rows: rows.length, skipped }))
if (flag('commit')) {
  const db = await serviceDb()
  const { error } = await db.from('csat_item_chart_data').upsert(rows, { onConflict: 'item_id' })
  if (error) throw new Error(error.message)
  const { count, error: e2 } = await db.from('csat_item_chart_data').select('item_id', { count: 'exact', head: true })
  if (e2) throw new Error(e2.message)
  if (count == null) throw new Error('행 수를 읽지 못했다')
  console.log(JSON.stringify({ committed: rows.length, table_rows: count }))
}
