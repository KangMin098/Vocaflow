// scripts/lcp/sourcing/tools/harvest-gutenberg-not-renewed.mjs
//
// PG 갱신 누락(not renewed) 1931–1963 작품 수확 → runs/catalog/gutenberg_not_renewed.jsonl
//   실행: pnpm dlx tsx scripts/lcp/sourcing/tools/harvest-gutenberg-not-renewed.mjs [--pages-sf 20] [--pages 6]
// 요청 간격 ≥1.1초 · 텍스트는 Range 0–8KB 만(전문 다운로드 안 함) · DB 쓰기 없음.
import { writeFileSync, mkdirSync, appendFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  PG_BASE,
  PG_NOT_RENEWED_SHELVES,
  parseShelfPage,
  parseBookPage,
  findRenewalNote,
  buildNotRenewedRow,
} from '../../../../apps/web/src/lib/library/seed-fetchers/gutenberg-not-renewed.ts'

const here = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(here, '../runs/catalog/gutenberg_not_renewed.jsonl')
const arg = (k, d) => {
  const i = process.argv.indexOf(k)
  return i > 0 ? Number(process.argv[i + 1]) : d
}
const PARTIAL = OUT.replace(/\.jsonl$/, '.partial.jsonl')
mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(PARTIAL, '')
const PAGES_SF = arg('--pages-sf', 20)
const PAGES = arg('--pages', 6)
const UA = 'Vocaflow-Curator/1.0 (https://vocaflow.app)'
const today = new Date().toISOString().slice(0, 10)

let last = 0
async function get(url, range) {
  const wait = last + 1100 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  const headers = { 'User-Agent': UA }
  if (range) headers.Range = range
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 30_000)
  try {
    const res = await fetch(url, { headers, signal: ctl.signal, redirect: 'follow' })
    const text = await res.text()
    return { status: res.status, text: range ? text.slice(0, 9000) : text }
  } catch (e) {
    return { status: 0, text: String(e) }
  } finally {
    clearTimeout(t)
  }
}

const stats = { shelfFail: [], candidates: 0, skippedOld: 0, noNote: 0, noYear: 0, outOfRange: 0, pageFail: 0, rows: 0 }
const cands = new Map() // id → {entry, shelf, rank, scopes}
for (const shelf of PG_NOT_RENEWED_SHELVES) {
  const pages = shelf.key === 'science-fiction' ? PAGES_SF : PAGES
  for (let p = 0; p < pages; p++) {
    const url = `${PG_BASE}/ebooks/bookshelf/${shelf.id}?sort_order=downloads&start_index=${p * 25 + 1}`
    const res = await get(url)
    if (res.status !== 200) {
      stats.shelfFail.push(`${shelf.key} p${p} HTTP ${res.status}`)
      break
    }
    const entries = parseShelfPage(res.text)
    entries.forEach((e, k) => {
      const rank = p * 25 + k + 1
      const c = cands.get(e.id)
      if (c) c.scopes.push(`gutenberg:shelf-${shelf.key}`)
      else cands.set(e.id, { entry: e, shelf, rank, scopes: [`gutenberg:shelf-${shelf.key}`] })
    })
    if (entries.length < 25) break
  }
  process.stderr.write(`[shelf] ${shelf.key} → 누적 후보 ${cands.size}\n`)
}
stats.candidates = cands.size

const rows = []
for (const c of cands.values()) {
  const page = await get(`${PG_BASE}/ebooks/${c.entry.id}`)
  if (page.status !== 200) {
    stats.pageFail++
    continue
  }
  const bp = parseBookPage(page.text)
  const a = bp.authors.find((x) => x.role === 'Author')
  // 1931 이전에 사망했거나 1860 이전 출생 → 1931–1963 발행 작품일 수 없다(요청 절약용 사전 제외)
  if (a && ((a.death != null && a.death < 1931) || (a.birth != null && a.birth < 1860))) {
    stats.skippedOld++
    continue
  }
  const txt = await get(`${PG_BASE}/cache/epub/${c.entry.id}/pg${c.entry.id}.txt`, 'bytes=0-8191')
  const note = txt.status === 200 || txt.status === 206 ? findRenewalNote(txt.text) : null
  if (!note) {
    stats.noNote++
    continue
  }
  const row = buildNotRenewedRow({
    shelf: c.shelf,
    entry: c.entry,
    shelfRank: c.rank,
    page: bp,
    note,
    scopes: c.scopes,
    harvestedAt: today,
  })
  const y = row.published_year
  // 발행연도 없는 행은 갱신 누락 경계(1931–1963)를 확인할 수 없다 — 넣지 않는다(⑨)
  if (y == null) {
    stats.noYear++
    continue
  }
  if (y < 1931 || y > 1963) {
    stats.outOfRange++
    continue
  }
  rows.push(row)
  appendFileSync(PARTIAL, JSON.stringify(row) + '\n') // 중간에 끊겨도 남는다
  process.stderr.write(`[ok] ${c.entry.id} ${row.title} (${y})\n`)
}
rows.sort((x, y) => y.curation_meta.harvest.signals.pg_downloads_30d - x.curation_meta.harvest.signals.pg_downloads_30d)
rows.forEach((r, i) => (r.popularity_rank = i + 1))
stats.rows = rows.length
mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''))
const fill = (f) => `${rows.filter(f).length}/${rows.length}`
console.log(
  JSON.stringify(
    {
      out: OUT,
      ...stats,
      fill: {
        author_death_year: fill((r) => r.author_death_year != null),
        origin_country: fill((r) => r.curation_meta.origin_country != null),
        license: fill((r) => r.curation_meta.license != null),
        published_year: fill((r) => r.published_year != null),
        short_story: fill((r) => r.curation_meta.content_type === 'short_story'),
      },
    },
    null,
    2,
  ),
)
