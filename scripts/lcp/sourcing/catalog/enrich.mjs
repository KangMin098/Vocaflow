// scripts/lcp/sourcing/catalog/enrich.mjs
//
// catalog enrich — curation_meta.value 를 채운다(키 계약 apps/web/src/lib/library/catalog/contract.ts).
//   enrich popularity [--commit]  소스 안 백분위(스크립트). harvest.signals 우선, 없으면 popularity_rank(순위형).
//   enrich export                 appeal·audience_fit·cautions 가 빈 행 → runs/catalog/enrich/chunk-NN.json (60행)
//   enrich import [--commit]      chunk-NN.out.json 검증 → value 키만 read-modify-write
// 모두 재실행 안전: 이미 채운 행은 export 하지 않고, 같은 값이면 쓰지 않는다(sameJson).
// 드레인 채움 지시: .claude/agents/catalog-appeal-filler.md

import fs from 'node:fs'
import path from 'node:path'
import {
  computePopularity,
  mergeDrain,
  mergePopularity,
  needsDrain,
  validateDrain,
} from '../../../../apps/web/src/lib/library/catalog/enrich.ts'

const CHUNK = 60
const PAGE = 1000

async function loadAll(client, cols) {
  const rows = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from('library_seed_catalog')
      .select(cols)
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return rows
}

async function writeBatch(client, updates) {
  let ok = 0
  for (let i = 0; i < updates.length; i += 50) {
    const part = updates.slice(i, i + 50)
    const res = await Promise.all(
      part.map((u) => client.from('library_seed_catalog').update({ curation_meta: u.meta }).eq('id', u.id)),
    )
    for (const r of res) {
      if (r.error) throw new Error(r.error.message)
      ok++
    }
  }
  return ok
}

async function popularity(argv, ctx) {
  const rows = await loadAll(ctx.client, 'id, source, popularity_rank, curation_meta')
  const asOf = ctx.now.toISOString().slice(0, 10)
  const pops = computePopularity(rows, asOf)
  const stats = {}
  const updates = []
  for (const r of rows) {
    const s = (stats[r.source] ??= { rows: 0, with_signal: 0, changed: 0, signals: {} })
    s.rows++
    const p = pops.get(r.id)
    if (!p) continue
    s.with_signal++
    s.signals[p.signal] = (s.signals[p.signal] ?? 0) + 1
    const next = mergePopularity(r.curation_meta, p)
    if (next) {
      s.changed++
      updates.push({ id: r.id, meta: next })
    }
  }
  console.table(Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, { ...v, signals: JSON.stringify(v.signals) }])))
  console.log(`변경 ${updates.length}행`)
  if (ctx.commit && updates.length) console.log(`썼음 ${await writeBatch(ctx.client, updates)}행`)
}

function enrichDir(ctx) {
  const dir = path.join(ctx.runsDir, 'enrich')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

async function exportChunks(argv, ctx) {
  const rows = await loadAll(ctx.client, 'id, source, title, author, published_year, genre, subjects, description, curation_meta')
  const dir = enrichDir(ctx)
  // 이미 export 된 청크(아직 import 전)에 든 id 는 다시 넣지 않는다
  const existing = fs.readdirSync(dir).filter((f) => /^chunk-\d+\.json$/.test(f)).sort()
  const pending = new Set()
  for (const f of existing) for (const it of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).items) pending.add(it.id)
  const todo = rows.filter((r) => needsDrain(r.curation_meta) && !pending.has(r.id))
  let n = existing.length ? Math.max(...existing.map((f) => Number(f.match(/\d+/)[0]))) + 1 : 1
  let written = 0
  for (let i = 0; i < todo.length; i += CHUNK) {
    const items = todo.slice(i, i + CHUNK).map((r) => {
      const m = r.curation_meta ?? {}
      return {
        id: r.id,
        source: r.source,
        title: r.title,
        author: r.author,
        year: r.published_year,
        genre: r.genre,
        subjects: (r.subjects ?? []).slice(0, 8),
        description: r.description ? String(r.description).slice(0, 400) : null,
        synopsis_ko: m.synopsis_ko ?? null,
        themes: m.themes ?? null,
        age_band: m.age_band ?? null,
        genre_norm: m.genre_norm ?? null,
        est_cefr: m.est_cefr ?? null,
      }
    })
    const file = path.join(dir, `chunk-${String(n).padStart(2, '0')}.json`)
    fs.writeFileSync(file, JSON.stringify({ chunk: n, count: items.length, items }, null, 1))
    n++
    written++
  }
  console.log(`대상 ${todo.length}행(채움 필요 ${rows.filter((r) => needsDrain(r.curation_meta)).length} · 기존 청크 대기 ${pending.size}) → 새 청크 ${written}개 @ ${dir}`)
}

async function importChunks(argv, ctx) {
  const dir = enrichDir(ctx)
  const outs = fs.readdirSync(dir).filter((f) => /^chunk-\d+\.out\.json$/.test(f)).sort()
  const items = []
  for (const f of outs) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    items.push(...(Array.isArray(j) ? j : j.items ?? []))
  }
  const skips = {}
  const valid = new Map()
  let knownDropped = 0
  for (const o of items) {
    const v = validateDrain(o)
    if (!v.ok) {
      skips[v.reason] = (skips[v.reason] ?? 0) + 1
      continue
    }
    knownDropped += v.value.known_for_dropped
    valid.set(o.id, v.value)
  }
  const ids = [...valid.keys()]
  const metas = new Map()
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await ctx.client.from('library_seed_catalog').select('id, curation_meta').in('id', ids.slice(i, i + 200))
    if (error) throw new Error(error.message)
    for (const r of data) metas.set(r.id, r.curation_meta)
  }
  const at = ctx.now.toISOString()
  const updates = []
  let unchanged = 0
  for (const [id, v] of valid) {
    if (!metas.has(id)) {
      skips.unknown_id = (skips.unknown_id ?? 0) + 1
      continue
    }
    const next = mergeDrain(metas.get(id), v, at)
    if (next) updates.push({ id, meta: next })
    else unchanged++
  }
  console.log(`파일 ${outs.length} · 항목 ${items.length} · 유효 ${valid.size} · 변경 ${updates.length} · 동일 ${unchanged} · known_for 버림 ${knownDropped}`)
  console.log(`건너뜀 ${JSON.stringify(skips)}`)
  if (ctx.commit && updates.length) console.log(`썼음 ${await writeBatch(ctx.client, updates)}행`)
}

export async function run(argv, ctx) {
  const sub = argv.find((a) => !a.startsWith('--')) ?? 'popularity'
  if (sub === 'popularity') return popularity(argv, ctx)
  if (sub === 'export') return exportChunks(argv, ctx)
  if (sub === 'import') return importChunks(argv, ctx)
  throw new Error(`enrich popularity|export|import — 알 수 없음: ${sub}`)
}
