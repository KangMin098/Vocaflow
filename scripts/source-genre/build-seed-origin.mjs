// scripts/source-genre/build-seed-origin.mjs
// 씨앗 원천 목록(가) 만들기 — 서지만 · 검색은 제목 · 저자로만 · 무단 사본 호스트 주소는 넣지 않음(_host-class).
// 입력: origins-01(132종 · item_id = 지문 sha256) + seeds 서지(저자) + mock-ebs-origins.json(EBS 59)
// 공개 범위: Google Books 미리보기(volumes API viewability) · OpenAlex 열린 사본(best_oa_location, Unpaywall 자료 포함)
// 같은 저자의 다른 책: OpenAlex 저자 → type:book 1권(closeness 3 · tier 2)
// 실행: node build-seed-origin.mjs <seeds.json 경로>
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { classifyHost } from './_host-class.mjs'

const HERE = join(dirname(fileURLToPath(import.meta.url)), 'work/seed-origin') // 산출 · 입력은 work 폴더(커밋 안 함)
const ORIG = join(HERE, '../origins-01')
const seedsPath = process.argv[2]
const LIMIT = Number(process.env.SEED_LIMIT || 10) // 한 번 실행에 다루는 책 수(끊김 대비 · 바깥 루프가 이어 돌림)
let FAILED = false // 시간 초과 · 응답 없음 → 그 책은 「확인 실패」
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
function getJson(url) {
  for (let t = 0; t < 3; t++) {
    const r = spawnSync('curl', ['-s', '--connect-timeout', '10', '-m', '20', '-A', 'source-seed-survey/0.1 (generic client)', '-w', '\n%{http_code}', url], { encoding: 'utf8', maxBuffer: 32 << 20, timeout: 25000 })
    if (r.error || r.signal) { FAILED = true; return null }
    const out = r.stdout || ''; const cut = out.lastIndexOf('\n'); const code = Number(out.slice(cut + 1))
    if (code === 200) { try { return JSON.parse(out.slice(0, cut)) } catch { return null } }
    if (code === 429 || code >= 500 || code === 0) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3000 * (t + 1)); continue }
    return null
  }
  FAILED = true
  return null
}
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const mainTitle = (s) => norm(String(s).split(':')[0])
const titleMatch = (a, b) => { const x = mainTitle(a), y = mainTitle(b); return x && y && (x === y || x.startsWith(y) || y.startsWith(x)) }
const surname = (a) => norm(String(a ?? '').split(/[;,]/)[0]).split(' ').pop() ?? ''
const okUrl = (u, kind) => { if (!u) return false; const c = classifyHost(u, kind); return c && c.host_class !== 'unofficial_copy' }

function googlePreview(title, author) {
  const q = `intitle:${mainTitle(title)}` + (author ? `+inauthor:${surname(author)}` : '')
  const j = getJson(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=5&printType=books`)
  const it = (j?.items ?? []).find((v) => titleMatch(v.volumeInfo?.title, title))
  if (!it) return { found: false }
  const view = it.accessInfo?.viewability ?? 'NO_PAGES'
  return { found: true, id: it.id, view, url: `https://books.google.com/books?id=${it.id}`, publisher: it.volumeInfo?.publisher, year: (it.volumeInfo?.publishedDate ?? '').slice(0, 4), categories: it.volumeInfo?.categories }
}
function openalex(title, author) {
  const j = getJson(`https://api.openalex.org/works?search=${encodeURIComponent(mainTitle(title))}&per-page=8`)
  const w = (j?.results ?? []).find((r) => titleMatch(r.title, title) && (!author || (r.authorships ?? []).some((a) => norm(a.author?.display_name).includes(surname(author)))))
  if (!w) return { found: false }
  const loc = w.best_oa_location
  const oaUrl = loc ? (loc.landing_page_url || loc.pdf_url) : null
  return {
    found: true, id: w.id, is_oa: !!w.open_access?.is_oa, oa_url: oaUrl, oa_repo: loc?.source?.type === 'repository',
    domain: w.primary_topic?.domain?.display_name, authorId: w.authorships?.[0]?.author?.id, authorName: w.authorships?.[0]?.author?.display_name,
  }
}
const DOMAIN = { 'Social Sciences': 'social', 'Arts and Humanities': 'humanities', 'Life Sciences': 'life', 'Health Sciences': 'life', 'Physical Sciences': 'natural' }

function scopeOf(g, o, kind) {
  if (o.found && o.is_oa && okUrl(o.oa_url, kind)) return { public_scope: o.oa_repo ? 'author_open' : 'open_access', url: o.oa_url }
  if (g.found && (g.view === 'PARTIAL' || g.view === 'ALL_PAGES')) return { public_scope: 'publisher_preview', url: g.url }
  return { public_scope: 'none', url: g.found ? g.url : null }
}

// 1) 132종
const seeds = JSON.parse(readFileSync(seedsPath, 'utf8'))
const authorsBy = new Map(); for (const s of seeds) if (s.source_title) authorsBy.set(norm(s.source_title), s.source_authors)
const books = new Map()
for (const f of readdirSync(ORIG).filter((x) => /^chunk-\d+\.json$/.test(x))) {
  const inp = JSON.parse(readFileSync(join(ORIG, f), 'utf8')).items
  const out = new Map(JSON.parse(readFileSync(join(ORIG, f.replace('.json', '.out.json')), 'utf8')).items.map((x) => [x.item_id, x]))
  for (const it of inp) {
    const k = norm(it.title); if (!k || books.has(k)) continue
    const o = out.get(it.item_id) ?? {}
    books.set(k, { title: it.title, authors: authorsBy.get(k) ?? [], publisher: it.publisher ?? null, year: it.year ?? null, field: o.field, source_kind: o.source_kind, audience_level: o.audience_level, from_origin_id: it.item_id, tier: 1, closeness: 5, basis: '기출 출처로 확인된 책(knowledge_csat_origins) — 다른 장 · 다른 문단' })
  }
}
// 2) EBS 59
const ebs = JSON.parse(readFileSync(join(HERE, 'mock-ebs-origins.json'), 'utf8')).items
for (const e of ebs) {
  const k = norm(e.title); if (!k || books.has(k)) continue
  books.set(k, { title: e.title, authors: e.authors, publisher: e.publisher, year: e.year, field: null, source_kind: null, audience_level: null, from_origin_id: null, tier: 1, closeness: 4, basis: `EBS 연계교재 출처(${e.exam} ${e.item}) — 서지는 공개 정리 글 근거, 책 주소는 따로 찾음`, ebs: true })
}
console.error('base', books.size)

// 이어 하기: 20권마다 seed-origin.partial.json 에 쓴다(메모리 부족으로 끊겨도 재실행하면 이어 감)
import { existsSync } from 'node:fs'
const PART = join(HERE, 'seed-origin.partial.json')
const st = existsSync(PART) ? JSON.parse(readFileSync(PART, 'utf8')) : { rows: [], extra: [], done: [], extraDone: [] }
const rows = st.rows; const extra = st.extra; const done = new Set(st.done); const extraDone = new Set(st.extraDone)
const save = () => writeFileSync(PART, JSON.stringify({ rows, extra, done: [...done], extraDone: [...extraDone] }))
console.error('resume', done.size, extraDone.size)
let n = 0
const FINAL = process.argv.includes('--finalize') // 한도 등으로 못 다 돌렸을 때: 확인한 것만 쓰고 나머지는 unknown
for (const b of books.values()) {
  if (done.has(norm(b.title))) continue
  if (FINAL) {
    rows.push({ title: b.title, authors: b.authors, publisher: b.publisher ?? null, year: b.year ?? null, field: b.field ?? 'social', source_kind: b.source_kind ?? 'trade_nonfiction', audience_level: b.audience_level ?? 'general',
      closeness: b.closeness, closeness_tier: b.tier, public_scope: 'unknown', url: null, from_origin_id: b.from_origin_id,
      basis: b.basis + ' · 확인 못 함(요청 한도 429)' + (b.field ? '' : ' · 추정: field/source_kind/audience=기본값'), check: { google: 'unchecked', openalex: 'unchecked' } })
    continue
  }
  const a1 = Array.isArray(b.authors) ? b.authors[0] : String(b.authors ?? '').split(';')[0]
  FAILED = false
  const g = googlePreview(b.title, a1); await sleep(1500)
  const o = openalex(b.title, a1); await sleep(1000)
  const kind = b.source_kind ?? 'trade_nonfiction'
  const sc = scopeOf(g, o, kind)
  const guessed = []
  let field = b.field; if (!field) { field = DOMAIN[o.domain] ?? 'social'; guessed.push(`field=${o.domain ? 'OpenAlex ' + o.domain : '기본값'}`) }
  let source_kind = b.source_kind; if (!source_kind) { source_kind = 'trade_nonfiction'; guessed.push('source_kind=기본값') }
  let audience_level = b.audience_level; if (!audience_level) { audience_level = 'general'; guessed.push('audience=기본값') }
  rows.push({
    title: b.title, authors: b.authors, publisher: b.publisher ?? g.publisher ?? null, year: b.year ?? (Number(g.year) || null), field, source_kind, audience_level,
    closeness: b.closeness, closeness_tier: b.tier, public_scope: sc.public_scope, url: sc.url, from_origin_id: b.from_origin_id,
    basis: b.basis + (guessed.length ? ` · 추정: ${guessed.join(', ')}` : ''),
    check: { google: g.found ? g.view : 'not_found', openalex: o.found ? (o.is_oa ? 'oa' : 'closed') : 'not_found', failed: FAILED || undefined },
  })
  if (FAILED) rows[rows.length - 1].basis += ' · 확인 실패(요청 시간 초과)'
  // 3) 같은 저자의 다른 책(132종 · EBS 모두)
  if (o.found && o.authorId) {
    const aid = o.authorId.split('/').pop()
    const j = getJson(`https://api.openalex.org/works?filter=author.id:${aid},type:book&sort=cited_by_count:desc&per-page=5`); await sleep(1000)
    const other = (j?.results ?? []).find((w) => w.title && !titleMatch(w.title, b.title) && !books.has(norm(w.title)) && !extra.some((x) => titleMatch(x.title, w.title)))
    if (other) extra.push({ title: other.title, authors: [o.authorName], year: other.publication_year, field, source_kind, audience_level, oa: other.open_access, from: b.title })
  }
  done.add(norm(b.title)); console.error('ok', done.size, b.title.slice(0, 40))
  ++n; if (n % 5 === 0) { save(); console.error('done', done.size) }
  if (n >= LIMIT) { save(); console.error('batch end', done.size); process.exit(3) }
}
save()
let m = 0
for (const x of extra) {
  if (extraDone.has(norm(x.title))) continue
  if (FINAL) continue // 같은 저자 책: 확인 안 된 것은 넣지 않음
  const g = googlePreview(x.title, x.authors[0]); await sleep(1500)
  const oaUrl = x.oa?.is_oa ? x.oa.oa_url : null
  const sc = oaUrl && okUrl(oaUrl, x.source_kind) ? { public_scope: 'open_access', url: oaUrl } : (g.found && (g.view === 'PARTIAL' || g.view === 'ALL_PAGES')) ? { public_scope: 'publisher_preview', url: g.url } : { public_scope: 'none', url: g.found ? g.url : null }
  rows.push({ title: x.title, authors: x.authors, publisher: g.publisher ?? null, year: x.year ?? null, field: x.field, source_kind: x.source_kind, audience_level: x.audience_level,
    closeness: 3, closeness_tier: 2, public_scope: sc.public_scope, url: sc.url, from_origin_id: null,
    basis: `같은 저자의 다른 책(씨앗: ${x.from}) — 분야 · 종류 · 수준은 씨앗 책 값을 따름`, check: { google: g.found ? g.view : 'not_found', openalex: x.oa?.is_oa ? 'oa' : 'closed' } })
  extraDone.add(norm(x.title)); ++m; if (m % 5 === 0) { save(); console.error('extra', extraDone.size) }
  if (m >= LIMIT) { save(); console.error('batch end extra', extraDone.size); process.exit(3) }
}
// 견본 장 카드 시범용 5권: 가까움 높은 순 · 공개 범위 있음 · 사회/인문 우선 · 출판사 서로 다르게
const pub = rows.filter((r) => !['none', 'unknown'].includes(r.public_scope) && r.url)
const rank = (r) => r.closeness * 10 + (['social', 'humanities'].includes(r.field) ? 2 : 0) + (r.public_scope === 'open_access' || r.public_scope === 'author_open' ? 1 : 0)
const top = []; for (const r of [...pub].sort((a, b) => rank(b) - rank(a))) { if (top.length >= 5) break; if (top.some((t) => t.publisher && t.publisher === r.publisher)) continue; top.push(r) }
for (const r of top) r.pilot_top5 = true
rows.sort((a, b) => (b.pilot_top5 ? 1 : 0) - (a.pilot_top5 ? 1 : 0) || b.closeness - a.closeness)
const by = (k) => rows.reduce((m, r) => ((m[r[k]] = (m[r[k]] ?? 0) + 1), m), {})
const summary = { rows: rows.length, public_scope: by('public_scope'), closeness: by('closeness'), pilot_top5: top.map((r) => `${r.title} (${r.public_scope})`) }
writeFileSync(join(HERE, 'seed-origin.json'), JSON.stringify({ generated: '2026-11-22', rules: '서지만 · 검색은 제목·저자 · 무단 사본 호스트 제외(_host-class) · CORE·Unpaywall 직접 API 는 키/이메일이 필요해 쓰지 않음(OpenAlex 의 Unpaywall 자료로 대신)', summary, items: rows }, null, 2))
console.log(JSON.stringify(summary))
