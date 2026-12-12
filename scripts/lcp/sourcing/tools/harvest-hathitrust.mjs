// scripts/lcp/sourcing/tools/harvest-hathitrust.mjs
//
// HathiTrust 1931–1963 미국 발행 영어 단행본 중 저작권 검토로 공개(pd/pdus · 사유 nrn/ncn/cdpp 등) 판정된
// 소설·청소년·SF·추리·모험·전기 작품 목록 → runs/catalog/hathitrust.jsonl
//
//   실행: node scripts/lcp/sourcing/tools/harvest-hathitrust.mjs [--stage all|scan|bib|body|write] [--top 2000] [--body-max 400]
//
// 단계(중간 결과는 runs/catalog/tmp-hathitrust/ 에 두고 재실행 시 이어 간다):
//   scan  — 월간 hathifile(hathi_full_*.txt.gz)을 tmp 에 받아 스트리밍 필터 → candidates.json
//           (같은 OCLC 의 전체 권 수 = 인기 신호를 위해 같은 파일을 한 번 더 훑는다)
//   bib   — Bibliographic API(full, 20건 묶음)로 MARC 050(LCC)·650/655(subject)·100(저자 생몰) 조회 → bib.json
//   body  — 상위부터 gutendex(제목+저자) → Internet Archive advancedsearch(공개 열람본) 순으로 본문 경로 조회 → body.json
//   write — 작품 단위 묶기·인기순 정렬·행 생성
// 본문(page) 다운로드 없음 · DB 쓰기 없음 · 요청 간격 ≥1.1초 · UA VocaflowCatalog/1.0 (research).
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs'
import { createGunzip } from 'node:zlib'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hathitrustRightsMeta } from './hathitrust-policy.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const CAT = resolve(here, '../runs/catalog')
const TMP = resolve(CAT, 'tmp-hathitrust')
const OUT = resolve(CAT, 'hathitrust.jsonl')
mkdirSync(TMP, { recursive: true })
const UA = 'VocaflowCatalog/1.0 (research)'
const argv = process.argv
const opt = (k, d) => {
  const i = argv.indexOf(k)
  return i > 0 ? argv[i + 1] : d
}
const STAGE = opt('--stage', 'all')
const TOP = Number(opt('--top', 2000))
const BODY_MAX = Number(opt('--body-max', 400))
const today = new Date().toISOString().slice(0, 10)
const log = (...a) => process.stderr.write(a.join(' ') + '\n')

let last = 0
async function get(url, { json = false } = {}) {
  const wait = last + 1100 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 60_000)
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctl.signal })
    const text = await res.text()
    if (!json) return { status: res.status, text }
    try {
      return { status: res.status, data: JSON.parse(text) }
    } catch {
      return { status: res.status === 200 ? -1 : res.status, data: null }
    }
  } catch (e) {
    return { status: 0, text: String(e), data: null }
  } finally {
    clearTimeout(t)
  }
}
const loadJ = (f, d) => (existsSync(resolve(TMP, f)) ? JSON.parse(readFileSync(resolve(TMP, f), 'utf8')) : d)
const saveJ = (f, v) => writeFileSync(resolve(TMP, f), JSON.stringify(v))

// hathifile 열(공식 hathifiles_description)
const COL = { htid: 0, access: 1, rights: 2, bib: 3, desc: 4, oclc: 7, title: 11, imprint: 12, reason: 13, gov: 15, year: 16, place: 17, lang: 18, fmt: 19, digitizer: 23, author: 25 }
// 저작권 검토 결과 사유만(bib·exp 등 서지 자동 판정 제외)
const REVIEW_REASONS = new Set(['ren', 'nrn', 'ncn', 'cdpp', 'crms', 'ipma', 'unp'])
const REASON_LABEL = {
  ren: 'renewal research — no renewal found (갱신 없음, pd 판정)',
  nrn: 'no renewal (갱신 없음)',
  ncn: 'no copyright notice (표시 없음)',
  cdpp: 'copyright date/place information not in bibliographic record',
  crms: 'CRMS review',
  ipma: 'in-print market analysis',
  unp: 'unpublished',
}

async function ensureHathifile() {
  const list = await get('https://www.hathitrust.org/files/hathifiles/hathi_file_list.json', { json: true })
  const full = (list.data || []).filter((x) => x.full).sort((a, b) => a.filename.localeCompare(b.filename)).pop()
  if (!full) throw new Error('hathi_file_list.json 에서 full 파일을 찾지 못함')
  const dest = resolve(TMP, full.filename)
  if (existsSync(dest) && statSync(dest).size === full.size) return { dest, name: full.filename }
  log(`[download] ${full.url} (${(full.size / 1e9).toFixed(2)} GB)`)
  const res = await fetch(full.url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`hathifile HTTP ${res.status}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest))
  return { dest, name: full.filename }
}
function lines(file) {
  return createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity })
}

async function scan() {
  const { dest, name } = await ensureHathifile()
  const cands = {} // bib key → record
  const reasons = {}
  let n = 0
  for await (const line of lines(dest)) {
    if (++n % 2_000_000 === 0) log(`[scan1] ${n}`)
    const c = line.split('\t')
    if (c[COL.fmt] !== 'BK' || c[COL.lang] !== 'eng' || c[COL.gov] !== '0') continue
    if (c[COL.rights] !== 'pd' && c[COL.rights] !== 'pdus') continue
    const y = Number(c[COL.year])
    if (!(y >= 1931 && y <= 1963)) continue
    const reason = c[COL.reason]
    reasons[reason] = (reasons[reason] || 0) + 1
    if (!REVIEW_REASONS.has(reason)) continue
    const k = c[COL.bib]
    const r = (cands[k] ||= {
      bib: k,
      htids: [],
      oclcs: (c[COL.oclc] || '').split(',').filter(Boolean),
      title: c[COL.title],
      imprint: c[COL.imprint],
      author: c[COL.author],
      year: y,
      place: c[COL.place].trim(),
      rights: c[COL.rights],
      reasons: [],
      digitizers: [],
    })
    r.htids.push(c[COL.htid])
    if (!r.reasons.includes(reason)) r.reasons.push(reason)
    if (!r.digitizers.includes(c[COL.digitizer])) r.digitizers.push(c[COL.digitizer])
  }
  const oclcSet = new Set(Object.values(cands).flatMap((r) => r.oclcs))
  const oclcVols = {}
  n = 0
  for await (const line of lines(dest)) {
    if (++n % 2_000_000 === 0) log(`[scan2] ${n}`)
    const c = line.split('\t')
    for (const o of (c[COL.oclc] || '').split(',')) if (oclcSet.has(o)) oclcVols[o] = (oclcVols[o] || 0) + 1
  }
  for (const r of Object.values(cands)) r.oclc_volumes = Math.max(0, ...r.oclcs.map((o) => oclcVols[o] || 0))
  saveJ('candidates.json', { hathifile: name, total_lines: n, reasons_pd_1931_1963: reasons, cands })
  log(`[scan] 후보 레코드 ${Object.keys(cands).length} · 사유 분포 ${JSON.stringify(reasons)}`)
}

// --- MARC-XML 최소 파서 ---
function marcFields(xml) {
  const out = []
  const re = /<datafield[^>]*tag="(\d{3})"[^>]*>([\s\S]*?)<\/datafield>/g
  let m
  while ((m = re.exec(xml))) {
    const subs = {}
    const sr = /<subfield code="(\w)">([\s\S]*?)<\/subfield>/g
    let s
    while ((s = sr.exec(m[2]))) (subs[s[1]] ||= []).push(decode(s[2]))
    out.push({ tag: m[1], subs })
  }
  return out
}
function decode(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d))
}

async function bib() {
  const { cands } = loadJ('candidates.json', {})
  const done = loadJ('bib.json', {})
  const BIB_MAX = Number(opt('--bib-max', 40000))
  const keys = Object.keys(cands)
    .sort((a, b) => cands[b].oclc_volumes - cands[a].oclc_volumes || cands[b].htids.length - cands[a].htids.length)
    .slice(0, BIB_MAX)
    .filter((k) => !(k in done))
  // 공식 Bibliographic API는 소량 조회용이다. 대량 OCLC 레코드 조회 허락을 추정하지 않는다.
  if (keys.length > 20) throw new Error('Bibliographic API 대량 조회 중단 — Hathifiles/OAI 사용 또는 제공기관 허락 필요(기존 캐시만 사용 가능)')
  log(`[bib] 남은 ${keys.length}`)
  for (let i = 0; i < keys.length; i += 20) {
    const chunk = keys.slice(i, i + 20)
    const q = chunk.map((k) => `recordnumber:${k}`).join('|')
    const res = await get(`https://catalog.hathitrust.org/api/volumes/full/json/${q}`, { json: true })
    if (res.status !== 200 || !res.data) {
      log(`[bib] HTTP ${res.status} at ${i} — 중단(이어서 재실행 가능)`)
      break
    }
    for (const k of chunk) {
      const rec = res.data[`recordnumber:${k}`]
      const xml = rec && rec.records && rec.records[k] && rec.records[k]['marc-xml']
      if (!xml) {
        done[k] = null
        continue
      }
      const f = marcFields(xml)
      const pick = (tag) => f.filter((x) => x.tag === tag)
      const lcc = [...pick('050'), ...pick('090')].map((x) => (x.subs.a || [])[0]).filter(Boolean)
      const subjects = [...pick('650'), ...pick('651'), ...pick('600'), ...pick('655')].map((x) =>
        Object.entries(x.subs)
          .filter(([c]) => /[avxyz]/.test(c))
          .flatMap(([, v]) => v)
          .join(' -- ')
          .replace(/\.$/, ''),
      )
      const a100 = pick('100')[0]
      const summary = (pick('520')[0]?.subs.a || [])[0] || null
      done[k] = {
        lcc,
        subjects,
        author_name: a100 ? (a100.subs.a || [])[0] : null,
        author_dates: a100 ? (a100.subs.d || [])[0] || null : null,
        summary,
      }
    }
    if ((i / 20) % 25 === 0) {
      saveJ('bib.json', done)
      log(`[bib] ${i + chunk.length}/${keys.length}`)
    }
  }
  saveJ('bib.json', done)
}

// --- 분류 ---
const GENRE_RULES = [
  ['Science Fiction', /science fiction|space flight|interplanetary|robots|outer space|life on other planets/i],
  ['Mystery', /detective|mystery|crime|murder|spy stories|suspense/i],
  ['Adventure', /adventure|sea stories|western stories|frontier|pirates|war stories|survival|explorers/i],
  ['Juvenile', /juvenile/i],
  ['Biography', /biography|autobiography|diaries|correspondence|memoir/i],
  ['Fiction', /fiction|novel|short stories|stories/i],
]
function classify(c, b) {
  const subj = (b?.subjects || []).join(' | ')
  const lcc = (b?.lcc || [])[0] || ''
  const cls = lcc.replace(/\s+/g, '').toUpperCase()
  const base = { lcc: lcc || null, subjects: b?.subjects || [] }
  const personal = !!(b?.author_name || '').match(/,/) && !/united states|society|library|association|university|company|dept./i.test(b?.author_name || '')
  const noise = /dictionar|index|bibliograph|catalog|directory|registers|genealog|history and criticism|criticism|study and teaching|textbooks|readers|law|trials|congresses|periodicals|regimental|campaigns|statistics/i
  const fictiony = /fiction/i.test(subj) || /^PZ/.test(cls) || (/^PS\d/.test(cls) && /\bnovel\b|\bstories\b|\ba tale\b|\ba romance\b/i.test(c.title))
  const juvPZ = /^PZ(?:[5-9]|\d{2})/.test(cls) // PZ3·PZ4 = 일반 소설(구 LC), PZ5+ = 아동
  if (fictiony && !/poetry|poems|drama|history and criticism|technique|handbook|manuals/i.test(subj) && !/history of the|the novel in|\bnovel in\b|meaning of fiction|handbook/i.test(c.title)) {
    for (const [g, re] of GENRE_RULES) if (g !== 'Biography' && re.test(subj)) {
      if (g === 'Juvenile' && !/juvenile fiction/i.test(subj) && !juvPZ) continue
      return { ...base, genre: g }
    }
    if (juvPZ) return { ...base, genre: 'Juvenile' }
    return { ...base, genre: 'Fiction' }
  }
  if (/biography|autobiography|memoir/i.test(subj) && personal && !noise.test(subj) && !noise.test(c.title) && !/letters|papers|works|history|story of (the )?[A-Z]|\bseries\b/i.test(c.title) && !/-- History|description and travel/i.test(subj) && c.htids.length <= 3)
    return { ...base, genre: 'Biography' }
  return { ...base, genre: null }
}
const ADULT = /erotic|sex(ual)? (fiction|behavior)|pornograph|sadism|lesbian fiction|gay fiction/i

function parseDates(s) {
  if (!s) return [null, null]
  const m = s.match(/(\d{4})\??\s*-\s*(\d{4})?/)
  if (m) return [Number(m[1]), m[2] ? Number(m[2]) : null]
  const b = s.match(/b\.\s*(\d{4})/)
  return [b ? Number(b[1]) : null, null]
}
function cleanAuthor(a) {
  if (!a) return null
  const name = a.replace(/,?\s*\d{4}\??-?(\d{4})?\.?$/, '').replace(/[,.\s]+$/, '').trim()
  const m = name.match(/^([^,]+),\s*([^,(]+)/)
  return m ? `${m[2].trim()} ${m[1].trim()}` : name
}
const normTitle = (t) =>
  t
    .split(/\s[/:]\s?|\s\/|;/)[0]
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

function works() {
  const { cands } = loadJ('candidates.json', {})
  const bibs = loadJ('bib.json', {})
  const stats = { noBib: 0, notGenre: 0, adult: 0 }
  const by = new Map()
  for (const c of Object.values(cands)) {
    const b = bibs[c.bib]
    if (b === undefined || b === null) {
      stats.noBib++
      continue
    }
    const cl = classify(c, b)
    if (!cl.genre) {
      stats.notGenre++
      continue
    }
    if (ADULT.test(cl.subjects.join(' '))) {
      stats.adult++
      continue
    }
    const [ab, ad] = parseDates(b.author_dates)
    if ((ad != null && ad < 1931) || (ab != null && ab < 1850)) {
      stats.oldAuthor = (stats.oldAuthor || 0) + 1
      continue
    }
    const author = cleanAuthor(b.author_name || c.author)
    const key = `${normTitle(c.title)}|${(author || '').toLowerCase()}`
    const w = by.get(key)
    if (w) {
      w.records.push(c)
      w.score += c.htids.length
      w.oclc_volumes = Math.max(w.oclc_volumes, c.oclc_volumes)
      if (c.year < w.c.year) w.c = c
    } else by.set(key, { key, c, b, cl, author, records: [c], score: c.htids.length, oclc_volumes: c.oclc_volumes })
  }
  const list = [...by.values()].sort((x, y) => y.oclc_volumes - x.oclc_volumes || y.score - x.score || x.c.title.localeCompare(y.c.title))
  return { list, stats }
}

async function body() {
  const { list } = works()
  const done = loadJ('body.json', {})
  let q = 0
  for (const w of list.slice(0, TOP)) {
    if (w.key in done) continue
    if (q >= BODY_MAX) break
    q++
    const t = normTitle(w.c.title)
    const last = (w.author || '').split(' ').pop() || ''
    let found = null
    const g = await get(`https://gutendex.com/books/?search=${encodeURIComponent(`${t} ${last}`.trim())}`, { json: true })
    const hit = (g.data?.results || []).find((r) => normTitle(r.title) === t || normTitle(r.title).startsWith(t))
    if (hit) found = { source: 'gutenberg', id: String(hit.id), url: `https://www.gutenberg.org/ebooks/${hit.id}` }
    if (!found) {
      const ia = await get(
        `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`title:("${t}") AND creator:(${last || '*'}) AND mediatype:texts AND NOT access-restricted-item:true`)}&fl[]=identifier&fl[]=title&rows=5&output=json`,
        { json: true },
      )
      const d = (ia.data?.response?.docs || []).find((x) => normTitle(String(x.title || '')).startsWith(t))
      if (d) found = { source: 'internet_archive', id: d.identifier, url: `https://archive.org/details/${d.identifier}` }
      if (ia.status !== 200) {
        log(`[body] IA HTTP ${ia.status}`)
        continue // 미확인은 기록하지 않음(키 생략)
      }
    }
    if (g.status !== 200 && !found) continue
    done[w.key] = found
    if (q % 25 === 0) {
      saveJ('body.json', done)
      log(`[body] ${q}`)
    }
  }
  saveJ('body.json', done)
}

function write() {
  const meta = loadJ('candidates.json', {})
  const bodies = loadJ('body.json', {})
  const { list, stats } = works()
  const top = list.slice(0, TOP)
  const rows = top.map((w, i) => {
    const c = w.c
    const [by, dy] = parseDates(w.b.author_dates || (c.author.match(/\d{4}\??-\d{0,4}/) || [null])[0])
    const reasons = [...new Set(w.records.flatMap((r) => r.reasons))]
    const rightsSet = [...new Set(w.records.map((r) => r.rights))]
    const htid = c.htids[0]
    const url = `https://catalog.hathitrust.org/Record/${c.bib}`
    const license = `Public domain (US, HathiTrust rights ${rightsSet.join('/')} · reason ${reasons.join('/')})`
    const cm = {
      license,
      license_url: 'https://www.hathitrust.org/the-collection/preservation/rights-database/',
      license_evidence: `hathifile ${meta.hathifile}: rights=${rightsSet.join('/')} reason=${reasons.join('/')} (${reasons.map((r) => REASON_LABEL[r]).join('; ')}) · htid ${w.records.flatMap((r) => r.htids).slice(0, 5).join(', ')}`,
      attribution_text: `"${c.title.replace(/\s*\/.*$/, '')}" by ${w.author || 'unknown'}, HathiTrust Digital Library, ${url}, public domain in the US (rights ${rightsSet.join('/')}, reason ${reasons.join('/')})`,
      content_type: 'book',
      edition_published_year: c.year,
      images_excluded: true,
      hathitrust: {
        bib_key: c.bib,
        htids: w.records.flatMap((r) => r.htids),
        oclc: c.oclcs,
        imprint: c.imprint,
        pub_place_code: c.place,
        rights: rightsSet,
        reason_codes: reasons,
        lcc: w.cl.lcc,
        digitizers: [...new Set(w.records.flatMap((r) => r.digitizers))],
      },
      harvest: {
        signals: { oclc_volumes_in_hathitrust: w.oclc_volumes, pd_volumes: w.score, records: w.records.length },
        scopes: ['hathitrust:pd-review-1931-1963-us-eng-bk'],
        harvested_at: today,
      },
    }
    Object.assign(cm, hathitrustRightsMeta({ place: c.place, rights: rightsSet, reasons }))
    // 검색 미실행과 검색했으나 못 찾은 상태를 구분한다. 본문은 받지 않는다.
    cm.body_source = bodies[w.key] ?? null
    cm.body_lookup = w.key in bodies ? 'checked' : 'unchecked'
    return {
      source: 'hathitrust',
      source_id: c.bib,
      title: c.title.replace(/\s*\/\s*[^/]*$/, '').replace(/[ .:;]+$/, ''),
      author: w.author,
      author_birth_year: by,
      author_death_year: dy,
      language: 'en',
      genre: w.cl.genre,
      subjects: w.cl.subjects.slice(0, 8),
      popularity_rank: i + 1,
      cover_url: null,
      source_url: url,
      published_year: c.year,
      word_count: null,
      description: w.b.summary ? w.b.summary.slice(0, 300) : null,
      est_v_level: null,
      curation_meta: cm,
    }
  })
  writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''))
  const cnt = (f) => rows.filter(f).length
  const dist = (f) => rows.reduce((m, r) => ((m[f(r)] = (m[f(r)] || 0) + 1), m), {})
  console.log(
    JSON.stringify(
      {
        out: OUT,
        hathifile: meta.hathifile,
        reasons_pd_1931_1963: meta.reasons_pd_1931_1963,
        candidate_records: Object.keys(meta.cands).length,
        works_total: list.length,
        rows: rows.length,
        excluded: stats,
        license: dist((r) => r.curation_meta.license),
        genre: dist((r) => r.genre),
        origin_US: cnt((r) => r.curation_meta.origin_country === 'US'),
        hold: cnt((r) => r.curation_meta.rights_hold_reason),
        body_checked: cnt((r) => r.curation_meta.body_lookup === 'checked'),
        body_found: dist((r) => ('body_source' in r.curation_meta ? (r.curation_meta.body_source?.source ?? 'null') : 'unchecked')),
      },
      null,
      2,
    ),
  )
}

function cleanup() {
  if (dirname(TMP) !== CAT || !TMP.endsWith('tmp-hathitrust')) throw new Error('cleanup 경로가 수확 임시 폴더 밖임')
  rmSync(TMP, { recursive: true, force: true })
}

if (STAGE === 'scan' || STAGE === 'all') await scan()
if (STAGE === 'bib' || STAGE === 'all') await bib()
if (STAGE === 'body' || STAGE === 'all') await body()
if (STAGE === 'write' || STAGE === 'all') write()
if (STAGE === 'cleanup' || argv.includes('--cleanup')) cleanup()
