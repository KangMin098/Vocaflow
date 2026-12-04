// scripts/lcp/sourcing/catalog/harvest.mjs
//
// catalog harvest — 소스 목록(+가치 신호)만 library_seed_catalog 에 쌓는다. 본문·EPUB 은 받지 않는다.
//   --source <s|all> [--scope a,b] [--limit N] [--commit]
// 소스별 기본 범위:
//   gutenberg        인기순 · 장르 서가(topic) 12개 · 합계 상한 --limit(기본 2000)
//                    --from-csv <pg_catalog.csv> : Gutendex 가 죽었을 때 PG 공식 주간 목록 파일로(다운로드 수 없음 → 인기 비움)
//   standard_ebooks  scope all(전량, 인기순 순위) + subjects(주제별 인기 순위) — 기본 둘 다
//   storyweaver      레벨 1–4 · 기본 정렬(reads/likes 신호) · 레벨당 --limit(기본 250)
//   librivox         영어 전체 · 상한 --limit(기본 1000)
//   lit2go           전체 목록
//   gdl·book_dash·bloom  DB source CHECK 밖 → runs/catalog/<source>.jsonl 만(dry-run 파일)
// 재실행 안전: 기존 행은 바뀐 열·harvest 신호만 갱신(같은 수확이면 변경 0). 소스가 죽으면 기록하고 건너뛴다.
// curation_meta 는 harvest 키만 쓴다 — 쓰기 직전에 다시 읽어 병합(다른 단계 키 보존).

import fs from 'node:fs'
import path from 'node:path'

const W = '../../../../apps/web/src/lib/library'
const { FETCHERS, PLAN_ONLY_FETCHERS } = await import(`${W}/seed-fetchers/index.ts`)
const { listStandardEbooksSubjects } = await import(`${W}/seed-fetchers/standard-ebooks.ts`)
const { harvestFilter, combineHarvested, planMerge, HARVEST_COLUMNS } = await import(`${W}/catalog/harvest-filter.ts`)
const { committableSources } = await import(`${W}/sourcing/committable.ts`)

const PG_TOPICS = ['fantasy', 'adventure', 'mystery', 'detective', 'science fiction', 'children', 'fairy tales', 'short stories', 'humor', 'horror', 'animals', 'fiction']
const ALL_SOURCES = ['standard_ebooks', 'gutenberg', 'storyweaver', 'librivox', 'lit2go', 'gdl', 'book_dash', 'bloom']
const WRITE_BATCH = 200
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function arg(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

/** fetcher 로 offset 을 넘기며 끝까지/상한까지 — 일시 오류는 2회 재시도 */
async function pageThrough(fetcher, params, { cap = Infinity, pause = 600, onRows }) {
  let offset = 0
  let taken = 0
  for (;;) {
    let res
    for (let attempt = 0; ; attempt++) {
      try {
        res = await fetcher.fetchBatch({ ...params, offset })
        break
      } catch (e) {
        if (attempt >= 2) throw e
        await sleep(2000 * (attempt + 1))
      }
    }
    taken += onRows(res.fetched, offset)
    if (res.next_offset == null || res.fetched.length === 0 || taken >= cap) return
    offset = res.next_offset
    await sleep(pause)
  }
}

function makeCollector(stats) {
  const rows = new Map()
  return {
    rows,
    add(row, scope, signals) {
      stats.fetched++
      const v = harvestFilter(row)
      if (!v.ok) {
        stats.filtered[v.reason] = (stats.filtered[v.reason] ?? 0) + 1
        if (v.reason === 'non_book' && stats.nonBookSamples.length < 40 && !stats.nonBookSamples.includes(row.title)) stats.nonBookSamples.push(row.title)
        return false
      }
      const h = { row, signals: { ...(row.signals ?? {}), ...signals }, scopes: [scope] }
      const prev = rows.get(row.source_id)
      rows.set(row.source_id, prev ? combineHarvested(prev, h) : h)
      return !prev
    },
  }
}

async function harvestSource(source, argv, stats) {
  const scopeArg = arg(argv, '--scope')
  const limitArg = arg(argv, '--limit')
  const scopes = scopeArg ? scopeArg.split(',').map((s) => s.trim()).filter(Boolean) : null
  const c = makeCollector(stats)
  const scopeErr = (scope, e) => stats.errors.push(`${scope}: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300))

  if (source === 'gutenberg' && arg(argv, '--from-csv')) {
    // Gutendex·gutenberg.org 검색이 죽었을 때 — PG 공식 주간 목록 파일(pg_catalog.csv, 본문 아님)
    const { parseCsv, pickPgCatalogRows } = await import('../../../../apps/web/src/lib/library/catalog/pg-catalog-csv.ts')
    const text = fs.readFileSync(arg(argv, '--from-csv'), 'utf8')
    const picks = pickPgCatalogRows(parseCsv(text), scopes ?? PG_TOPICS, Number(limitArg ?? 2000))
    for (const p of picks) for (const s of p.scopes) c.add(p.row, s, {})
    stats.scopes['pg_catalog.csv'] = picks.length
    stats.notes = [...(stats.notes ?? []), 'pg_catalog.csv — 다운로드 수 없음: 인기 신호 비움(Open Library 로 보강)']
  } else if (source === 'gutenberg') {
    const topics = scopes ?? PG_TOPICS
    const total = Number(limitArg ?? 2000)
    const perTopic = Math.ceil(total / topics.length)
    for (const t of topics) {
      if (c.rows.size >= total) break
      let fresh = 0
      try {
        await pageThrough(FETCHERS.gutenberg, { sort: 'popular', genre: t, limit: 32, timeoutMs: 60_000 }, {
          cap: perTopic,
          onRows: (rows) => {
            let n = 0
            for (const r of rows) if (c.add(r, `gutenberg:${t}`, {})) n++
            fresh += n
            return n
          },
        })
      } catch (e) {
        scopeErr(`gutenberg:${t}`, e)
      }
      stats.scopes[t] = fresh
    }
  } else if (source === 'standard_ebooks') {
    const want = scopes ?? ['all', 'subjects']
    if (want.includes('all')) {
      try {
        await pageThrough(FETCHERS.standard_ebooks, { sort: 'popularity' }, {
          onRows: (rows) => {
            for (const r of rows) c.add(r, 'standard_ebooks:all', r.popularity_rank != null ? { se_rank: r.popularity_rank } : {})
            return rows.length
          },
        })
      } catch (e) {
        scopeErr('standard_ebooks:all', e)
      }
      stats.scopes.all = c.rows.size
    }
    const subjects = want.includes('subjects') ? await listStandardEbooksSubjects() : want.filter((s) => s !== 'all')
    for (const slug of subjects) {
      let n = 0
      try {
        await pageThrough(FETCHERS.standard_ebooks, { sort: 'popularity', subjectSlug: slug }, {
          onRows: (rows) => {
            for (const r of rows) {
              const rank = r.popularity_rank
              // 주제 순위는 신호로만 — popularity_rank 열은 전체 순위(scope all)를 쓴다
              c.add({ ...r, popularity_rank: null, genre: null }, `standard_ebooks:${slug}`, rank != null ? { [`se_subject_rank_${slug}`]: rank } : {})
            }
            n += rows.length
            return rows.length
          },
        })
      } catch (e) {
        scopeErr(`standard_ebooks:${slug}`, e)
      }
      stats.scopes[slug] = n
    }
  } else if (source === 'storyweaver') {
    const levels = scopes ?? ['1', '2', '3', '4']
    const perLevel = Number(limitArg ?? 250)
    for (const lv of levels) {
      let n = 0
      try {
        // 「Most Read」 정렬은 레벨 필터를 무시한다(2026-12-04 실측) — 레벨별 기본 정렬로 받고, 인기는 행마다 오는 reads/likes 로 본다
        await pageThrough(FETCHERS.storyweaver, { genre: lv, limit: 48 }, {
          cap: perLevel,
          onRows: (rows) => {
            // 목록 순서(offset 순위)는 실행마다 흔들려 재실행 변경 0 을 깨므로 쓰지 않는다 — reads/likes 원값만
            for (const r of rows) c.add({ ...r, popularity_rank: null }, `storyweaver:level-${lv}`, {})
            n += rows.length
            return rows.length
          },
        })
      } catch (e) {
        scopeErr(`storyweaver:level-${lv}`, e)
      }
      stats.scopes[`level-${lv}`] = n
    }
  } else {
    const fetcher = FETCHERS[source] ?? PLAN_ONLY_FETCHERS[source]
    if (!fetcher) throw new Error(`알 수 없는 소스: ${source}`)
    const cap = Number(limitArg ?? (source === 'librivox' ? 1000 : 5000))
    const max = fetcher.getOptions().maxBatch
    const genres = scopes ?? ['']
    for (const g of genres) {
      const scope = `${source}:${g || 'all'}`
      try {
        await pageThrough(fetcher, { genre: g || null, limit: max }, {
          cap,
          onRows: (rows) => {
            for (const r of rows) c.add(r, scope, {})
            return rows.length
          },
        })
      } catch (e) {
        scopeErr(scope, e)
      }
    }
  }
  return [...c.rows.values()]
}

const SELECT_COLS = ['source', 'source_id', ...HARVEST_COLUMNS, 'curation_meta'].join(', ')

async function readExisting(client, source, ids) {
  const out = new Map()
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await client.from('library_seed_catalog').select(SELECT_COLS).eq('source', source).in('source_id', ids.slice(i, i + 200))
    if (error) throw new Error(`library_seed_catalog 조회 실패: ${error.message}`)
    for (const r of data) out.set(r.source_id, r)
  }
  return out
}

export async function run(argv, ctx) {
  const src = arg(argv, '--source')
  if (!src) throw new Error('--source <s|all> 필요')
  const sources = src === 'all' ? ALL_SOURCES : src.split(',')
  const today = ctx.now.toISOString().slice(0, 10)
  const stamp = today.replace(/-/g, '')
  const committable = new Set(committableSources(sources).ok)
  const summary = []

  for (const source of sources) {
    const stats = { source, fetched: 0, kept: 0, filtered: {}, nonBookSamples: [], scopes: {}, errors: [], inserted: 0, updated: 0, same: 0, changedCols: {}, dead: false, mode: '' }
    let harvested = []
    try {
      harvested = await harvestSource(source, argv, stats)
    } catch (e) {
      stats.errors.push(e instanceof Error ? e.message : String(e))
    }
    stats.kept = harvested.length
    if (harvested.length === 0 && stats.errors.length) stats.dead = true

    if (!stats.dead && !committable.has(source)) {
      stats.mode = 'jsonl'
      const file = path.join(ctx.runsDir, `${source}.jsonl`)
      const lines = harvested
        .sort((a, b) => a.row.source_id.localeCompare(b.row.source_id))
        .map((h) => JSON.stringify({ ...planMerge(null, h, today).row, license: h.row.license ?? null }))
      fs.writeFileSync(file, lines.join('\n') + (lines.length ? '\n' : ''))
      stats.inserted = harvested.length
      console.log(`  ${source}: source CHECK 밖 → ${path.relative(process.cwd(), file)} (${lines.length}행, DB 미기록)`)
    } else if (!stats.dead) {
      stats.mode = ctx.commit ? 'commit' : 'dry-run'
      for (let i = 0; i < harvested.length; i += WRITE_BATCH) {
        const chunk = harvested.slice(i, i + WRITE_BATCH)
        // 쓰기 직전에 다시 읽는다 — 다른 단계(enrich·rights·dedupe)가 그사이 쓴 curation_meta 키를 보존
        const existing = await readExisting(ctx.client, source, chunk.map((h) => h.row.source_id))
        const writes = []
        for (const h of chunk) {
          const p = planMerge(existing.get(h.row.source_id) ?? null, h, today)
          stats[p.kind === 'insert' ? 'inserted' : p.kind === 'update' ? 'updated' : 'same']++
          for (const col of p.kind === 'update' ? p.changed : []) stats.changedCols[col] = (stats.changedCols[col] ?? 0) + 1
          if (p.row) writes.push(p.row)
        }
        if (ctx.commit && writes.length) {
          const { error } = await ctx.client.from('library_seed_catalog').upsert(writes, { onConflict: 'source,source_id', defaultToNull: false })
          if (error) throw new Error(`${source} upsert 실패: ${error.message}`)
          await sleep(500)
        }
      }
    }
    summary.push(stats)
    console.log(
      `  ${source}: ${stats.dead ? 'DEAD' : stats.mode} fetched=${stats.fetched} kept=${stats.kept} new=${stats.inserted} updated=${stats.updated} same=${stats.same}` +
        ` filtered=${JSON.stringify(stats.filtered)}${Object.keys(stats.changedCols).length ? ` cols=${JSON.stringify(stats.changedCols)}` : ''}` +
        `${stats.errors.length ? ` errors=${stats.errors.length} (${stats.errors[0]})` : ''}`,
    )
  }
  const log = path.join(ctx.runsDir, `${stamp}-harvest-${src.replace(/[^a-z0-9_,]/g, '')}${ctx.commit ? '' : '-dry'}.json`)
  fs.writeFileSync(log, JSON.stringify({ at: ctx.now.toISOString(), commit: ctx.commit, argv, summary }, null, 2))
  console.log(`기록: ${path.relative(process.cwd(), log)}`)
}
