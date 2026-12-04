// scripts/lcp/death-year/common.mjs
// 사망연도 백필 드레인 공통 — 경로·청크 입출력·디스크 캐시 HTTP·이름 정규화.
// 설명은 export.mjs 머리말(README) 참조.

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
// --table seed_catalog → library_seed_catalog(청크는 work/seed_catalog/, HTTP 캐시는 공유). 기본 library_books.
const tIdx = process.argv.findIndex((a) => a === '--table' || a.startsWith('--table='))
export const TABLE_ARG = tIdx < 0 ? 'books' : process.argv[tIdx].includes('=') ? process.argv[tIdx].split('=')[1] : process.argv[tIdx + 1]
if (!['books', 'seed_catalog'].includes(TABLE_ARG)) throw new Error(`--table books|seed_catalog (받은 값 ${TABLE_ARG})`)
export const IS_CATALOG = TABLE_ARG === 'seed_catalog'
/** 대상 테이블·사망연도 열·메타 열 */
export const TARGET = IS_CATALOG
  ? { table: 'library_seed_catalog', meta: 'curation_meta', pubYear: 'published_year' }
  : { table: 'library_books', meta: 'curation_metadata', pubYear: 'original_publish_year' }
const BASE_WORK = resolve(__dirname, 'work')
export const WORK_DIR = IS_CATALOG ? join(BASE_WORK, 'seed_catalog') : BASE_WORK
export const CACHE_DIR = join(BASE_WORK, 'cache')
export const EVIDENCE_KEY = 'death_year_evidence'
export const USER_AGENT = 'Vocaflow-LCP-death-year-backfill/1.0 (public-domain rights research; low-rate, cached; +https://www.mediawiki.org/wiki/API:Etiquette) node-fetch'

export function ensureDirs() {
  mkdirSync(WORK_DIR, { recursive: true })
  mkdirSync(CACHE_DIR, { recursive: true })
}

export function readJson(p) {
  return JSON.parse(readFileSync(p, 'utf8'))
}

export function writeJson(p, v) {
  writeFileSync(p, `${JSON.stringify(v, null, 2)}\n`, 'utf8')
}

export function chunkFiles(kind /* 'in' | 'out' */) {
  if (!existsSync(WORK_DIR)) return []
  const re = kind === 'out' ? /^chunk-\d+\.out\.json$/ : /^chunk-\d+\.json$/
  return readdirSync(WORK_DIR).filter((f) => re.test(f)).sort().map((f) => join(WORK_DIR, f))
}

let lastCall = new Map()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** 디스크 캐시 GET(JSON). 같은 URL 은 다시 부르지 않는다 → 재실행 안전·무부하. host 별 최소 간격 유지. */
export async function cachedJson(url, { minGapMs = 400 } = {}) {
  ensureDirs()
  const file = join(CACHE_DIR, `${createHash('sha1').update(url).digest('hex')}.json`)
  if (existsSync(file)) return readJson(file).body
  const host = new URL(url).host
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = (lastCall.get(host) ?? 0) + minGapMs - Date.now()
    if (wait > 0) await sleep(wait)
    lastCall.set(host, Date.now())
    let res
    try {
      res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } })
    } catch (e) {
      await sleep(2000 * (attempt + 1))
      continue
    }
    if (res.status === 429 || res.status >= 500) {
      await sleep(Number(res.headers.get('retry-after') ?? 0) * 1000 || 3000 * (attempt + 1))
      continue
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`)
    const body = await res.json()
    writeJson(file, { url, body })
    return body
  }
  throw new Error(`fetch failed after retries: ${url}`)
}

export function normName(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/** 느슨한 제목 비교 — 관사·부제 제거 후 포함 관계 */
export function titleMatch(a, b) {
  const t = (s) => normName(String(s).split(/[:;(]/)[0]).replace(/^(the|a|an) /, '')
  const x = t(a), y = t(b)
  if (!x || !y || x.length < 4 || y.length < 4) return x === y && !!x
  return x === y || x.includes(y) || y.includes(x)
}

export function slugToName(slug) {
  return slug.split('-').filter(Boolean).map((w) => (w.length === 1 ? `${w.toUpperCase()}.` : w[0].toUpperCase() + w.slice(1))).join(' ')
}
