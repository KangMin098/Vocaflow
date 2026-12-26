// scripts/lcp/sourcing/catalog/rights.mjs
//
// catalog rights — library_seed_catalog 행마다 권리 사전 판정 → curation_meta.rights (키 계약: catalog/contract.ts).
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs rights [--commit] [--source <s>] [--ids <source_id 배열 json>]
// 판정 로직(순수): apps/web/src/lib/library/catalog/rights-apply.ts
// 전제: 저자·번역자 사망연도는 드레인이 먼저 채운다 —
//   node scripts/lcp/death-year/export.mjs --table seed_catalog → resolve.mjs --table seed_catalog → import.mjs --table seed_catalog --commit
// 재실행 안전: decided_at 만 다르면 쓰지 않는다(옛 decided_at 유지) → 같은 입력이면 변경 0.
// 쓰기: 바뀐 행만, 200행 묶음마다 바로 앞에서 다시 읽어 rights 키 하나만 바꾼다(다른 키 보존). 초당 ≤20건.

import fs from 'node:fs'
import path from 'node:path'

import { SOURCE_ACCESS_HOLD, applyCatalogRights, computeCatalogRights } from '../../../../apps/web/src/lib/library/catalog/rights-apply.ts'

const COLS = 'id,source,source_id,title,author,author_death_year,published_year,source_url,curation_meta,language'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function run(argv, ctx) {
  const { client, commit, runsDir, now } = ctx
  const si = argv.indexOf('--source')
  const onlySource = si >= 0 ? argv[si + 1] : null
  // --ids <file.json>: source_id 배열 — 그 행만 판정·기록(책별 검증 직후 좁게 다시 판정할 때)
  const ii = argv.indexOf('--ids')
  const onlyIds = ii >= 0 ? new Set(JSON.parse(fs.readFileSync(argv[ii + 1], 'utf8'))) : null

  const rows = []
  for (let from = 0; ; from += 1000) {
    let q = client.from('library_seed_catalog').select(COLS).order('id').range(from, from + 999)
    if (onlySource) q = q.eq('source', onlySource)
    const { data, error } = await q
    if (error) throw new Error(error.message)
    rows.push(...(onlyIds ? data.filter((r) => onlyIds.has(r.source_id)) : data))
    if (data.length < 1000) break
  }

  const dist = {} // source → {pass,hold,reject}
  const reasons = {}
  // 키가 들어오면 Bloom 은 접근 보류에서 뺀다(StoryWeaver 는 공개 경로가 생길 때 코드에서 뺀다)
  const accessHold = { ...SOURCE_ACCESS_HOLD }
  if (process.env.BLOOM_API_KEY) delete accessHold.bloom
  const changed = []
  for (const r of rows) {
    const next = computeCatalogRights(r, now, accessHold)
    const d = (dist[r.source] ??= { pass: 0, hold: 0, reject: 0 })
    d[next.verdict]++
    if (next.verdict !== 'pass') {
      for (const why of next.reasons.length ? next.reasons : ['(사유 없음)']) {
        const k = `${next.verdict}: ${why.replace(/\(.*?\)|\d{3,4}/g, '…')}`
        reasons[k] = (reasons[k] ?? 0) + 1
      }
    }
    if (applyCatalogRights(r.curation_meta, next)) changed.push({ id: r.id, next })
  }

  let written = 0
  if (commit) {
    for (let i = 0; i < changed.length; i += 200) {
      const batch = changed.slice(i, i + 200)
      const { data: fresh, error } = await client.from('library_seed_catalog').select('id,curation_meta').in('id', batch.map((c) => c.id))
      if (error) throw new Error(error.message)
      const metaById = new Map(fresh.map((f) => [f.id, f.curation_meta]))
      for (const c of batch) {
        const meta = applyCatalogRights(metaById.get(c.id) ?? null, c.next)
        if (!meta) continue
        const { error: e } = await client.from('library_seed_catalog').update({ curation_meta: meta }).eq('id', c.id)
        if (e) throw new Error(`${c.id} ${e.message}`)
        written++
        await sleep(50)
      }
    }
  }

  const total = Object.values(dist).reduce((a, d) => ({ pass: a.pass + d.pass, hold: a.hold + d.hold, reject: a.reject + d.reject }), { pass: 0, hold: 0, reject: 0 })
  const summary = { at: now.toISOString(), commit, rows: rows.length, changed: changed.length, written, total, by_source: dist, reasons }
  console.log(`행 ${rows.length} · 변경 ${changed.length} · 씀 ${written}`)
  console.log('판정 합계', total)
  console.table(dist)
  console.log('보류·거부 사유(상위)', Object.entries(reasons).sort((a, b) => b[1] - a[1]).slice(0, 12))
  const out = path.join(runsDir, `${now.toISOString().slice(0, 10)}-rights${commit ? '' : '-dry'}.json`)
  fs.writeFileSync(out, `${JSON.stringify(summary, null, 2)}\n`)
  console.log(`기록 ${out}`)
}
