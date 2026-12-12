// scripts/lcp/sourcing/tools/harvest-pga-rgl.mjs
//
// Project Gutenberg Australia(gutenberg_au) + Roy Glashan's Library(roy_glashan) 카탈로그 수확
//   실행: node scripts/lcp/sourcing/tools/harvest-pga-rgl.mjs [--pga 700] [--rgl 700]
//   → runs/catalog/gutenberg_au.jsonl · runs/catalog/roy_glashan.jsonl
// 목록·메타데이터만(본문 받지 않음) · DB 쓰기 없음 · 요청 간격 ≥1.1초 · robots.txt 허용 경로만.
//   PGA: plusfifty-a-m/n-z(저자 머리말 생몰년 + 작품 목록) · birthdeath.html(머리말에 연도 없을 때)
//        crime-mystery.html · sfproject.html(장르 적합 저자 → 순서 기준)
//   RGL: freeread.com.au 는 다른 사이트로 바뀌었다 → PGA 첫 화면이 가리키는 새 위치 freeread.de/@RGLibrary
//        authors.html(저자·생몰년) → 저자 페이지(작품 표) · scifi.html(SF 서가 → 장르)
// 사이트의 「호주 PD」 진술은 그대로 판정하지 않는다 — 라이선스 문구와 생몰년만 담고 판정은 rights 단계.
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const OUTDIR = resolve(here, '../runs/catalog')
const arg = (k, d) => {
  const i = process.argv.indexOf(k)
  return i > 0 ? Number(process.argv[i + 1]) : d
}
const PGA_MAX = arg('--pga', 700)
const RGL_MAX = arg('--rgl', 700)
const today = new Date().toISOString().slice(0, 10)
const UA = 'VocaflowCatalog/1.0 (research)'

let last = 0
async function get(url) {
  const wait = last + 1100 - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  last = Date.now()
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), 60_000)
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: ctl.signal })
    const buf = Buffer.from(await res.arrayBuffer())
    return { status: res.status, text: buf.toString('latin1') }
  } finally {
    clearTimeout(t)
  }
}

const ENT = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', mdash: '—', ndash: '–', eacute: 'é', egrave: 'è', uuml: 'ü', ouml: 'ö', auml: 'ä' }
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
const strip = (s) => decode(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()

// 「Earl Derr BIGGERS」→「Earl Derr Biggers」
const titleCaseName = (n) =>
  n
    .split(/\s+/)
    .map((w) => (/^[A-Z][A-Z'\-]+$/.test(w) && w.length > 1 ? w[0] + w.slice(1).toLowerCase().replace(/(['\-])([a-z])/g, (_, p, c) => p + c.toUpperCase()).replace(/^mc([a-z])/i, (_, c) => 'c' + c.toUpperCase()) : w))
    .join(' ')
    .replace(/\bMc([a-z])/g, (_, c) => 'Mc' + c.toUpperCase())
// 「Abbott, Edwin A.」→「Edwin A. Abbott」
const flipName = (n) => {
  const m = n.match(/^([^,]+),\s*(.+)$/)
  return (m ? `${m[2]} ${m[1]}` : n).replace(/\s+/g, ' ').trim()
}
// 「(1884-1933)」「(c1833 - c1910)」「(1872 - 19??)」 → 확정된 4자리만
const parseYears = (s) => {
  const m = s && s.match(/\(?\s*c?\.?\s*(\d{4}|\d{2}\?\?)?\s*[-–]\s*c?\.?\s*(\d{4}|\d{2}\?\?)?\s*\)?/)
  const y = (v) => (v && /^\d{4}$/.test(v) ? Number(v) : null)
  return m ? { birth: y(m[1]), death: y(m[2]) } : { birth: null, death: null }
}
const nameKey = (n) => {
  const p = n.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean)
  return p.length ? `${p[p.length - 1]}|${p[0][0]}` : ''
}
const isPeriodical = (t) => /\b(magazine|astounding stories|weird tales|vol\.?\s*[ivxlc\d]+|no\.\s*\d+|weekly|monthly|quarterly)\b/i.test(t)
const NONFIC = /\b(history|dictionary|journal of|journals|letters|diary|essays|poems|verse|ballads|sermons|biography|autobiography|memoirs|cookery|handbook|travels in|voyage|expedition|report|lectures)\b/i

function row(source, o) {
  return {
    source,
    source_id: o.id,
    title: o.title,
    author: o.author,
    author_birth_year: o.birth,
    author_death_year: o.death,
    language: 'en',
    genre: o.genre,
    subjects: o.subjects,
    popularity_rank: o.rank,
    cover_url: null,
    source_url: o.url,
    published_year: o.year,
    word_count: null,
    description: null,
    est_v_level: null,
    curation_meta: {
      license: o.license,
      license_url: o.license_url,
      license_evidence: o.license_evidence,
      attribution_text: `"${o.title}" by ${o.author}, ${o.site}, ${o.url}, ${o.license} (${o.license_url})`,
      content_type: o.content_type,
      ...(o.year ? { first_published_year: o.year } : {}),
      images_excluded: true,
      ...(o.death == null ? { author_dates_note: 'author death year not stated on site' } : {}),
      harvest: { signals: o.signals, scopes: o.scopes, harvested_at: today },
      ...(o.extra ?? {}),
    },
  }
}

// ---------------- PGA ----------------
async function harvestPga() {
  const base = 'https://gutenberg.net.au'
  const pages = {}
  for (const p of ['plusfifty-a-m.html', 'plusfifty-n-z.html', 'birthdeath.html', 'crime-mystery.html', 'sfproject.html']) {
    const r = await get(`${base}/${p}`)
    if (r.status !== 200) throw new Error(`PGA ${p} ${r.status}`)
    pages[p] = r.text
  }
  // birthdeath: 「Surname, Given (b-d)」
  const bd = new Map()
  const pre = pages['birthdeath.html'].match(/<pre>([\s\S]*?)<\/pre>/i)?.[1] ?? ''
  for (const line of decode(pre).split(/\r?\n/)) {
    const m = line.match(/^(.+?)\s*\(([^)]*)\)\s*$/)
    if (!m) continue
    const k = nameKey(flipName(m[1]))
    if (k && !bd.has(k)) bd.set(k, parseYears(`(${m[2]})`))
  }
  // 장르 저자: crime 「<b>Earl Derr BIGGERS (..)</b>」 · sf 「<B>Dawe, Carlton</B>」
  const crime = new Set()
  for (const m of pages['crime-mystery.html'].matchAll(/<b>([^<]+)<\/b>/gi)) {
    const n = strip(m[1]).replace(/\(.*$/, '').trim()
    if (/[A-Z]{2,}/.test(n)) crime.add(nameKey(titleCaseName(n)))
  }
  const sf = new Set()
  for (const m of pages['sfproject.html'].matchAll(/<b>([^<,]+,[^<]+)<\/b>/gi)) sf.add(nameKey(flipName(strip(m[1]))))

  const items = []
  for (const p of ['plusfifty-a-m.html', 'plusfifty-n-z.html']) {
    const html = pages[p]
    // 저자 머리말 위치
    const heads = [...html.matchAll(/<a name="([^"]+)"[^>]*><\/a>\s*<b>([^<]+)<\/b>/gi)].map((m) => ({ idx: m.index, anchor: m[1], raw: strip(m[2]) }))
    for (let i = 0; i < heads.length; i++) {
      const h = heads[i]
      const seg = html.slice(h.idx, heads[i + 1]?.idx ?? html.length)
      const nm = h.raw.replace(/\(.*$/, '').replace(/\[.*$/, '').trim()
      if (!/[A-Z]{2,}/.test(nm) || /\bVarious\b|\bANONYMOUS\b/i.test(nm)) continue
      const author = titleCaseName(nm)
      let { birth, death } = parseYears(h.raw.match(/\(([^)]*\d[^)]*)\)/)?.[0] ?? '')
      let datesFrom = birth || death ? 'plusfifty author heading' : null
      const k = nameKey(author)
      if (!datesFrom && bd.has(k)) {
        ;({ birth, death } = bd.get(k))
        datesFrom = 'birthdeath.html'
      }
      for (const li of seg.matchAll(/<li>([\s\S]*?)<\/li>/gi)) {
        const inner = li[1]
        const href = inner.match(/href="((?:https?:\/\/gutenberg\.net\.au)?\/ebooks[^"]*?\/([a-z0-9]+?)h?\.(?:html|txt))"/i)
        if (!href) continue
        const text = strip(inner.split(/--\s*<a/i)[0])
        if (!text) continue
        const ym = text.match(/\((\d{4})\)\s*$/)
        const title = text.replace(/\s*\((\d{4})\)\s*$/, '').replace(/\s*\[[^\]]*\]\s*$/, '').replace(/^\d+\.\s+/, '').trim()
        const id = href[2].replace(/h$/, '')
        const htmlUrl = href[1].startsWith('http') ? href[1] : base + href[1]
        items.push({ id, title, author, birth, death, datesFrom, year: ym && Number(ym[1]) < 1965 ? Number(ym[1]) : null, url: htmlUrl, anchor: h.anchor, page: p, isCrime: crime.has(k), isSf: sf.has(k) })
      }
    }
  }
  // 같은 id 중복 제거
  const seen = new Set()
  const uniq = items.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)))
  const tier = (x) => (x.isCrime || x.isSf ? 0 : 1) * 4 + (NONFIC.test(x.title) ? 2 : 0) + ((x.year ?? 1900) >= 1900 ? 0 : 1)
  uniq.sort((a, b) => tier(a) - tier(b) || (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title))
  const picked = uniq.filter((x) => !isPeriodical(x.title)).slice(0, PGA_MAX)
  return {
    total: uniq.length,
    periodical: uniq.filter((x) => isPeriodical(x.title)).length,
    rows: picked.map((x, i) =>
      row('gutenberg_au', {
        id: x.id,
        title: x.title,
        author: x.author,
        birth: x.birth,
        death: x.death,
        genre: x.isCrime ? 'crime_mystery' : x.isSf ? 'science_fiction' : 'fiction',
        subjects: [x.isCrime ? 'Crime and Mystery' : null, x.isSf ? 'Science Fiction' : null].filter(Boolean),
        rank: i + 1,
        url: `${x.url.replace(/\.txt$/, 'h.html').replace(/hh\.html$/, 'h.html')}`,
        year: x.year,
        site: 'Project Gutenberg Australia',
        license: 'Public domain in Australia (site statement)',
        license_url: 'https://gutenberg.net.au/licence.html',
        license_evidence:
          'gutenberg.net.au/licence.html: "Most Project Gutenberg Australia eBooks are confirmed through our copyright research as being in the public domain in the Australia"; home meta: "authors who died before 1955". Site-level statement, not per item; author dates from ' +
          (x.datesFrom ?? 'not found on site'),
        content_type: /\b(stories|tales)\b/i.test(x.title) ? 'short_story' : 'book',
        signals: { order: 'genre-fit: author on PGA crime-mystery/sfproject page first, then fiction-like titles, 1900+, newer first', on_crime_page: x.isCrime, on_sf_page: x.isSf, author_dates_source: x.datesFrom },
        scopes: [`gutenberg_au:${x.page.replace('.html', '')}`, ...(x.isCrime ? ['gutenberg_au:crime-mystery'] : []), ...(x.isSf ? ['gutenberg_au:sfproject'] : [])],
      }),
    ),
  }
}

// ---------------- RGL ----------------
async function harvestRgl() {
  const base = 'https://freeread.de/@RGLibrary'
  const ra = await get(`${base}/authors.html`)
  if (ra.status !== 200) throw new Error(`RGL authors ${ra.status}`)
  const authors = [...ra.text.matchAll(/<td><a href="([^"]+\.html)">\s*([\s\S]*?)<\/a><\/td>\s*<td>([^<]*)<\/td>/gi)].map((m) => ({
    href: m[1],
    name: flipName(strip(m[2])),
    ...parseYears(`(${m[3]})`),
    rawDates: m[3].trim(),
  }))
  const rs = await get(`${base}/scifi.html`)
  const sfPaths = new Set()
  if (rs.status === 200) for (const m of rs.text.matchAll(/href="([^"]+\.html)">HTML1/gi)) sfPaths.add(m[1])
  const sfAuthors = new Set([...sfPaths].map((p) => p.split('/')[0]))
  // 장르 적합 저자(SF 서가) 먼저 · 이어 생몰년이 있는 저자
  authors.sort((a, b) => (sfAuthors.has(b.href.split('/')[0]) ? 1 : 0) - (sfAuthors.has(a.href.split('/')[0]) ? 1 : 0))
  const items = []
  let pagesFetched = 0
  let pageFail = 0
  for (const a of authors) {
    if (items.length >= RGL_MAX * 3) break
    const dir = a.href.split('/')[0]
    const r = await get(`${base}/${a.href}`)
    pagesFetched++
    if (r.status !== 200) {
      pageFail++
      continue
    }
    for (const m of r.text.matchAll(/<tr>\s*<td>([\s\S]*?)<\/td>\s*<td[^>]*>([^<]*)<\/td>\s*<td>\s*<a href="([^"]+\.html)">\s*HTML1/gi)) {
      const title = strip(m[1]).replace(/^\d+\.\s+/, '').replace(/\s*\((serial|fix-up novel|novel|novella|short story|collection)\)\s*$/i, '')
      const kind = (strip(m[1]).match(/\(([^)]*)\)\s*$/)?.[1] ?? '').toLowerCase()
      const path = `${dir}/${m[3]}`
      const ym = m[2].match(/(\d{4})/)
      items.push({
        id: path.replace(/\.html$/, ''),
        title,
        author: a.name,
        birth: a.birth,
        death: a.death,
        rawDates: a.rawDates,
        year: ym && Number(ym[1]) < 1965 ? Number(ym[1]) : null,
        url: `${base}/${path}`,
        sf: sfPaths.has(path) || sfAuthors.has(dir),
        short: /ShortStories|short story/i.test(path + kind),
        serial: kind === 'serial',
      })
    }
  }
  const seen = new Set()
  const uniq = items.filter((x) => !isPeriodical(x.title) && !/\bVarious\b/i.test(x.author) && (seen.has(x.id) ? false : (seen.add(x.id), true)))
  const tier = (x) => (x.sf ? 0 : 4) + (x.short ? 1 : 0) + (x.serial ? 2 : 0) + (NONFIC.test(x.title) ? 3 : 0)
  uniq.sort((a, b) => tier(a) - tier(b) || (a.year ?? 9999) - (b.year ?? 9999))
  return {
    authors: authors.length,
    pagesFetched,
    pageFail,
    total: uniq.length,
    rows: uniq.slice(0, RGL_MAX).map((x, i) =>
      row('roy_glashan', {
        id: x.id,
        title: x.title,
        author: x.author,
        birth: x.birth,
        death: x.death,
        genre: x.sf ? 'science_fiction' : 'fiction',
        subjects: x.sf ? ['Science Fiction and Fantasy'] : [],
        rank: i + 1,
        url: x.url,
        year: x.year,
        site: "Roy Glashan's Library",
        license: "Out of copyright in countries with life+70 or shorter term (RGL site statement)",
        license_url: x.url,
        license_evidence:
          'RGL book pages carry: "This work is out of copyright in countries with a copyright period of 70 years or less, after the year of the author\'s death. If it is under copyright in your country of residence, do not download or redistribute this file." (checked on sample page AbrahamMerritt/Novels/TheMoonPool.html; RGL-added covers/content are copyright RGL). Author dates from RGL authors.html: "' + x.rawDates + '"',
        content_type: x.short ? 'short_story' : 'book',
        signals: { order: 'genre-fit: RGL SF bookshelf authors first, novels before short stories/serials, older first', on_sf_shelf: x.sf, rgl_author_dates: x.rawDates },
        scopes: ['roy_glashan:authors', ...(x.sf ? ['roy_glashan:scifi'] : [])],
        extra: { body_source: { source: 'roy_glashan', id: x.id, url: x.url } },
      }),
    ),
  }
}

mkdirSync(OUTDIR, { recursive: true })
const pga = await harvestPga()
writeFileSync(resolve(OUTDIR, 'gutenberg_au.jsonl'), pga.rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(`gutenberg_au: ${pga.rows.length} rows (of ${pga.total} listed, periodicals excluded ${pga.periodical})`)
const rgl = await harvestRgl()
writeFileSync(resolve(OUTDIR, 'roy_glashan.jsonl'), rgl.rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
console.log(`roy_glashan: ${rgl.rows.length} rows (of ${rgl.total}; authors ${rgl.authors}, pages ${rgl.pagesFetched}, failed ${rgl.pageFail})`)
