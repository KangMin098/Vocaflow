// scripts/lcp/sourcing/catalog/enrich.mjs
//
// catalog enrich — curation_meta.value 를 채운다(키 계약 apps/web/src/lib/library/catalog/contract.ts).
//   enrich popularity [--commit]  소스 안 백분위(스크립트). harvest.signals 우선, 없으면 popularity_rank(순위형).
//   enrich export                 appeal·audience_fit·cautions 가 빈 행 → runs/catalog/enrich/chunk-NN.json (60행)
//   enrich import [--commit]      chunk-NN.out.json 검증 → value 키만 read-modify-write
//   enrich openlibrary [--commit] [--limit N]  인기 신호가 없는 글 도서 → Open Library search.json(메타데이터만)
//                                 ratings_count·want_to_read_count → curation_meta.openlibrary. 응답 캐시(death-year/work/cache)로
//                                 재실행은 네트워크 0 · 못 찾은 행도 work:null 로 기록(다시 묻지 않음). 1 req/s.
// 모두 재실행 안전: 이미 채운 행은 export 하지 않고, 같은 값이면 쓰지 않는다(sameJson).
// 드레인 채움 지시: .claude/agents/catalog-appeal-filler.md

import fs from 'node:fs'
import path from 'node:path'
import {
  computePopularity,
  mergeOpenLibrary,
  pickOlDoc,
  pickSignal,
  mergeDrain,
  mergePopularity,
  needsDrain,
  validateDrain,
  notAWorkReason,
  mergeNotAWork,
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

export async function writeBatch(client, updates, key = 'value') {
  let ok = 0
  for (let i = 0; i < updates.length; i += 100) {
    const part = updates.slice(i, i + 100)
    const byId = new Map(part.map((u) => [u.id, u.meta[key]]))
    // 필수 열을 포함한 최신 행을 읽어 해당 키만 교체한다. 형제 키·나머지 열 보존.
    const { data, error } = await client.from('library_seed_catalog').select('*').in('id', part.map((u) => u.id))
    if (error) throw new Error(error.message)
    if (data.length !== part.length) throw new Error('enrich 쓰기 직전 행 수 불일치')
    const rows = data.map((r) => {
      // dedup_key는 DB generated column이므로 INSERT/UPSERT 값으로 넘기지 않는다.
      const { dedup_key: _generated, ...writable } = r
      return { ...writable, curation_meta: { ...r.curation_meta, [key]: byId.get(r.id) } }
    })
    const result = await client.from('library_seed_catalog').upsert(rows, { onConflict: 'id' })
    if (result.error) throw new Error(result.error.message)
    ok += rows.length
  }
  return ok
}

async function popularity(argv, ctx) {
  const rows = await loadAll(ctx.client, 'id, source, source_id, popularity_rank, curation_meta')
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

/** 출력에서 판단 보류/검증 실패로 빠진 행은 다음 export 대상이 된다. */
export function pendingDrainIds(inputItems, outputItems) {
  if (outputItems === null) return inputItems.map((it) => it.id)
  const ready = new Set(outputItems.filter((it) => notAWorkReason(it) || validateDrain(it).ok).map((it) => it.id))
  return inputItems.filter((it) => ready.has(it.id)).map((it) => it.id)
}

async function exportChunks(argv, ctx) {
  const rows = await loadAll(ctx.client, 'id, source, title, author, published_year, genre, subjects, description, curation_meta')
  const dir = enrichDir(ctx)
  // 이미 export 된 청크(아직 import 전)에 든 id 는 다시 넣지 않는다
  const existing = fs.readdirSync(dir).filter((f) => /^chunk-\d+\.json$/.test(f)).sort()
  const pending = new Set()
  for (const f of existing) {
    const input = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).items
    const outputFile = path.join(dir, f.replace(/\.json$/, '.out.json'))
    const output = fs.existsSync(outputFile) ? JSON.parse(fs.readFileSync(outputFile, 'utf8')) : null
    for (const id of pendingDrainIds(input, output === null ? null : Array.isArray(output) ? output : output.items ?? [])) pending.add(id)
  }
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
  const notWork = new Map()
  for (const o of items) {
    const nw = notAWorkReason(o)
    if (nw) {
      notWork.set(o.id, nw)
      continue
    }
    const v = validateDrain(o)
    if (!v.ok) {
      skips[v.reason] = (skips[v.reason] ?? 0) + 1
      continue
    }
    knownDropped += v.value.known_for_dropped
    valid.set(o.id, v.value)
  }
  const ids = [...valid.keys(), ...notWork.keys()]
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
  for (const [id, why] of notWork) {
    if (!metas.has(id)) continue
    const next = mergeNotAWork(metas.get(id), why, at)
    if (next) updates.push({ id, meta: next })
  }
  console.log(`작품 아님 표시 ${notWork.size}`)
  console.log(`파일 ${outs.length} · 항목 ${items.length} · 유효 ${valid.size} · 변경 ${updates.length} · 동일 ${unchanged} · known_for 버림 ${knownDropped}`)
  console.log(`건너뜀 ${JSON.stringify(skips)}`)
  if (ctx.commit && updates.length) console.log(`썼음 ${await writeBatch(ctx.client, updates)}행`)
}

const PICTURE_SOURCES = new Set(['gdl', 'book_dash', 'storyweaver', 'bloom'])

async function openLibrary(argv, ctx) {
  const { cachedJson } = await import('../../death-year/common.mjs')
  const li = argv.indexOf('--limit')
  const limit = li >= 0 ? Number(argv[li + 1]) : Infinity
  const rows = await loadAll(ctx.client, 'id, source, source_id, title, author, popularity_rank, curation_meta')
  const asOf = ctx.now.toISOString().slice(0, 10)
  const targets = rows.filter(
    (r) => !PICTURE_SOURCES.has(r.source) && r.author && r.curation_meta?.work?.primary !== false && !r.curation_meta?.openlibrary && !pickSignal(r),
  )
  console.log(`대상 ${targets.length}행(인기 신호 없음 · 그림책 소스 제외 · 미조회)${Number.isFinite(limit) ? ` — 이번 ${limit}` : ''}`)
  const updates = []
  const stats = { matched: 0, not_found: 0, error: 0 }
  for (const r of targets.slice(0, limit)) {
    const surname = String(r.author).split(/[,(]/)[0].trim().split(/\s+/).pop()
    const url = `https://openlibrary.org/search.json?title=${encodeURIComponent(r.title)}&author=${encodeURIComponent(surname)}&fields=key,title,author_name,ratings_count,want_to_read_count&limit=5`
    let body
    try {
      body = await cachedJson(url, { minGapMs: 1000 })
    } catch (e) {
      stats.error++
      continue
    }
    const d = pickOlDoc(body?.docs ?? [], r.title, r.author)
    if (d) stats.matched++
    else stats.not_found++
    const next = mergeOpenLibrary(r.curation_meta, {
      work: d?.key ?? null,
      ratings_count: d?.ratings_count ?? null,
      want_to_read: d?.want_to_read_count ?? null,
      as_of: asOf,
    })
    if (next) updates.push({ id: r.id, meta: next })
  }
  console.log(`매칭 ${stats.matched} · 못 찾음 ${stats.not_found} · 오류 ${stats.error} · 변경 ${updates.length}행`)
  if (ctx.commit && updates.length) console.log(`썼음 ${await writeBatch(ctx.client, updates, 'openlibrary')}행 — 이어서 enrich popularity --commit`)
}

export async function run(argv, ctx) {
  const sub = argv.find((a) => !a.startsWith('--')) ?? 'popularity'
  if (sub === 'popularity') return popularity(argv, ctx)
  if (sub === 'export') return exportChunks(argv, ctx)
  if (sub === 'import') return importChunks(argv, ctx)
  if (sub === 'openlibrary') return openLibrary(argv, ctx)
  throw new Error(`enrich popularity|export|import|openlibrary — 알 수 없음: ${sub}`)
}
