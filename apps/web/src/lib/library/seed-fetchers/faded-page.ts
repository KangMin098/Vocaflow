// apps/web/src/lib/library/seed-fetchers/faded-page.ts
//
// Faded Page(fadedpage.com) 카탈로그 수확 — 캐나다 공유(Public Domain in Canada) 전자책 사이트.
//   목록: GET /allbooks.php?range=<0,250,…>&n=<총수>  → 저자·제목·pid·발행연도(사이트 표기) 250행씩
//   상세: GET /showbook.php?pid=<pid>                 → 기여자 역할·출판사·태그·설명·다운로드 수·저자 소개·저작권 문구
//   robots.txt(2026-12-05): /admin · /uploads · /csearc2.php 등만 금지 — 위 두 경로는 허용. 본문 파일(link.php)은 받지 않는다.
// 권리 판정은 하지 않는다 — 사이트 저작권 문구는 curation_meta.faded_page_copyright 에 원문 그대로 둔다.
// source CHECK 에 'faded_page' 가 아직 없어 SeedRow 가 아닌 카탈로그 행 모양(FadedPageCatalogRow)을 낸다.

import { decodeEntities, defaultHttpGet, stripHtml, type HttpGet } from './http'

export const FADED_PAGE_BASE = 'https://www.fadedpage.com'
export const FADED_PAGE_PAGE_SIZE = 250

export interface FadedPageListEntry {
  pid: string
  title: string
  /** 사이트 표기 그대로 「성, 이름」 */
  author_sort: string | null
  published_year: number | null
}

export interface FadedPageContributor {
  role: string
  name: string
  pseudonym: string | null
}

export interface FadedPageDetail {
  pid: string
  title: string | null
  contributors: FadedPageContributor[]
  published_year: number | null
  publisher: string | null
  tags: string[]
  description: string | null
  downloads: number | null
  pages: number | null
  special_collection: string | null
  bio_name: string | null
  bio_text: string | null
  /** 저자 소개의 첫 「(1903–1950)」 꼴 — 사이트 표시 값 */
  bio_birth_year: number | null
  bio_death_year: number | null
  copyright_text: string | null
}

export interface FadedPageCatalogRow {
  source: 'faded_page'
  source_id: string
  title: string
  author: string | null
  author_birth_year: number | null
  author_death_year: number | null
  language: string
  genre: string | null
  subjects: string[]
  popularity_rank: number | null
  cover_url: string | null
  source_url: string
  published_year: number | null
  word_count: number | null
  description: string | null
  est_v_level: null
  curation_meta: Record<string, unknown>
}

/** 「Blair, Eric Arthur」 → 「Eric Arthur Blair」. 쉼표 없거나 접미(Jr.)만 있으면 그대로. */
export function fadedPageDisplayName(sortName: string): string {
  const parts = sortName.split(',').map((s) => s.trim()).filter(Boolean)
  if (parts.length < 2) return sortName.trim()
  const [last, first, ...rest] = parts
  const suffix = rest.length ? `, ${rest.join(', ')}` : ''
  return `${first} ${last}${suffix}`
}

/** allbooks.php 한 쪽 → 목록 행 */
export function parseFadedPageList(html: string): FadedPageListEntry[] {
  const out: FadedPageListEntry[] = []
  const rowRe = /<tr>(.*?)<\/tr>/gs
  for (const m of html.matchAll(rowRe)) {
    const row = m[1] ?? ''
    const book = /showbook\.php\?pid=([0-9A-Za-z]+)"\s*>(.*?)<\/a>/s.exec(row)
    if (!book) continue
    const author = /csearch\.php\?author=[^"]*"\s*>(.*?)<\/a>/s.exec(row)
    const cells = [...row.matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((c) => stripHtml(c[1] ?? ''))
    const yearCell = cells[cells.length - 1] ?? ''
    const year = /^\d{3,4}$/.test(yearCell) ? Number(yearCell) : null
    const authorName = author ? stripHtml(author[1] ?? '') : ''
    out.push({ pid: book[1]!, title: stripHtml(book[2] ?? ''), author_sort: authorName || null, published_year: year })
  }
  return out
}

/** allbooks.php 첫 쪽의 「n=9228」 → 총 권수 */
export function parseFadedPageTotal(html: string): number | null {
  const m = /allbooks\.php\?range=\d+&(?:amp;)?n=(\d+)/.exec(html)
  return m ? Number(m[1]) : null
}

function detailCell(table: string, label: string): string | null {
  const re = new RegExp(`<td[^>]*>${label}:(?:&#160;|&nbsp;|\\s)*</td>\\s*<td[^>]*>(.*?)</td>\\s*(?:</tr>|<div)`, 's')
  const m = re.exec(table)
  return m ? (m[1] ?? '') : null
}

function toInt(s: string | null): number | null {
  if (s == null) return null
  const m = /\d[\d,]*/.exec(stripHtml(s))
  return m ? Number(m[0].replace(/,/g, '')) : null
}

/**
 * 저자 소개 첫 문장 근처의 생몰년 괄호 — (YYYY–YYYY) · (26 August 1875 – 11 February 1940) ·
 * (September 1, 1875 – March 19, 1950) · (née Stephen; 25 January 1882 – 28 March 1941) ·
 * (born February 7, 1867, Lake Pepin …—died February 10, 1957, …). 첫 괄호 하나만 본다(추정 안 함).
 */
export function parseLifeYears(bio: string | null): { birth: number | null; death: number | null } {
  if (!bio) return { birth: null, death: null }
  const head = bio.slice(0, 600)
  const none = { birth: null, death: null }
  const ok = (birth: number, death: number) => (death < birth || death - birth > 110 ? none : { birth, death })
  const simple = /\((?:c\.\s*)?(\d{4})\s*[–—-]\s*(?:c\.\s*)?(\d{4})\)/.exec(head)
  if (simple) return ok(Number(simple[1]), Number(simple[2]))
  const paren = /\(([^()]{8,220})\)/.exec(head)
  if (!paren) return none
  const inner = paren[1]!
  const bd = /\bborn\b[^—–]*?\b(1[5-9]\d{2})\b.*?\bdied\b[^—–]*?\b(1[5-9]\d{2}|20[0-2]\d)\b/i.exec(inner)
  if (bd) return ok(Number(bd[1]), Number(bd[2]))
  // 「날짜 – 날짜」 꼴: 대시 앞뒤 각각 마지막/첫 4자리 연도
  const dash = /^(.*?)\s[–—-]\s(.*)$/.exec(inner)
  if (!dash) return none
  const left = [...dash[1]!.matchAll(/\b(1[5-9]\d{2})\b/g)].map((m) => Number(m[1]))
  const right = /\b(1[5-9]\d{2}|20[0-2]\d)\b/.exec(dash[2]!)
  if (!left.length || !right) return none
  return ok(left[left.length - 1]!, Number(right[1]))
}

const NATIONALITY: Record<string, string> = {
  American: 'US',
  English: 'GB',
  British: 'GB',
  Scottish: 'GB',
  Welsh: 'GB',
  Canadian: 'CA',
  Irish: 'IE',
  Australian: 'AU',
  'New Zealand': 'NZ',
  French: 'FR',
  German: 'DE',
}

/** 소개 첫 문장의 「was an English writer」 꼴만 → 나라 코드(GB·US·CA…). 그 외는 null(추정 안 함) */
export function parseNationality(bio: string | null): string | null {
  if (!bio) return null
  const first = bio.slice(0, 400)
  const m = /\b(?:was|is)\s+(?:an?|the)\s+(?:[a-z-]+\s+)?(American|English|British|Scottish|Welsh|Canadian|Irish|Australian|New Zealand|French|German)(?:[- ]born)?\b/.exec(first)
  return m ? (NATIONALITY[m[1] ?? ''] ?? null) : null
}

/** 설명의 「first published in England on 17 August 1945」 꼴 → 연도·나라(확실할 때만) */
export function parseFirstPublished(desc: string | null): { year: number | null; country: string | null } {
  if (!desc) return { year: null, country: null }
  const m = /first published(?:\s+in\s+(England|Britain|the United Kingdom|the UK|London|the United States|the US|New York|Canada|Toronto))?(?:\s+(?:on|in)\s+)?(?:[^.]{0,40}?)\b(1[5-9]\d{2}|20[0-2]\d)\b/i.exec(desc)
  if (!m) return { year: null, country: null }
  const place = (m[1] ?? '').toLowerCase()
  const country = /england|britain|united kingdom|uk|london/.test(place)
    ? 'GB'
    : /united states|us|new york/.test(place)
      ? 'US'
      : /canada|toronto/.test(place)
        ? 'CA'
        : null
  return { year: Number(m[2]), country }
}

/** showbook.php → 상세 */
export function parseFadedPageDetail(pid: string, html: string): FadedPageDetail {
  const start = html.indexOf('<b>Book Details</b>')
  const endIdx = html.indexOf('Available Formats', start)
  const table = start >= 0 ? html.slice(start, endIdx > start ? endIdx : undefined) : ''

  const contributors: FadedPageContributor[] = []
  // 기여자 행은 <tr><td>Author:</td> 처럼 valign 없이 시작한다. 다음 기여자 행·valign 행 전까지가 그 칸.
  const heads = [...table.matchAll(/<tr><td>([A-Z][A-Za-z ]+):<\/td>/g)]
  for (const [i, h] of heads.entries()) {
    const role = (h[1] ?? '').trim()
    const from = (h.index ?? 0) + h[0].length
    const nextHead = heads[i + 1]?.index ?? Infinity
    const nextTop = table.indexOf("<tr><td valign='top'>", from)
    const body = table.slice(from, Math.min(nextHead, nextTop < 0 ? Infinity : nextTop))
    for (const a of body.matchAll(/csearch\.php\?author=[^"]*"\s*>(.*?)<\/a>(?:&nbsp;)*\s*(?:<span[^>]*>Writing under the pseudonym:\s*(.*?)<\/span>)?/gs)) {
      contributors.push({ role, name: stripHtml(a[1] ?? ''), pseudonym: a[2] ? stripHtml(a[2]) : null })
    }
  }

  const titleCell = detailCell(table, 'Title')
  const pubCell = detailCell(table, 'Published')
  const tagsCell = detailCell(table, 'Tags')
  const descM = /<td[^>]*>Description:<\/td>\s*<td[^>]*>(.*?)<\/td>/s.exec(table)
  const descRaw = descM ? stripHtml(descM[1] ?? '') : ''
  const description = descRaw && !/^\[No description available/.test(descRaw) ? descRaw.replace(/\s*\[Suggest a different description\.\]\s*$/, '') : null

  const coll = /member of the special collection\s*(?:<[^>]*>\s*)*([^<]+)</.exec(html)
  const bioName = /<b>Author Bio for ([^<]+)<\/b>/.exec(html)
  const bioM = /<div class='bio[^']*'>(.*?)<\/div>/s.exec(html)
  const bioText = bioM ? stripHtml(bioM[1] ?? '') : null
  const life = parseLifeYears(bioText)
  const copy = /<p[^>]*>\s*(This book is[^<]*?)<\/p>/s.exec(html)

  return {
    pid,
    title: titleCell != null ? stripHtml(titleCell) : null,
    contributors,
    published_year: toInt(pubCell),
    publisher: (() => {
      const c = detailCell(table, 'Publisher')
      return c != null ? stripHtml(c) || null : null
    })(),
    tags: tagsCell ? [...tagsCell.matchAll(/>([^<]+)<\/a>/g)].map((t) => decodeEntities(t[1] ?? '').trim()).filter(Boolean) : [],
    description,
    downloads: toInt(detailCell(table, 'Downloads')),
    pages: toInt(detailCell(table, 'Pages')),
    special_collection: coll ? (coll[1] ?? '').trim() || null : null,
    bio_name: bioName ? decodeEntities(bioName[1] ?? '').trim() : null,
    bio_text: bioText,
    bio_birth_year: life.birth,
    bio_death_year: life.death,
    copyright_text: copy ? stripHtml(copy[1] ?? '') : null,
  }
}

const GENRE_BY_TAG: Array<[string, string]> = [
  ['periodical', 'Periodical'],
  ['science fiction', 'Science Fiction'],
  ['mystery', 'Mystery'],
  ['detective', 'Mystery'],
  ['western', 'Western'],
  ['adventure', 'Adventure'],
  ['romance', 'Romance'],
  ['children', 'Children'],
  ['juvenile', 'Children'],
  ['fantasy', 'Fantasy'],
  ['historical', 'Historical Fiction'],
  ['humor', 'Humor'],
  ['poetry', 'Poetry'],
  ['short stories', 'Short Stories'],
  ['biography', 'Biography'],
  ['history', 'History'],
  ['essay', 'Essay'],
  ['fiction', 'Fiction'],
]

export function fadedPageGenre(tags: string[]): string | null {
  const lower = tags.map((t) => t.toLowerCase())
  for (const [tag, genre] of GENRE_BY_TAG) if (lower.includes(tag)) return genre
  return null
}

function contentType(tags: string[]): 'book' | 'short_story' {
  const lower = tags.map((t) => t.toLowerCase())
  return lower.includes('short story') && !lower.includes('short stories') ? 'short_story' : 'book'
}

/** 목록 행 + (있으면) 상세 → 카탈로그 행. now 는 주입(YYYY-MM-DD). */
export function fadedPageToRow(entry: FadedPageListEntry, detail: FadedPageDetail | null, now: string): FadedPageCatalogRow {
  const url = `${FADED_PAGE_BASE}/showbook.php?pid=${entry.pid}`
  const authors = detail?.contributors.filter((c) => c.role === 'Author') ?? []
  const primary = authors[0] ?? null
  const authorSort = primary?.name ?? entry.author_sort
  const pen = primary?.pseudonym ? fadedPageDisplayName(primary.pseudonym) : null
  const author = pen ?? (authorSort ? fadedPageDisplayName(authorSort) : null)
  // 저자 소개가 바로 그 1저자의 것일 때만 생몰년을 쓴다
  const bioIsPrimary = !!detail?.bio_name && !!authorSort && detail.bio_name === authorSort
  const birth = bioIsPrimary ? detail!.bio_birth_year : null
  const death = bioIsPrimary ? detail!.bio_death_year : null
  const nationality = bioIsPrimary ? parseNationality(detail!.bio_text) : null
  const first = parseFirstPublished(detail?.description ?? null)
  const illustrators = (detail?.contributors ?? [])
    .filter((c) => /illustrat/i.test(c.role))
    .map((c) => ({ name: fadedPageDisplayName(c.name), death_year: null as number | null }))
  const others = (detail?.contributors ?? []).filter((c) => c.role !== 'Author' && !/illustrat/i.test(c.role))
  const tags = detail?.tags ?? []
  const license = detail?.copyright_text && /public domain in Canada/i.test(detail.copyright_text) ? 'Public Domain (Canada)' : null
  const title = detail?.title || entry.title

  const curation: Record<string, unknown> = {
    license,
    license_url: null,
    attribution_text: `${title}${author ? ` — ${author}` : ''} · Faded Page${license ? ` · ${license}` : ''} · ${url}`,
    content_type: contentType(tags),
    origin_country: first.country,
    author_nationality: nationality,
    first_published_year: first.year,
    ...(illustrators.length ? { illustrators } : {}),
    harvest: {
      signals: detail?.downloads != null ? { faded_page_downloads: detail.downloads } : {},
      scopes: [detail ? 'faded_page:detail' : 'faded_page:list'],
      harvested_at: now,
    },
    faded_page_copyright: detail?.copyright_text ?? null,
    faded_page_published: detail?.published_year ?? entry.published_year,
    faded_page_publisher: detail?.publisher ?? null,
    faded_page_author_sort: authorSort,
    ...(pen ? { faded_page_legal_name: authorSort ? fadedPageDisplayName(authorSort) : null } : {}),
    ...(others.length ? { faded_page_contributors: others.map((c) => ({ role: c.role, name: c.name })) } : {}),
    ...(detail?.special_collection ? { faded_page_collection: detail.special_collection } : {}),
    ...(detail?.pages != null ? { faded_page_pages_a5: detail.pages } : {}),
  }

  return {
    source: 'faded_page',
    source_id: entry.pid,
    title,
    author,
    author_birth_year: birth,
    author_death_year: death,
    language: 'en',
    genre: fadedPageGenre(tags),
    subjects: tags,
    popularity_rank: null,
    cover_url: null,
    source_url: url,
    published_year: detail?.published_year ?? entry.published_year,
    word_count: null,
    description: detail?.description ?? null,
    est_v_level: null,
    curation_meta: curation,
  }
}

/** 다운로드 수 내림차순으로 popularity_rank(1부터) — 상세가 있는 행만 */
export function rankFadedPageRows(rows: FadedPageCatalogRow[]): FadedPageCatalogRow[] {
  const dl = (r: FadedPageCatalogRow) =>
    ((r.curation_meta.harvest as { signals?: Record<string, number> } | undefined)?.signals?.faded_page_downloads ?? null)
  const ranked = rows.filter((r) => dl(r) != null).sort((a, b) => dl(b)! - dl(a)!)
  ranked.forEach((r, i) => {
    r.popularity_rank = i + 1
  })
  return rows
}

export async function fetchFadedPageList(range: number, total: number, get: HttpGet = defaultHttpGet): Promise<string> {
  const res = await get(`${FADED_PAGE_BASE}/allbooks.php?range=${range}&n=${total}`, { accept: 'text/html', timeoutMs: 60_000 })
  if (res.status !== 200) throw new Error(`faded_page list HTTP ${res.status}`)
  return res.text
}

export async function fetchFadedPageDetail(pid: string, get: HttpGet = defaultHttpGet): Promise<FadedPageDetail> {
  const res = await get(`${FADED_PAGE_BASE}/showbook.php?pid=${encodeURIComponent(pid)}`, { accept: 'text/html', timeoutMs: 30_000 })
  if (res.status !== 200) throw new Error(`faded_page detail ${pid} HTTP ${res.status}`)
  return parseFadedPageDetail(pid, res.text)
}
