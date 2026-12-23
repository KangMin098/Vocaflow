// scripts/lcp/sourcing/tools/harvest-faded-page.mjs
//
// Faded Page 카탈로그 수확 → runs/catalog/faded_page.jsonl (한 줄 = library_seed_catalog 한 행 후보)
//   실행: node_modules/.bin/tsx scripts/lcp/sourcing/tools/harvest-faded-page.mjs [--details 1500|all] [--interval-ms 3000]
//   ⑮(2026-12-17): --details all 로 전 권 상세 · 간격 기본 3초 · 429/503 은 지수 대기, 3회 막히면 캐시 저장 후 중단
//   · 우선 작가(20세기 청소년·모험·추리·SF·유머) 행에 curation_meta.faded_page_priority_author=true
//   · 상세가 있는 행만 runs/catalog/faded_page.detailed.jsonl 로도 쓴다(load 입력).
//   1) /allbooks.php 전 쪽(250권씩) → 전 권 목록 행(scopes faded_page:list)
//   2) 우선 저자 전 권 + 나머지 상위(비정기간행물 · 1900년 이후 · 최근 등록순)까지 --details 권 상세(scopes faded_page:detail)
// 요청 간격 ≥3초(⑮) · robots.txt 허용 경로만(allbooks.php · showbook.php) · 본문 파일 받지 않음 · DB 쓰기 없음.
// 상세는 runs/catalog/.cache/faded_page-details.json 에 캐시 → 재실행은 새 pid 만 요청한다.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  FADED_PAGE_PAGE_SIZE,
  parseFadedPageList,
  parseFadedPageTotal,
  fadedPageToRow,
  rankFadedPageRows,
  fetchFadedPageList,
  fetchFadedPageDetail,
} from '../../../../apps/web/src/lib/library/seed-fetchers/faded-page.ts'

const here = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(here, '../runs/catalog/faded_page.jsonl')
const OUT_DETAILED = resolve(here, '../runs/catalog/faded_page.detailed.jsonl')
const CACHE = resolve(here, '../runs/catalog/.cache/faded_page-details.json')
const argIdx = process.argv.indexOf('--details')
const DETAILS = argIdx > 0 ? (process.argv[argIdx + 1] === 'all' ? Infinity : Number(process.argv[argIdx + 1])) : 1500
const ivIdx = process.argv.indexOf('--interval-ms')
const INTERVAL = Math.max(3000, ivIdx > 0 ? Number(process.argv[ivIdx + 1]) : 3000)
const today = new Date().toISOString().slice(0, 10)

// 학생 선호 우선 저자(사이트 정렬명 접두) — 사망연도와 무관하게 상세까지 받는다(판정은 메인 rights 단계)
const PRIORITY = [
  'Blair, Eric Arthur', 'Orwell, George', 'Hemingway, Ernest', 'Wilder, Laura Ingalls', 'Milne, A. A.',
  'Chandler, Raymond', 'Hammett, Dashiell', 'Hammett, Samuel Dashiell', 'Montgomery, L', 'Montgomery, Lucy Maud',
  'Fitzgerald, F. Scott', 'Fitzgerald, Francis Scott', 'Steinbeck, John', 'Faulkner, William', 'Woolf, Virginia',
  'Joyce, James', 'Lovecraft, H', 'Huxley, Aldous', 'Wodehouse, P', 'Christie, Agatha', 'Tolkien, J',
  'Lewis, C. S', 'Lewis, Clive Staples', 'Blyton, Enid', 'Saint-Exupéry', 'Kipling, Rudyard', 'Buchan, John',
  'Wells, H. G', 'Wells, Herbert George', 'Burroughs, Edgar Rice', 'Sayers, Dorothy', 'Chesterton, G', 'London, Jack',
  'Lofting, Hugh', 'Grahame, Kenneth', 'Travers, P', 'Thurber, James', 'Fleming, Ian', 'Heinlein, Robert', 'Asimov, Isaac',
  'Bradbury, Ray', 'Wyndham, John', 'Forester, C', 'du Maurier, Daphne', 'Lawrence, D. H', 'Mansfield, Katherine',
  // ⑮ 20세기 청소년·모험·추리·SF·유머 보강
  'Ransome, Arthur', 'Leacock, Stephen', 'Sapper', 'McNeile, H', 'Wallace, Edgar', 'Freeman, R. Austin',
  'Bramah, Ernest', 'Oppenheim, E', 'Sabatini, Rafael', 'Haggard, H', 'Doyle, Arthur Conan', 'Mason, A. E. W',
  'Stevenson, Burton', 'Rinehart, Mary Roberts', 'Biggers, Earl Derr', 'Van Dine, S', 'Wright, Willard Huntington',
  'Bailey, H. C', 'Crofts, Freeman Wills', 'Berkeley, Anthony', 'Cox, Anthony Berkeley', 'Allingham, Margery',
  'Tey, Josephine', 'Mackintosh, Elizabeth', 'Innes, Michael', 'Stewart, John Innes', 'Kuttner, Henry', 'Smith, E. E',
  'Smith, Edward Elmer', 'Leinster, Murray', 'Jenkins, William Fitzgerald', 'Williamson, Jack', 'Hamilton, Edmond',
  'Brackett, Leigh', 'Norton, Andre', 'Piper, H. Beam', 'Kornbluth, C', 'Simak, Clifford', 'Russell, Eric Frank',
  'Stapledon, Olaf', 'Merritt, A', 'Benson, E. F', 'Jerome, Jerome K', 'Saki', 'Munro, H. H', 'Leacock',
  'Nesbit, E', 'Burnett, Frances Hodgson', 'Porter, Eleanor', 'Webster, Jean', 'Alcott, Louisa', 'Henty, G',
  'Brazil, Angela', 'Dixon, Franklin', 'Keene, Carolyn', 'Appleton, Victor', 'Seton, Ernest Thompson',
  'Roberts, Charles G. D', 'Connor, Ralph', 'Gordon, Charles William', 'de la Roche, Mazo', 'Leblanc, Maurice',
  'Orczy, Emmuska', 'Hope, Anthony', 'Rohmer, Sax', 'Household, Geoffrey', 'Ambler, Eric', 'Shute, Nevil',
]
const isPriority = (a) => !!a && PRIORITY.some((p) => a.startsWith(p))
const isPeriodical = (t) => /\b(magazine|vol\.?\s*[ivxlc\d]+|no\.\s*\d+|weekly|monthly|quarterly|annual)\b/i.test(t)

let last = 0
let blocked = 0
const throttledGet = async (url, opts = {}) => {
  const wait = last + INTERVAL - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 30_000)
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Vocaflow-Curator/1.0 (https://vocaflow.app)', Accept: opts.accept ?? 'text/html' },
      signal: ctl.signal,
    })
    const text = await res.text()
    if (res.status === 429 || res.status === 503) {
      blocked++
      if (blocked >= 3) throw Object.assign(new Error(`blocked x3 (HTTP ${res.status}) ${url}`), { fatal: true })
      const back = 60_000 * 2 ** (blocked - 1)
      console.warn(`HTTP ${res.status} — back off ${back / 1000}s (${blocked}/3)`)
      await new Promise((r) => setTimeout(r, back))
      return throttledGet(url, opts)
    }
    return { status: res.status, text, headers: {} }
  } finally {
    clearTimeout(t)
  }
}

// 1) 목록
const first = await fetchFadedPageList(0, 9228, throttledGet)
const total = parseFadedPageTotal(first) ?? 9300
const entries = parseFadedPageList(first)
for (let r = FADED_PAGE_PAGE_SIZE; r < total; r += FADED_PAGE_PAGE_SIZE) {
  entries.push(...parseFadedPageList(await fetchFadedPageList(r, total, throttledGet)))
}
console.log(`list: ${entries.length}/${total}`)

// 2) 상세 대상
const priority = entries.filter((e) => isPriority(e.author_sort))
const rest = entries
  .filter((e) => !isPriority(e.author_sort) && !isPeriodical(e.title) && (e.published_year ?? 0) >= 1900)
  .sort((a, b) => (a.pid < b.pid ? 1 : -1))
const targets = [...priority, ...rest].slice(0, Math.max(DETAILS, priority.length))
console.log(`detail targets: ${targets.length} (priority ${priority.length})`)

mkdirSync(dirname(CACHE), { recursive: true })
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {}
let fetched = 0
let failed = 0
for (const e of targets) {
  if (cache[e.pid]) continue
  try {
    cache[e.pid] = await fetchFadedPageDetail(e.pid, throttledGet)
    fetched++
  } catch (err) {
    if (err.fatal) {
      writeFileSync(CACHE, JSON.stringify(cache))
      console.error(`STOP: ${err.message} — cache saved (${Object.keys(cache).length})`)
      process.exit(2)
    }
    failed++
    console.warn(`detail ${e.pid}: ${err.message}`)
  }
  if (fetched % 50 === 0 && fetched) {
    writeFileSync(CACHE, JSON.stringify(cache))
    console.log(`  details fetched ${fetched} · failed ${failed}`)
  }
}
writeFileSync(CACHE, JSON.stringify(cache))

// 3) 행
const rows = rankFadedPageRows(entries.map((e) => fadedPageToRow(e, cache[e.pid] ?? null, today)))
for (const r of rows) if (isPriority(r.curation_meta.faded_page_author_sort)) r.curation_meta.faded_page_priority_author = true
mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
const detailed = rows.filter((r) => r.curation_meta.harvest.scopes.includes('faded_page:detail'))
writeFileSync(OUT_DETAILED, detailed.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(`detailed ${detailed.length} rows → ${OUT_DETAILED}`)
console.log(`wrote ${rows.length} rows → ${OUT} (details new ${fetched} · failed ${failed})`)
