// scripts/lcp/sourcing/tools/harvest-picturebooks-lr-asb.mjs
// 현대 그림책 두 소스 카탈로그 수확기 (목록·메타데이터만, DB 쓰기 없음).
//   lets_read        — letsreadasia.org 공개 API(/api/v5/book/search, 영어 lId) + 책별 상세(저자·라이선스)
//   african_storybook — africanstorybook.org lists/booklist.approved.php(목록) + read/readbook.php 뒷표지(책별 라이선스 문구)
// 본문은 저장하지 않는다. ASB 뒷표지 라이선스·Let's Read 낱말 수 계산을 위해 응답을 읽고 버린다.
// 사용: node scripts/lcp/sourcing/tools/harvest-picturebooks-lr-asb.mjs [lets_read|african_storybook|all] [--limit N]
import fs from 'node:fs'
import path from 'node:path'

const UA = 'VocaflowCatalog/1.0 (research)'
const DELAY_MS = 1100
const TODAY = '2026-12-05'
const OUT_DIR = path.resolve('scripts/lcp/sourcing/runs/catalog')
const args = process.argv.slice(2)
const which = args.find((a) => !a.startsWith('--')) ?? 'all'
const limitIdx = args.indexOf('--limit')
const LIMIT = limitIdx >= 0 ? Number(args[limitIdx + 1]) : Infinity

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function http(url, init = {}) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...(init.headers ?? {}) } })
      await sleep(DELAY_MS)
      if (res.ok) return res
      if (res.status === 403 || res.status === 401) throw new Error(`blocked ${res.status} ${url}`)
    } catch (e) {
      if (String(e.message).startsWith('blocked')) throw e
      await sleep(DELAY_MS * attempt)
    }
  }
  throw new Error(`failed ${url}`)
}

const LICENSES = {
  'CC-BY-4.0': ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
  'CC-BY-NC-4.0': ['CC BY-NC 4.0', 'https://creativecommons.org/licenses/by-nc/4.0/'],
  'CC-BY-SA-4.0': ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
  'CC-BY-NC-SA-4.0': ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/'],
  'CC-BY-ND-4.0': ['CC BY-ND 4.0', 'https://creativecommons.org/licenses/by-nd/4.0/'],
  'CC-BY-NC-ND-4.0': ['CC BY-NC-ND 4.0', 'https://creativecommons.org/licenses/by-nc-nd/4.0/'],
  'CC-BY-3.0': ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'],
}

// ---- GDL 대조(제목 정규화; 양쪽 저자가 있으면 저자 성도 비교) ----
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
const gdlIndex = new Map()
try {
  for (const line of fs.readFileSync(path.join(OUT_DIR, 'gdl.jsonl'), 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    const k = norm(r.title)
    if (!gdlIndex.has(k)) gdlIndex.set(k, [])
    gdlIndex.get(k).push(r)
  }
} catch { /* gdl.jsonl 없으면 대조 생략 */ }
function gdlMatch(title, author) {
  const cands = gdlIndex.get(norm(title))
  if (!cands) return null
  const a = norm(author).split(' ').pop()
  const hit = cands.find((c) => !c.author || !a || norm(c.author).includes(a)) ?? null
  if (!hit) return null
  return { source_id: hit.source_id, source_url: hit.source_url, by: hit.author && a ? 'title+author' : 'title' }
}

function attribution(title, author, site, url, lic, licUrl) {
  return `"${title}" by ${author || 'unknown'}, ${site}, ${url}, licensed under ${lic} (${licUrl})`
}

// ---------------- Let's Read ----------------
async function harvestLetsRead() {
  const LID = '4846240843956224' // English (api/language/by_type)
  const API = 'https://letsreadasia.org/api'
  const list = []
  let cursor = ''
  while (list.length < LIMIT) {
    const url = `${API}/v5/book/search?cardName=&lId=${LID}&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
    const j = await (await http(url)).json()
    const batch = j.other ?? []
    list.push(...batch)
    process.stderr.write(`lets_read list ${list.length}/${j.totalBooks}\n`)
    if (!batch.length || !j.cursorWebSafeString || j.cursorWebSafeString === cursor) break
    cursor = j.cursorWebSafeString
  }
  const seen = new Set()
  const rows = []
  let skippedLang = 0, skippedNoLicense = 0
  for (const b of list.slice(0, LIMIT)) {
    if (seen.has(b.masterBookId)) continue
    seen.add(b.masterBookId)
    if (b.signLanguage || String(b.languageId) !== LID) { skippedLang++; continue }
    let d = b
    try { d = await (await http(`${API}/v5/book/preview/language/${LID}/book/${b.masterBookId}`)).json() } catch { /* 목록 값 사용 */ }
    const roles = d.collaboratorsByRole ?? {}
    const names = (r) => (roles[r] ?? []).map((p) => p.name).filter(Boolean)
    const authors = names('AUTHOR')
    const author = authors.join(', ') || null
    let words = null
    if (Array.isArray(d.pages)) {
      const text = d.pages.map((p) => String(p.extractedLongContentValue ?? p.content ?? "").replace(/<[^>]+>/g, ' ')).join(' ')
      const n = text.split(/\s+/).filter((w) => /[A-Za-z]/.test(w)).length
      words = n || null
    }
    const url = `https://www.letsreadasia.org/book/${b.slug || b.masterBookId}?bookLang=${LID}`
    const lic = LICENSES[d.license ?? b.license]
    const meta = {
      content_type: 'book',
      origin_country: d.countryOfOrigin ?? null,
      images_excluded: true,
      reading_level: d.readingLevel ?? null,
      reading_level_scheme: "Let's Read readingLevel (1-5)",
      illustrators: names('ILLUSTRATOR'),
      publisher: names('PUBLISHER').join(', ') || null,
      total_pages: d.totalPages ?? null,
      lets_read_master_book_id: b.masterBookId,
      gdl_match: gdlMatch(b.name, author),
      harvest: { signals: { featured: !!b.featured, available_languages: (b.availableLanguages ?? []).length, has_audio: !!b.hasAudio }, scopes: ["lets_read:english-all"], harvested_at: TODAY },
    }
    if (lic) {
      Object.assign(meta, {
        license: lic[0], license_url: lic[1],
        license_evidence: `letsreadasia.org API /v5/book/preview (license field "${d.license ?? b.license}")`,
        attribution_text: attribution(b.name, author, "Let's Read (The Asia Foundation)", url, lic[0], lic[1]),
      })
      if (lic[0].includes('SA')) meta.share_alike = true
    } else {
      skippedNoLicense++
      meta.license_raw = d.license ?? b.license ?? null
      meta.rights_hold_reason = 'license field missing or unrecognised'
    }
    rows.push({
      source: 'lets_read', source_id: b.masterBookId, title: b.name, author,
      author_birth_year: null, author_death_year: null, language: 'en', genre: 'Picture book',
      subjects: (b.tags ?? []).map((t) => t.name).filter(Boolean), popularity_rank: null, cover_url: null,
      source_url: url, published_year: b.createdDate ? new Date(b.createdDate).getUTCFullYear() : null,
      word_count: words, description: b.description ? String(b.description).slice(0, 300) : null, est_v_level: null,
      curation_meta: meta,
    })
    if (rows.length % 50 === 0) process.stderr.write(`lets_read detail ${rows.length}\n`)
  }
  return { rows, stats: { listed: list.length, skippedLang, noLicense: skippedNoLicense } }
}

// ---------------- African Storybook ----------------
const decode = (s) => String(s ?? '')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const ASB_LEVELS = { 1: 'First words', 2: 'First sentences', 3: 'First paragraphs', 4: 'Longer paragraphs', 5: 'Read aloud' }
function asbLicense(txt) {
  const m = txt.match(/Creative Commons:\s*([A-Za-z -]+?)\s*(\d\.\d)/)
  if (!m) return null
  const parts = m[1].toLowerCase()
  const code = ['by']
  if (/non-?commercial/.test(parts)) code.push('nc')
  if (/share-?alike/.test(parts)) code.push('sa')
  if (/no-?deriv/.test(parts)) code.push('nd')
  return { raw: m[0], label: `CC ${code.join('-').toUpperCase()} ${m[2]}`, url: `https://creativecommons.org/licenses/${code.join('-')}/${m[2]}/` }
}
async function harvestAsb() {
  const html = await (await http('https://www.africanstorybook.org/lists/booklist.approved.php')).text()
  const items = []
  for (const m of html.matchAll(/bookItemsAppr\.push\(\{(.*?)\}\);/g)) {
    const o = {}
    for (const f of m[1].matchAll(/(\w+):(?:"((?:[^"\\]|\\.)*)"|(true|false))/g)) o[f[1]] = f[2] ?? f[3]
    items.push(o)
  }
  const en = items.filter((o) => o.lang === '1133' && / English$/.test(o.other ?? ''))
  const rows = []
  let noLicense = 0, failed = 0
  for (const o of en.slice(0, LIMIT)) {
    let back = ''
    try {
      const page = await (await http('https://www.africanstorybook.org/read/readbook.php', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `id=${o.id}&d=0&a=1`,
      })).text()
      const i = page.indexOf('You are free to download')
      back = i >= 0 ? decode(page.slice(i, i + 1500).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ') : ''
    } catch { failed++ }
    const title = decode(o.title)
    const author = decode(o.author).trim() || null
    const illus = back.match(/Illustration -\s*([^\n]+)/)?.[1]?.trim() ?? null
    const year = Number(back.match(/©[^\n]*?(\d{4})/)?.[1]) || null
    const lic = asbLicense(back)
    const url = `https://www.africanstorybook.org/read/readbook.php?id=${o.id}`
    const meta = {
      content_type: 'book', images_excluded: true,
      reading_level: o.level ?? null,
      reading_level_label: ASB_LEVELS[o.level] ?? null,
      reading_level_scheme: 'African Storybook level 1-5',
      illustrator: illus,
      copyright_line: back.match(/©[^\n]*/)?.[0]?.trim() ?? null,
      gdl_match: gdlMatch(title, author),
      asb_dual: o.dual === 'true',
      harvest: { signals: { in_app: o.app === 'true' }, scopes: ['african_storybook:english-approved'], harvested_at: TODAY },
    }
    if (year) meta.first_published_year = year
    if (lic) {
      Object.assign(meta, {
        license: lic.label, license_url: lic.url,
        license_evidence: `readbook.php back cover: "${lic.raw}"`,
        attribution_text: attribution(title, author, 'African Storybook', url, lic.label, lic.url),
      })
      if (lic.label.includes('SA')) meta.share_alike = true
    } else { noLicense++; meta.rights_hold_reason = 'back-cover license line not found' }
    rows.push({
      source: 'african_storybook', source_id: o.id, title, author,
      author_birth_year: null, author_death_year: null, language: 'en', genre: 'Picture book',
      subjects: [], popularity_rank: null, cover_url: null, source_url: url,
      published_year: year, word_count: null,
      description: o.summary ? decode(o.summary).slice(0, 300) : null, est_v_level: null,
      curation_meta: meta,
    })
    if (rows.length % 50 === 0) process.stderr.write(`african_storybook ${rows.length}/${en.length}\n`)
  }
  return { rows, stats: { listed: items.length, english: en.length, noLicense, failed } }
}

function write(source, rows) {
  fs.writeFileSync(path.join(OUT_DIR, `${source}.jsonl`), rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
}
function dist(rows) {
  const d = {}
  for (const r of rows) { const k = r.curation_meta.license ?? '(none)'; d[k] = (d[k] ?? 0) + 1 }
  return d
}
for (const [key, fn] of [['lets_read', harvestLetsRead], ['african_storybook', harvestAsb]]) {
  if (which !== 'all' && which !== key) continue
  const { rows, stats } = await fn()
  write(key, rows)
  const gdl = rows.filter((r) => r.curation_meta.gdl_match).length
  console.log(JSON.stringify({ source: key, rows: rows.length, ...stats, gdl_match: gdl, licenses: dist(rows) }))
}
