// scripts/lcp/sourcing/tools/harvest-cc-nonfiction.mjs
//
// inbox ⑧-5 출처 표시(CC BY) 논픽션 카탈로그 수확 — 목록·메타데이터만(본문 저장 없음, DB 쓰기 없음).
//   실행: node_modules/.bin/tsx scripts/lcp/sourcing/tools/harvest-cc-nonfiction.mjs --only <src>[,<src>]
//   src: global_voices | openstax | open_textbook_library | owid | nasa | voa_learning | room_to_read
//   출력: scripts/lcp/sourcing/runs/catalog/<source>.jsonl (한 줄 한 행 · 실행마다 덮어씀)
//   요청 간격: 기본 1.1초, robots Crawl-delay 가 있는 곳은 그 값(Global Voices 10초 · OTL 120초).

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultHttpGet } from '../../../../apps/web/src/lib/library/seed-fetchers/http.ts'
import { gvPostToRow, parseGvFeedAuthors } from '../../../../apps/web/src/lib/library/seed-fetchers/global-voices.ts'
import { openStaxChapterToRow, parseRexSitemapChapters } from '../../../../apps/web/src/lib/library/seed-fetchers/openstax.ts'
import { otlBookToRow } from '../../../../apps/web/src/lib/library/seed-fetchers/open-textbook-library.ts'
import { owidLicense, owidToRow, parseOwidPage, parseOwidSitemap } from '../../../../apps/web/src/lib/library/seed-fetchers/owid.ts'
import { nasaPostToRow, parseVoaFeedList, parseVoaRss, voaItemToRow } from '../../../../apps/web/src/lib/library/seed-fetchers/us-gov-news.ts'
import { roomToReadToRow } from '../../../../apps/web/src/lib/library/seed-fetchers/room-to-read.ts'

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'runs', 'catalog')
const NOW = new Date()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a)

function makeGet(delayMs) {
  let last = 0
  return async (url, accept = 'application/json') => {
    const wait = last + delayMs - Date.now()
    if (wait > 0) await sleep(wait)
    last = Date.now()
    const res = await defaultHttpGet(url, { accept, timeoutMs: 40_000 })
    last = Date.now()
    return res
  }
}
async function json(get, url) {
  const r = await get(url)
  if (r.status !== 200) throw new Error(`HTTP ${r.status} ${url}`)
  return { body: JSON.parse(r.text), headers: r.headers }
}
async function text(get, url, accept = 'text/html,application/xml') {
  const r = await get(url, accept)
  if (r.status !== 200) throw new Error(`HTTP ${r.status} ${url}`)
  return r.text
}
function write(source, rows) {
  mkdirSync(OUT_DIR, { recursive: true })
  const seen = new Set()
  const uniq = rows.filter((r) => (seen.has(r.source_id) ? false : (seen.add(r.source_id), true)))
  writeFileSync(join(OUT_DIR, `${source}.jsonl`), uniq.map((r) => JSON.stringify(r)).join('\n') + '\n')
  log(`${source}: ${uniq.length} rows`)
}

// ── Global Voices ── 최신 400건(주제는 카테고리로 다양), 저자는 RSS dc:creator
async function globalVoices() {
  const get = makeGet(10_000)
  const posts = []
  for (let page = 1; page <= 4; page++) {
    const { body } = await json(get, `https://globalvoices.org/wp-json/wp/v2/posts?per_page=100&page=${page}&_embed=wp:term&_fields=id,date,slug,link,title,excerpt,content,_links,_embedded`)
    posts.push(...body)
  }
  const authors = new Map()
  const oldest = posts.at(-1)?.date ?? ''
  for (let page = 1; page <= 40; page++) {
    let xml
    try {
      xml = await text(get, `https://globalvoices.org/feed/?paged=${page}`, 'application/rss+xml')
    } catch (e) {
      log('gv feed stop', String(e))
      break
    }
    const m = parseGvFeedAuthors(xml)
    for (const [k, v] of m) authors.set(k, v)
    const dates = [...xml.matchAll(/<pubDate>([^<]+)<\/pubDate>/g)].map((x) => new Date(x[1]).toISOString())
    if (!m.size || (dates.length && dates.at(-1) < oldest)) break
  }
  write('global_voices', posts.map((p, i) => gvPostToRow(p, { rank: i + 1, author: authors.get(p.link) ?? null, now: NOW, scope: 'latest' })))
}

// ── OpenStax ── 청소년 입문 과목(현행 live 영어판 우선 + CC BY 판)
const OPENSTAX_BOOKS = [
  'astronomy-2e', 'biology-2e', 'concepts-biology', 'chemistry-2e', 'physics', 'college-physics-2e', 'microbiology', 'nutrition',
  'us-history', 'world-history-volume-1', 'world-history-volume-2', 'american-government-4e', 'introduction-sociology-3e',
  'psychology-2e', 'introduction-anthropology', 'introduction-philosophy', 'introduction-political-science', 'principles-economics-3e',
  'lifespan-development', 'introduction-computer-science', 'introduction-intellectual-property', 'entrepreneurship', 'statistics',
  'writing-guide', 'life-liberty-and-pursuit-happiness', 'college-success',
]
async function openStax() {
  const get = makeGet(1_100)
  const { body } = await json(get, 'https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&limit=200&fields=title,authors,license_name,license_url,license_version,book_state,book_subjects,publish_date,description')
  const bySlug = new Map(body.items.map((b) => [b.meta.slug, b]))
  const rows = []
  for (const [i, slug] of OPENSTAX_BOOKS.entries()) {
    const book = bySlug.get(slug)
    if (!book) { log('openstax: no book', slug); continue }
    let xml
    try { xml = await text(get, `https://openstax.org/rex/sitemaps/${slug}.xml`, 'application/xml') } catch (e) { log('openstax sitemap', slug, String(e)); continue }
    const chs = parseRexSitemapChapters(xml, slug)
    for (const ch of chs) rows.push(openStaxChapterToRow(book, ch, { bookRank: i + 1, chapterCount: chs.length, now: NOW, scope: 'intro-subjects' }))
  }
  write('openstax', rows)
}

// ── Open Textbook Library ── Crawl-delay 120 → 소수 페이지(책 단위)
async function otl() {
  const pages = Number(process.env.OTL_PAGES ?? 15)
  const get = makeGet(120_000)
  const rows = []
  for (let page = 1; page <= pages; page++) {
    try {
      const { body } = await json(get, `https://open.umn.edu/opentextbooks/textbooks.json?page=${page}`)
      for (const b of body.data) if (b.language === 'eng') rows.push(otlBookToRow(b, { now: NOW, scope: `api-page-${page}` }))
      log('otl page', page, rows.length)
      write('open_textbook_library', rows)
    } catch (e) { log('otl', page, String(e)); break }
  }
  write('open_textbook_library', rows)
}

// ── OWID ── 사이트맵 최상위 글, lastmod 최신순, article·topic page 만
async function owid() {
  const get = makeGet(1_100)
  const entries = parseOwidSitemap(await text(get, 'https://ourworldindata.org/sitemap.xml', 'application/xml'))
  entries.sort((a, b) => (b.lastmod ?? '').localeCompare(a.lastmod ?? ''))
  const rows = []
  const want = Number(process.env.OWID_MAX ?? 450)
  for (const e of entries) {
    if (rows.length >= want) break
    let html
    try { html = await text(get, e.url) } catch (err) { log('owid', e.slug, String(err)); continue }
    const p = parseOwidPage(html)
    if (!['article', 'linear-topic-page', 'topic-page'].includes(p.doc_type ?? '')) continue
    rows.push(owidToRow(e, p, owidLicense(p, html), { rank: rows.length + 1, now: NOW, scope: 'sitemap-recent' }))
  }
  write('owid', rows)
}

// ── NASA ── 최신 150건
async function nasa() {
  const get = makeGet(1_100)
  const rows = []
  for (let page = 1; page <= 15 && rows.length < 150; page++) {
    const { body } = await json(get, `https://www.nasa.gov/wp-json/wp/v2/posts?per_page=50&page=${page}&_embed=wp:term&_fields=id,date,link,title,excerpt,_links,_embedded`)
    for (const p of body) rows.push(nasaPostToRow(p, { rank: rows.length + 1, now: NOW, scope: 'latest-posts' }))
  }
  write('nasa', rows)
}

// ── VOA Learning English ── 피드 묶음 전체, 링크 중복 제거, 최신순 상위 200
async function voa() {
  const get = makeGet(1_100)
  const feeds = parseVoaFeedList(await text(get, 'https://learningenglish.voanews.com/rssfeeds'))
  const items = new Map()
  for (const f of feeds) {
    try { for (const it of parseVoaRss(await text(get, f, 'application/rss+xml'))) if (!items.has(it.link)) items.set(it.link, it) } catch (e) { log('voa', f, String(e)) }
  }
  const list = [...items.values()].sort((a, b) => new Date(b.pubDate ?? 0) - new Date(a.pubDate ?? 0)).slice(0, 200)
  write('voa_learning', list.map((it, i) => voaItemToRow(it, { rank: i + 1, now: NOW, scope: 'rss-feeds' })))
}

// ── Room to Read (StoryWeaver 공개 API) ── 영어판 전권, 읽힘 수 순
async function roomToRead() {
  const get = makeGet(1_100)
  const books = []
  for (let page = 1; page <= 10; page++) {
    const { body } = await json(get, `https://storyweaver.org.in/api/v1/books-search?page=${page}&per_page=50&publishers%5B%5D=Room+to+Read&languages%5B%5D=English`)
    books.push(...body.data)
    if (page >= (body.metadata?.totalPages ?? 1)) break
  }
  books.sort((a, b) => (b.readsCount ?? 0) - (a.readsCount ?? 0))
  const rows = []
  for (const [i, b] of books.entries()) {
    let detail = null
    try { detail = (await json(get, `https://storyweaver.org.in/api/v1/stories/${b.slug}`)).body.data } catch (e) { log('rtr detail', b.slug, String(e)) }
    rows.push(roomToReadToRow(b, detail, { rank: i + 1, now: NOW, scope: 'publisher-english' }))
  }
  write('room_to_read', rows)
}

const RUN = { global_voices: globalVoices, openstax: openStax, open_textbook_library: otl, owid, nasa, voa_learning: voa, room_to_read: roomToRead }
const only = (process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? process.argv[process.argv.indexOf('--only') + 1] ?? '').split(',').filter((s) => RUN[s])
const targets = only.length ? only : Object.keys(RUN)
const results = await Promise.allSettled(targets.map((t) => RUN[t]()))
results.forEach((r, i) => r.status === 'rejected' && log('FAILED', targets[i], String(r.reason)))
