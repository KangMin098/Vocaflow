// scripts/lcp/sourcing/est-v-level.mjs
//
// library_seed_catalog.est_v_level 추정 — 표본 본문의 「95% 도달 칸」(읽히는 칸).
//   정의 정본: apps/web/src/lib/library/readable-level.ts (READABLE_THRESHOLD 95)
//   계산: 표본 본문 → 낱말·빈도 → DB article_coverage_from_words(words, freqs) → 95% 첫 칸.
//         10칸에서도 95% 미달이면 11(= V10 초과).
//
// 표본: 앞뒤 5%(머리말·판권·라이선스)를 빼고 본문 전체에 고르게 750낱말 창 4개(약 3,000낱말).
//       3,000낱말 미만 본문(그림책·짧은 기사)은 전부 쓴다.
// 고유명사: 문장 중간에서 늘 대문자로만 나온 낱말은 뺀다(사전에 없어 커버리지를 깎는다).
//
// 본문 출처(기존 어댑터가 쓰는 공개 경로 그대로):
//   gutenberg        https://www.gutenberg.org/cache/epub/{id}/pg{id}.txt
//   standard_ebooks  https://standardebooks.org/ebooks/{id}/text/single-page
//   simple_wikipedia MediaWiki API extracts (plaintext)
//   wikinews         MediaWiki API extracts (pageid)
//   gdl              책 페이지의 .epub 링크 → unzip 으로 xhtml 추출
//   그 밖 → unsupported 로 기록. 실측(2026-12-05): storyweaver·room_to_read 는 /read 가 401,
//   book_dash 는 책 페이지·wp-json 에 본문 텍스트·epub 링크가 없다(그림 페이지). faded_page·librivox·openstax 등은 미구현.
//
// 사용:
//   node scripts/lcp/sourcing/est-v-level.mjs [--source gutenberg,standard_ebooks] [--limit 200]
//        [--delay 1500] [--offset 0] [--out <file.json>] [--commit]
//   node scripts/lcp/sourcing/est-v-level.mjs --pilot [--out …]   ← 정답 있는 행 50 + 빈 행 50
//   node scripts/lcp/sourcing/est-v-level.mjs --ids <uuid,uuid>    ← 지정 행만
//
// 기본은 dry-run(읽기 전용: 카탈로그 SELECT + 커버리지 함수 호출만). --commit 일 때만
// est_v_level IS NULL 인 행에 한해 est_v_level 을 쓰고 curation_meta.est_v 에 근거를 더한다(키 하나만 병합).
// 재실행 안전: --commit 은 이미 값이 있는 행을 건너뛴다.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const envPath = path.resolve(process.cwd(), 'apps/web/.env.local')
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '').replace(/\r/g, '')
  }
}

const argv = process.argv.slice(2)
const arg = (name, dflt) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt
}
const COMMIT = argv.includes('--commit')
const PILOT = argv.includes('--pilot')
const LIMIT = parseInt(arg('limit', '100'), 10)
const DELAY = parseInt(arg('delay', '1500'), 10)
const OUT = arg('out', '')
// 표본 추정 → 전권 readable_from_v 보정치. 파일럿(2026-12-05) 편향 -2 — 쓰기 전에 사람이 정한다(기본 0 = 원값)
const OFFSET = parseInt(arg('offset', '0'), 10)
const IDS = arg('ids', '') ? arg('ids', '').split(',') : null
const SUPPORTED = ['gutenberg', 'standard_ebooks', 'simple_wikipedia', 'wikinews', 'gdl']
const SOURCES = arg('source', '') ? arg('source', '').split(',') : SUPPORTED

const READABLE_THRESHOLD = 95
const WINDOW = 750
const WINDOWS = 4
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'

const { createClient } = await import('@supabase/supabase-js')
const url = process.env['NEXT_PUBLIC_SUPABASE_URL']
const key = process.env['SUPABASE_SERVICE_ROLE_KEY']
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 apps/web/.env.local 에 없음')
  process.exit(1)
}
const sb = createClient(url, key, { auth: { persistSession: false } })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ── 본문 ────────────────────────────────────────────────
let requests = 0
async function get(u, { binary = false } = {}) {
  // Wikimedia 는 브라우저 위장 UA 를 429 로 막는다 — 기존 harvest 처럼 식별 UA
  const ua = /wiki(pedia|news)\.org/.test(u) ? 'VocaflowCatalog/1.0 (est-v-level)' : UA
  for (let attempt = 0; ; attempt++) {
    requests++
    const res = await fetch(u, { headers: { 'User-Agent': ua }, redirect: 'follow', signal: AbortSignal.timeout(60_000) })
    if (res.status === 429 && attempt < 3) {
      await sleep((Number(res.headers.get('retry-after')) || 5 * 2 ** attempt) * 1000)
      continue
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} ${u}`)
    return binary ? Buffer.from(await res.arrayBuffer()) : res.text()
  }
}

function decode(s) {
  return s
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&(rsquo|lsquo|#8217|#8216|apos|#39);/g, "'")
    .replace(/&[#\w]+;/g, ' ')
}
function htmlToText(html) {
  return decode(
    html
      .replace(/<(script|style|head|nav|footer)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
}

async function epubText(bookPageUrl) {
  const page = await get(bookPageUrl)
  const m = page.match(/href="([^"]+\.epub)"/i)
  if (!m) throw new Error('epub 링크 없음')
  const epubUrl = new URL(m[1], bookPageUrl).href
  const buf = await get(epubUrl, { binary: true })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'estv-'))
  const f = path.join(dir, 'b.epub')
  fs.writeFileSync(f, buf)
  try {
    // 와일드카드는 unzip 빌드마다 '/' 를 넘는지가 달라 — 목록을 받아 이름을 직접 넘긴다(목차 제외)
    const names = execFileSync('unzip', ['-Z1', f]).toString('utf8').split(/\r?\n/)
      .filter((n) => /\.x?html?$/i.test(n) && !/(^|\/)(toc|nav)\.x?html?$/i.test(n))
    if (!names.length) throw new Error('epub 안에 본문 xhtml 없음')
    // 그림책 epub(StoryWeaver 계열)은 본문보다 판권·그림 출처·출판사 소개가 길다 — 그 장을 뺀다
    const BOILER = /(made possible by|Attributions?:|Released under CC|Some rights reserved|goes digital to weave|Disclaimer:|^\s*Chapter \d+\s+[\s\S]{0,200}(Author|Illustrator|Translator):)/i
    const parts = []
    let meta = { license_hint: null, level_hint: null, dropped_parts: 0 }
    for (const n of names) {
      const t = htmlToText(execFileSync('unzip', ['-p', f, n], { maxBuffer: 64 << 20 }).toString('utf8'))
      const lic = t.match(/Released under (CC[ -][A-Z0-9 .-]+?) licen[cs]e/i)
      if (lic && !meta.license_hint) meta.license_hint = lic[1].trim()
      const lvl = t.match(/This is a Level (\d) book/i)
      if (lvl) meta.level_hint = Number(lvl[1])
      if (BOILER.test(t) || /This is a Level \d book/i.test(t)) { meta.dropped_parts++; continue }
      parts.push(t.replace(/\bChapter \d+\b/g, ' '))
    }
    return { text: parts.join('\n'), meta }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

async function fetchText(row) {
  switch (row.source) {
    case 'gutenberg': {
      const t = await get(`https://www.gutenberg.org/cache/epub/${row.source_id}/pg${row.source_id}.txt`)
      const s = t.search(/\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG/i)
      const e = t.search(/\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG/i)
      return t.slice(s >= 0 ? t.indexOf('\n', s) : 0, e > 0 ? e : undefined)
    }
    case 'standard_ebooks': {
      const h = await get(`https://standardebooks.org/ebooks/${row.source_id}/text/single-page`)
      const body = h.replace(/<section[^>]*epub:type="[^"]*(imprint|colophon|copyright-page|titlepage|halftitlepage|toc|endnotes|loi)[^"]*"[\s\S]*?<\/section>/gi, ' ')
      return htmlToText(body)
    }
    case 'simple_wikipedia': {
      const j = JSON.parse(
        await get(`https://simple.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&redirects=1&titles=${encodeURIComponent(row.source_id)}`),
      )
      return Object.values(j.query?.pages ?? {})[0]?.extract ?? ''
    }
    case 'wikinews': {
      const j = JSON.parse(
        await get(`https://en.wikinews.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&pageids=${encodeURIComponent(row.source_id)}`),
      )
      return Object.values(j.query?.pages ?? {})[0]?.extract ?? ''
    }
    case 'gdl':
      return epubText(row.source_url)
    default:
      throw new Error(`unsupported source ${row.source}`)
  }
}

// ── 표본·토큰 ───────────────────────────────────────────
export function sampleTokens(text) {
  const raw = text.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) ?? []
  let toks = raw
  if (raw.length > WINDOW * WINDOWS) {
    const lo = Math.floor(raw.length * 0.05)
    const hi = Math.floor(raw.length * 0.95)
    const span = hi - lo
    toks = []
    for (let w = 0; w < WINDOWS; w++) {
      const start = lo + Math.floor(((span - WINDOW) * w) / (WINDOWS - 1))
      toks.push(...raw.slice(start, start + WINDOW))
    }
  }
  // 늘 대문자로만 나온 낱말(문장 첫 낱말 제외 판정 생략 — 소문자 출현이 한 번이라도 있으면 보통 낱말)
  const lowerSeen = new Set()
  for (const t of toks) if (t[0] === t[0].toLowerCase()) lowerSeen.add(t.toLowerCase())
  const freq = new Map()
  let dropped = 0
  for (const t of toks) {
    const w = t.toLowerCase().replace(/’/g, "'")
    if (w.length === 1 && w !== 'a' && w !== 'i') continue
    if (!lowerSeen.has(w) && w !== 'i') {
      dropped++
      continue
    }
    freq.set(w, (freq.get(w) ?? 0) + 1)
  }
  return { tokens: toks.length, dropped_proper: dropped, freq }
}

async function coverage(freq) {
  const words = [...freq.keys()]
  const freqs = words.map((w) => freq.get(w))
  const { data, error } = await sb.rpc('article_coverage_from_words', { p_words: words, p_freqs: freqs })
  if (error) throw new Error(`coverage rpc: ${error.message}`)
  return data
}
function readableFrom(cov) {
  if (!cov) return null
  for (let g = 1; g <= 10; g++) if (typeof cov[String(g)] === 'number' && cov[String(g)] >= READABLE_THRESHOLD) return g
  return 11
}

// ── 대상 행 ────────────────────────────────────────────
const COLS = 'id, source, source_id, source_url, title, est_v_level, imported_book_id, curation_meta'
async function pickRows() {
  if (IDS) {
    const { data, error } = await sb.from('library_seed_catalog').select(COLS).in('id', IDS)
    if (error) throw error
    return data
  }
  if (PILOT) {
    // 정답 비교용 50(연결 도서 readable_from_v 있는 SE·Gutenberg) + 빈 est_v_level 50(지원 소스 고르게)
    const { data: linked, error: e1 } = await sb
      .from('library_seed_catalog')
      .select(`${COLS}, library_books!library_seed_catalog_imported_book_id_fkey(readable_from_v)`)
      .in('source', ['standard_ebooks', 'gutenberg'])
      .not('imported_book_id', 'is', null)
      .limit(400)
    if (e1) throw e1
    const withTruth = linked.filter((r) => r.library_books?.readable_from_v != null)
    const truth = everyNth(withTruth, 50)
    const blanks = []
    const per = { gutenberg: 13, standard_ebooks: 13, simple_wikipedia: 12, wikinews: 12 }
    for (const [src, n] of Object.entries(per)) {
      const { data, error } = await sb.from('library_seed_catalog').select(COLS).eq('source', src).is('est_v_level', null).limit(300)
      if (error) throw error
      blanks.push(...everyNth(data, n))
    }
    return [...truth, ...blanks]
  }
  const { data, error } = await sb
    .from('library_seed_catalog')
    .select(COLS)
    .in('source', SOURCES.filter((s) => SUPPORTED.includes(s)))
    .is('est_v_level', null)
    .order('popularity_rank', { ascending: true, nullsFirst: false })
    .limit(LIMIT)
  if (error) throw error
  return data
}
function everyNth(arr, n) {
  if (arr.length <= n) return arr
  const step = arr.length / n
  return Array.from({ length: n }, (_, i) => arr[Math.floor(i * step)])
}

// ── 실행 ────────────────────────────────────────────────
const rows = await pickRows()
console.error(`대상 ${rows.length}행 · ${COMMIT ? 'COMMIT' : 'dry-run'}`)
const results = []
const lastHit = new Map()
for (const row of rows) {
  const host = row.source
  const wait = DELAY - (Date.now() - (lastHit.get(host) ?? 0))
  if (wait > 0) await sleep(wait)
  lastHit.set(host, Date.now())
  const t0 = Date.now()
  const r0 = requests
  const rec = {
    id: row.id,
    source: row.source,
    source_id: row.source_id,
    title: row.title,
    existing_est_v_level: row.est_v_level,
    book_readable_from_v: row.library_books?.readable_from_v ?? null,
  }
  try {
    const got = await fetchText(row)
    const text = typeof got === 'string' ? got : got.text
    if (typeof got !== 'string') Object.assign(rec, got.meta)
    const s = sampleTokens(text)
    if (s.freq.size === 0) throw new Error('본문 낱말 0')
    const cov = await coverage(s.freq)
    rec.sample_tokens = s.tokens
    rec.dropped_proper = s.dropped_proper
    rec.types = s.freq.size
    rec.coverage = cov
    rec.raw_estimate = readableFrom(cov)
    rec.estimate = Math.min(11, rec.raw_estimate + OFFSET)
    rec.status = 'ok'
  } catch (e) {
    rec.status = 'error'
    rec.error = String(e.message ?? e).slice(0, 200)
  }
  rec.seconds = +((Date.now() - t0) / 1000).toFixed(2)
  rec.requests = requests - r0 + (rec.status === 'ok' ? 1 : 0) // +1 = coverage rpc
  results.push(rec)
  console.error(`${rec.status} ${row.source}:${row.source_id} → V${rec.estimate ?? '?'} (${rec.seconds}s)${rec.error ? ' ' + rec.error : ''}`)

  if (COMMIT && rec.status === 'ok' && row.est_v_level == null) {
    const meta = { ...(row.curation_meta ?? {}) }
    meta.est_v = {
      method: 'sample95',
      raw: rec.raw_estimate,
      offset: OFFSET,
      sample_tokens: rec.sample_tokens,
      coverage: rec.coverage,
      at: new Date().toISOString(),
    }
    const { error } = await sb
      .from('library_seed_catalog')
      .update({ est_v_level: rec.estimate, curation_meta: meta })
      .eq('id', row.id)
      .is('est_v_level', null)
    if (error) console.error(`  쓰기 실패 ${row.id}: ${error.message}`)
  }
}

const ok = results.filter((r) => r.status === 'ok')
const summary = {
  rows: results.length,
  ok: ok.length,
  errors: results.length - ok.length,
  avg_seconds: ok.length ? +(ok.reduce((a, r) => a + r.seconds, 0) / ok.length).toFixed(2) : null,
  avg_requests: ok.length ? +(ok.reduce((a, r) => a + r.requests, 0) / ok.length).toFixed(2) : null,
}
for (const [label, keyName] of [
  ['vs_book_readable_from_v', 'book_readable_from_v'],
  ['vs_existing_est_v_level', 'existing_est_v_level'],
]) {
  const pairs = ok.filter((r) => r[keyName] != null).map((r) => r.estimate - r[keyName])
  if (!pairs.length) continue
  summary[label] = {
    n: pairs.length,
    exact: pairs.filter((d) => d === 0).length,
    within1: pairs.filter((d) => Math.abs(d) <= 1).length,
    mae: +(pairs.reduce((a, d) => a + Math.abs(d), 0) / pairs.length).toFixed(2),
    bias: +(pairs.reduce((a, d) => a + d, 0) / pairs.length).toFixed(2),
  }
}
const out = { at: new Date().toISOString(), commit: COMMIT, method: 'sample95', offset: OFFSET, window: WINDOW, windows: WINDOWS, summary, results }
if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')
console.log(JSON.stringify(summary, null, 2))
