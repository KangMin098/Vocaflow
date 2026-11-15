// apps/web/scripts/csat-hakpyeong/map-readiness.mts
//
// **판단 단계의 문장 목록(지도)이 서지 않는 문항 세기 — 읽기 전용(S15 §1-3).**
// 지도는 구워 둔 골격에서만 온다(`lib/csat/skeleton.ts`): 평가원 = `src/lib/csat/skeleton-data/<회차>.json` · 학평 = DB `csat_item_skeletons`.
// 서는 조건(`judgment-reveal.ts` mapReady): 골격이 있고, 정답 · 오답 앵커 가운데 하나라도 문장 자리를 찾았다.
// 대상: 분석이 발행된 독해 문항. 원인 갈래: 골격 없음(굽지 않음) / 골격은 있는데 자리를 찾은 앵커 0.
//
//   npx tsx scripts/csat-hakpyeong/map-readiness.mts --out <보고 JSON>
import fs from 'node:fs'
import path from 'node:path'

import { arg, serviceDb } from '../csat-lecture/env.mts'
import { byIdChunks, keysetAll } from '../csat-lecture/keyset.mts'

type Skel = { id: string; sentences?: unknown[]; anchors?: { id: string; sentences?: number[] }[] }
if (!arg('out')) throw new Error('--out 이 필요하다')
const db = await serviceDb()
const exams = new Map((await keysetAll<{ id: string; kind: string }>(db, 'csat_exams', 'id,kind', 'id')).map((e) => [e.id, e.kind]))
const items = await keysetAll<{ id: string; exam_id: string; no: number; type_id: string | null; body_ok: boolean | null }>(db, 'csat_items', 'id,exam_id,no,type_id,body_ok', 'id')
const ana = await byIdChunks<{ item_id: string; version: number; updated_at: string }>(db, 'csat_item_analyses', 'item_id,version,updated_at', 'item_id', items.map((i) => i.id), (q) => q.eq('status', 'published'))
const published = new Map<string, string>()
for (const a of ana) if (!published.has(a.item_id) || a.updated_at > published.get(a.item_id)!) published.set(a.item_id, a.updated_at)

// 골격 — 평가원은 파일, 학평은 DB
const skel = new Map<string, Skel>()
const dir = path.resolve('src/lib/csat/skeleton-data')
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json') && x !== 'index.json')) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { items?: Skel[] }
  for (const it of j.items ?? []) skel.set(it.id, it)
}
const hakRows = await keysetAll<{ item_id: string; data: Skel; built_at: string }>(db, 'csat_item_skeletons', 'item_id,data,built_at', 'item_id')
let lastBuilt = ''
for (const r of hakRows) { skel.set(r.item_id, { ...r.data, id: r.item_id }); if (r.built_at > lastBuilt) lastBuilt = r.built_at }

type Row = { id: string; group: 'kice' | 'hakpyeong'; type: string; cause: 'ok' | 'no_skeleton' | 'no_anchor_placed'; after_build: boolean; body_ok: boolean }
const rows: Row[] = []
for (const it of items) {
  if (!published.has(it.id)) continue
  const kind = exams.get(it.exam_id)
  const group = kind === 'hakpyeong' ? 'hakpyeong' : 'kice'
  const s = skel.get(it.id)
  const placed = (s?.anchors ?? []).filter((a) => (a.sentences ?? []).length > 0).length
  rows.push({ id: it.id, group, type: it.type_id ?? '(없음)', cause: !s ? 'no_skeleton' : placed === 0 ? 'no_anchor_placed' : 'ok', after_build: group === 'hakpyeong' && published.get(it.id)! > lastBuilt, body_ok: it.body_ok === true })
}
const tally = (list: Row[], key: (r: Row) => string) => list.reduce<Record<string, number>>((m, r) => { const k = key(r); m[k] = (m[k] ?? 0) + 1; return m }, {})
const summary = Object.fromEntries((['kice', 'hakpyeong'] as const).map((g) => {
  const all = rows.filter((r) => r.group === g)
  const bad = all.filter((r) => r.cause !== 'ok')
  const byType = Object.fromEntries(Object.entries(tally(all, (r) => r.type)).map(([t, n]) => [t, `${bad.filter((r) => r.type === t).length}/${n}`]).filter(([, v]) => !String(v).startsWith('0/')))
  return [g, {
    published: all.length, not_ready: bad.length, by_cause: tally(bad, (r) => r.cause), by_type: byType,
    // 학평의 「골격 없음」 갈래: 굽고 난 뒤 분석이 (다시) 발행됨 / 원문 확인 전(body_ok 아님) / 그 밖
    no_skeleton_branch: g === 'hakpyeong' ? tally(bad.filter((r) => r.cause === 'no_skeleton'), (r) => (r.after_build ? '굽고 난 뒤 발행 · 갱신' : !r.body_ok ? '원문 확인 전(body_ok 아님)' : '그 밖')) : undefined,
    sample: bad.sort((a, b) => b.id.localeCompare(a.id)).slice(0, 12).map((r) => `${r.id}(${r.type} · ${r.cause})`),
  }]
}))
fs.writeFileSync(path.resolve(arg('out')!), JSON.stringify({ last_hakpyeong_build: lastBuilt, summary, not_ready: rows.filter((r) => r.cause !== 'ok') }, null, 1))
console.log(JSON.stringify({ last_hakpyeong_build: lastBuilt, summary }))
