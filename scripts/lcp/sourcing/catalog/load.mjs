// scripts/lcp/sourcing/catalog/load.mjs
//
// catalog load — 소스별 수확기(scripts/lcp/sourcing/tools/harvest-*.mjs)가 만든 runs/catalog/<file>.jsonl 을
// library_seed_catalog 에 넣는다. 목록·메타데이터만(본문 없음).
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs load --file <name.jsonl>[,<name2.jsonl>] [--commit]
// 재실행 안전: (source, source_id) 기준. 기존 행은 비어 있던 열만 채우고, curation_meta 는 쓰기 직전에 다시 읽어
// jsonl 의 키를 더한다(rights·value·work 등 다른 단계 키 보존). 같은 입력이면 변경 0.
// 소스가 DB source CHECK 밖이면 그 파일은 건너뛰고 기록한다(마이그레이션이 먼저).

import fs from 'node:fs'
import path from 'node:path'

import { SEED_CATALOG_SOURCES } from '../../../../apps/web/src/lib/library/sourcing/committable.ts'
import { sameJson } from '../../../../apps/web/src/lib/library/catalog/contract.ts'

const COLUMNS = [
  'source', 'source_id', 'title', 'author', 'author_birth_year', 'author_death_year', 'language', 'genre', 'subjects',
  'popularity_rank', 'cover_url', 'source_url', 'published_year', 'word_count', 'description', 'est_v_level', 'curation_meta',
]
const BATCH = 200
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function arg(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

function toRow(raw) {
  const row = {}
  for (const c of COLUMNS) if (raw[c] !== undefined) row[c] = raw[c]
  const meta = { ...(raw.curation_meta ?? {}) }
  // 일부 수확기는 라이선스를 맨 위에 둔다 — 항목별 라이선스는 curation_meta.license 로
  if (meta.license == null && typeof raw.license === 'string' && raw.license.trim()) meta.license = raw.license
  row.curation_meta = meta
  row.source_id = String(row.source_id)
  return row
}

/** 기존 행과 합치기 — 비어 있던 열만 채우고, curation_meta 는 키 단위로 더한다(jsonl 쪽 수확 키가 우선) */
export function mergeRow(prev, next) {
  if (!prev) return { kind: 'insert', row: next }
  const out = { source: next.source, source_id: next.source_id }
  let changed = false
  for (const c of COLUMNS) {
    if (c === 'source' || c === 'source_id' || c === 'curation_meta') continue
    if ((prev[c] == null || (Array.isArray(prev[c]) && prev[c].length === 0)) && next[c] != null && !sameJson(prev[c], next[c])) {
      out[c] = next[c]
      changed = true
    }
  }
  const meta = { ...(prev.curation_meta ?? {}), ...next.curation_meta }
  if (!sameJson(meta, prev.curation_meta ?? {})) {
    out.curation_meta = meta
    changed = true
  }
  return changed ? { kind: 'update', row: out } : { kind: 'same', row: null }
}

export async function run(argv, ctx) {
  const files = (arg(argv, '--file') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!files.length) throw new Error('--file <name.jsonl> 필요')
  const allowed = new Set(SEED_CATALOG_SOURCES)
  const summary = []
  for (const f of files) {
    const file = path.isAbsolute(f) ? f : path.join(ctx.runsDir, f)
    const rows = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).map((l) => toRow(JSON.parse(l)))
    const stats = { file: f, rows: rows.length, inserted: 0, updated: 0, same: 0, skipped: {} }
    const ok = rows.filter((r) => {
      if (allowed.has(r.source) && r.title) return true
      const why = allowed.has(r.source) ? 'no_title' : `source_check:${r.source}`
      stats.skipped[why] = (stats.skipped[why] ?? 0) + 1
      return false
    })
    for (let i = 0; i < ok.length; i += BATCH) {
      const chunk = ok.slice(i, i + BATCH)
      const bySource = new Map()
      for (const r of chunk) bySource.set(r.source, [...(bySource.get(r.source) ?? []), r.source_id])
      const existing = new Map()
      for (const [source, ids] of bySource) {
        // id 가 URL 형식이면 200개 in() 목록이 요청 URL 길이를 넘어 fetch 가 실패한다 — 50개씩 나눠 묻는다(⑫)
        for (let j = 0; j < ids.length; j += 50) {
          const { data, error } = await ctx.client.from('library_seed_catalog').select(COLUMNS.join(',')).eq('source', source).in('source_id', ids.slice(j, j + 50))
          if (error) throw new Error(error.message)
          for (const e of data) existing.set(`${e.source}\u0000${e.source_id}`, e)
        }
      }
      const inserts = []
      const updates = []
      for (const r of chunk) {
        const m = mergeRow(existing.get(`${r.source}\u0000${r.source_id}`) ?? null, r)
        stats[m.kind === 'insert' ? 'inserted' : m.kind === 'update' ? 'updated' : 'same']++
        if (m.kind === 'insert') inserts.push(m.row)
        if (m.kind === 'update') updates.push(m.row)
      }
      if (ctx.commit) {
        if (inserts.length) {
          const { error } = await ctx.client.from('library_seed_catalog').insert(inserts)
          if (error) throw new Error(`${f} insert 실패: ${error.message}`)
        }
        for (const u of updates) {
          const { source, source_id, ...patch } = u
          const { error } = await ctx.client.from('library_seed_catalog').update(patch).eq('source', source).eq('source_id', source_id)
          if (error) throw new Error(`${f} update 실패(${source_id}): ${error.message}`)
          await sleep(50)
        }
        await sleep(300)
      }
    }
    summary.push(stats)
    console.log(`  ${f}: 행 ${stats.rows} · 신규 ${stats.inserted} · 갱신 ${stats.updated} · 같음 ${stats.same}${Object.keys(stats.skipped).length ? ` · 건너뜀 ${JSON.stringify(stats.skipped)}` : ''}`)
  }
  const stamp = ctx.now.toISOString().slice(0, 10).replace(/-/g, '')
  const log = path.join(ctx.runsDir, `${stamp}-load${ctx.commit ? '' : '-dry'}.json`)
  fs.writeFileSync(log, JSON.stringify({ at: ctx.now.toISOString(), commit: ctx.commit, summary }, null, 2))
  console.log(`기록: ${path.relative(process.cwd(), log)}`)
}
