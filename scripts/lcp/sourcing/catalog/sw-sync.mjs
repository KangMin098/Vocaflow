// scripts/lcp/sourcing/catalog/sw-sync.mjs
//
// StoryWeaver 카탈로그 동기화(주 1회) — 목록 메타만 library_seed_catalog 에 쌓는다. 본문·삽화·낭독은 받지 않는다.
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs sw-sync [--max-pages N] [--commit]
// 패스: 영어 레벨 5종(5 = Emergent) → 분류 38종(필터 API 목록) → 한국어 전체. 판단부는
// apps/web/src/lib/library/storyweaver-catalog.ts. curation_meta.storyweaver 키 하나 + 기존 harvest 열 규칙(planMerge).
// 속도 제한: 요청 사이 1.1초 · 실패 시 2·4초 후 재시도.
// 응답 캐시: .local/storyweaver-cache/<sha1(url)>.json, 6일 — 같은 주의 재실행은 원천을 다시 부르지 않는다.
// 재실행 안전: 같은 내용이면 쓰지 않는다(synced_at 만 다른 경우 포함). 행을 지우지 않는다.

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const W = '../../../../apps/web/src/lib/library'
const sw = await import(`${W}/storyweaver-catalog.ts`)
const { storyweaverSeedRow } = await import(`${W}/seed-fetchers/storyweaver.ts`)
const { planMerge } = await import(`${W}/catalog/harvest-filter.ts`)

const API = 'https://storyweaver.org.in/api/v1'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
const CACHE_DIR = path.resolve('.local/storyweaver-cache')
const CACHE_MS = 6 * 24 * 3600 * 1000
const PAUSE_MS = 1100
const PER_PAGE = 48
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function arg(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

let network = 0
async function getJson(url, now) {
  const file = path.join(CACHE_DIR, `${crypto.createHash('sha1').update(url).digest('hex')}.json`)
  if (fs.existsSync(file) && now - fs.statSync(file).mtimeMs < CACHE_MS) return JSON.parse(fs.readFileSync(file, 'utf8'))
  for (let attempt = 0; ; attempt++) {
    try {
      await sleep(PAUSE_MS)
      network++
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = await res.json()
      fs.mkdirSync(CACHE_DIR, { recursive: true })
      fs.writeFileSync(file, JSON.stringify(json))
      return json
    } catch (e) {
      if (attempt >= 2) throw new Error(`${url} — ${e instanceof Error ? e.message : String(e)}`)
      await sleep(2000 * (attempt + 1))
    }
  }
}

export async function run(argv, ctx) {
  const now = ctx.now.getTime()
  const maxPages = Number(arg(argv, '--max-pages') ?? Infinity)
  const filters = await getJson(`${API}/books/filters`, now)
  const categories = (filters?.data?.category?.queryValues ?? []).map((item) => item.queryValue).filter(Boolean)
  if (categories.length === 0) throw new Error('분류 목록을 읽지 못했다 — 필터 API 형식 확인 필요')

  const records = new Map()
  const korean = new Map()
  const passes = []
  for (const facet of sw.storyweaverFacets(categories)) {
    let page = 1
    let seen = 0
    let hits = null
    for (; page <= maxPages; page++) {
      const json = await getJson(`${API}/books-search?${sw.storyweaverSearchQuery(facet, page, PER_PAGE)}`, now)
      const books = Array.isArray(json?.data) ? json.data : []
      hits = json?.metadata?.hits ?? hits
      seen += sw.accumulateStoryweaver(records, korean, facet, books)
      if (books.length < PER_PAGE) break
    }
    passes.push({ facet: facet.kind === 'korean' ? 'korean' : `${facet.kind}:${facet.value}`, hits, pages: page, touched: seen })
    console.log(`  ${passes.at(-1).facet}: hits=${hits} touched=${seen}`)
  }

  const today = ctx.now.toISOString().slice(0, 10)
  const stats = { books: records.size, korean_groups: korean.size, inserted: 0, updated: 0, same: 0, network }
  const entries = [...records.values()]
  for (let i = 0; i < entries.length; i += 200) {
    const chunk = entries.slice(i, i + 200)
    const ids = chunk.map((record) => record.book.slug)
    // 쓰기 직전에 다시 읽는다 — 다른 단계가 쓴 curation_meta 키를 보존한다.
    const { data, error } = await ctx.client.from('library_seed_catalog').select('*').eq('source', 'storyweaver').in('source_id', ids)
    if (error) throw new Error(`library_seed_catalog 조회 실패: ${error.message}`)
    const existing = new Map(data.map((row) => [row.source_id, row]))
    const writes = []
    for (const record of chunk) {
      const prev = existing.get(record.book.slug) ?? null
      const seed = storyweaverSeedRow(record.book, (prev?.popularity_rank ?? null) || i + writes.length + 1)
      const plan = planMerge(prev, { row: seed, signals: seed.signals ?? {}, scopes: ['sw-sync'] }, today)
      const baseMeta = plan.row?.curation_meta ?? prev?.curation_meta ?? {}
      const meta = sw.mergeStoryweaverMeta(baseMeta, sw.storyweaverCatalogMeta(record, korean, ctx.now))
      if (plan.kind === 'same' && !meta) {
        stats.same++
        continue
      }
      const row = plan.row ?? Object.fromEntries(Object.entries(prev).filter(([key]) => !['id', 'curation_status', 'fetched_at', 'imported_to_books', 'imported_book_id', 'dedup_key', 'enriched_at', 'reading_time_minutes'].includes(key)))
      row.curation_meta = meta ?? baseMeta
      stats[prev ? 'updated' : 'inserted']++
      writes.push(row)
    }
    if (ctx.commit && writes.length) {
      const { error: upsertError } = await ctx.client.from('library_seed_catalog').upsert(writes, { onConflict: 'source,source_id', defaultToNull: false })
      if (upsertError) throw new Error(`upsert 실패: ${upsertError.message}`)
    }
  }
  stats.network = network
  const report = path.join(ctx.runsDir, `${today.replace(/-/g, '')}-sw-sync.json`)
  fs.writeFileSync(report, JSON.stringify({ mode: ctx.commit ? 'commit' : 'dry-run', stats, passes }, null, 2) + '\n')
  console.log(`  storyweaver sw-sync ${ctx.commit ? 'COMMIT' : 'dry-run'}: ${JSON.stringify(stats)} → ${path.relative(process.cwd(), report)}`)
}
