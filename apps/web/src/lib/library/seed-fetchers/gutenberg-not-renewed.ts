// apps/web/src/lib/library/seed-fetchers/gutenberg-not-renewed.ts
//
// Project Gutenberg — 미국 갱신 누락(not renewed) 판정 문구가 있는 1931–1963 작품 카탈로그 수확기.
//   1) 서가(bookshelf) 인기순 목록: /ebooks/bookshelf/<id>?sort_order=downloads&start_index=N (25개/쪽)
//   2) 책 상세 페이지(bibrec 표): 저자 생몰년 · 'Produced from …' · LoC Class · 30일 다운로드
//   3) 텍스트 머리 Range 요청(0–8KB, 전문 다운로드 안 함): 전사자 주의 "Extensive research did not uncover
//      any evidence that the U.S. copyright on this publication was renewed." 문구
// 문구가 없으면 행을 만들지 않는다(자체 조사로 통과시키지 않는다). 권리 판정은 rights 단계가 한다.
// robots.txt 는 /ebooks/search 만 막는다 — 서가·책 페이지·cache 텍스트는 허용.

import { decodeEntities, stripHtml } from './http'

export const PG_BASE = 'https://www.gutenberg.org'

export const PG_NOT_RENEWED_SHELVES: Array<{ id: number; key: string; genre: string }> = [
  { id: 68, key: 'science-fiction', genre: 'Science Fiction' },
  { id: 30, key: 'detective', genre: 'Detective Fiction' },
  { id: 51, key: 'mystery', genre: 'Mystery Fiction' },
  { id: 82, key: 'adventure', genre: 'Adventure' },
  { id: 77, key: 'western', genre: 'Western' },
]

export interface ShelfEntry {
  id: number
  title: string
  author: string | null
  downloads: number | null
}

/** 서가 목록 HTML → 책 id·제목·저자·다운로드 수(순서 유지) */
export function parseShelfPage(html: string): ShelfEntry[] {
  const out: ShelfEntry[] = []
  const blocks = html.split('<li class="booklink">').slice(1)
  for (const b of blocks) {
    const id = /href="\/ebooks\/(\d+)"/.exec(b)?.[1]
    const title = /<span class="title">([\s\S]*?)<\/span>/.exec(b)?.[1]
    if (!id || !title) continue
    const sub = /<span class="subtitle">([\s\S]*?)<\/span>/.exec(b)?.[1]
    const dl = /<span class="extra">\s*([\d,]+)\s+downloads?/.exec(b)?.[1]
    out.push({
      id: Number(id),
      title: stripHtml(title),
      author: sub ? stripHtml(sub) : null,
      downloads: dl ? Number(dl.replace(/,/g, '')) : null,
    })
  }
  return out
}

export interface BookPage {
  title: string | null
  authors: Array<{ name: string; birth: number | null; death: number | null; role: string }>
  producedFrom: string | null
  locClass: string | null
  subjects: string[]
  downloads30d: number | null
  pgCopyright: string | null
}

/** 'Kornbluth, C. M. (Cyril M.), 1923-1958' → 이름 · 생몰년 */
export function parsePgPerson(raw: string): { name: string; birth: number | null; death: number | null } {
  const m = /^(.*?),\s*(?:(\d{3,4})\??\s*(?:BCE)?)?\s*-\s*(?:(\d{3,4})\??)?\s*$/.exec(raw.trim())
  if (!m || (!m[2] && !m[3])) return { name: raw.trim(), birth: null, death: null }
  return { name: m[1].trim(), birth: m[2] ? Number(m[2]) : null, death: m[3] ? Number(m[3]) : null }
}

/** 책 상세 페이지 bibrec 표 파싱 */
export function parseBookPage(html: string): BookPage {
  const table = /<table class="bibrec"[\s\S]*?<\/table>/.exec(html)?.[0] ?? ''
  const rows = [...table.matchAll(/<tr[^>]*>\s*<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => [
    stripHtml(m[1]),
    stripHtml(m[2]),
  ])
  const get = (k: string) => rows.find(([h]) => h === k)?.[1] ?? null
  const authors: BookPage['authors'] = []
  for (const [h, v] of rows) {
    if (['Author', 'Illustrator', 'Editor', 'Contributor'].includes(h)) authors.push({ ...parsePgPerson(v), role: h })
  }
  const series = get('Series Title')
  const dl = /(\d[\d,]*)\s+downloads/.exec(get('Downloads') ?? '')?.[1]
  return {
    title: get('Title'),
    authors,
    producedFrom: series && /^Produced from/i.test(series) ? series.replace(/^Produced from\s*/i, '').trim() : null,
    locClass: get('LoC Class'),
    subjects: rows.filter(([h]) => h === 'Subject').map(([, v]) => v),
    downloads30d: dl ? Number(dl.replace(/,/g, '')) : null,
    pgCopyright: get('Copyright'),
  }
}

export interface RenewalNote {
  /** 전사자 주 원문(공백 정리) */
  note: string
  /** 'This etext was produced from X.' 의 X */
  producedFrom: string | null
  year: number | null
}

/** 텍스트 머리에서 갱신 누락 문구를 찾는다. 없으면 null. */
export function findRenewalNote(text: string): RenewalNote | null {
  const flat = decodeEntities(text.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ')
  const key = /did not uncover any evidence that the U\.?\s?S\.? copyright on this publication was renewed\.?/i.exec(flat)
  if (!key) return null
  // 문구 앞 문장(들)까지 포함 — 보통 "This etext was produced from …" 이 바로 앞에 있다
  const before = flat.slice(Math.max(0, key.index - 300), key.index)
  const startRel = before.search(/(This (?:etext|e-?book|text) was produced from|Transcriber'?s? Note:?)/i)
  const start = startRel >= 0 ? key.index - before.length + startRel : key.index
  const note = flat
    .slice(start, key.index + key[0].length)
    .replace(/^Transcriber'?s? Note:?\s*/i, '')
    .replace(/[[\]]/g, '')
    .trim()
  const pf = /produced from\s+(.+?)\.\s/i.exec(note + ' ')?.[1]?.trim() ?? null
  return { note, producedFrom: pf, year: extractYear(pf) }
}

export function extractYear(s: string | null): number | null {
  if (!s) return null
  const ys = [...s.matchAll(/\b(1[89]\d\d|20[0-2]\d)\b/g)].map((m) => Number(m[1]))
  return ys.length ? ys[0] : null
}

/** 미국에서 발행된 펄프·SF 잡지(최초 발행국 판정용 — 확실한 것만) */
const US_MAGAZINES =
  /\b(Astounding|Analog|Galaxy|If\b|Worlds of If|Amazing|Fantastic|Planet Stories|Thrilling Wonder|Startling|Imagination|Infinity|Fantastic Universe|Super Science|Future Science|Space Science Fiction|Other Worlds|Science Fiction Adventures|Science Fiction Quarterly|Venture|Satellite|Saturn|Orbit|Dynamic Science|Original Science|Wonder Stories|Weird Tales|Argosy|Blue Book|Black Mask|Dime Detective|Short Stories|Adventure|Boys' Life|Saturday Evening Post|Collier's|Fantasy and Science Fiction|Magazine of Fantasy)/i

const MAGAZINE_HINT = /(Magazine|Stories|Science Fiction|Astounding|Galaxy|Analog|Amazing|Fantastic|Imagination|\bIf\b|Worlds of|Quarterly|Monthly|Weekly|Post|Collier)/i

export function isMagazineSource(s: string | null): boolean {
  return !!s && MAGAZINE_HINT.test(s)
}

export interface HarvestRowInput {
  shelf: { key: string; genre: string }
  entry: ShelfEntry
  shelfRank: number
  page: BookPage
  note: RenewalNote
  scopes: string[]
  harvestedAt: string
}

export function buildNotRenewedRow(i: HarvestRowInput): Record<string, unknown> {
  const author = i.page.authors.find((a) => a.role === 'Author') ?? null
  const illustrators = i.page.authors.filter((a) => a.role === 'Illustrator').map((a) => ({ name: a.name, death_year: a.death }))
  const original = i.note.producedFrom ?? i.page.producedFrom
  const year = i.note.year ?? extractYear(i.page.producedFrom)
  const magazine = isMagazineSource(original)
  const usOrigin = !!original && US_MAGAZINES.test(original)
  const title = i.page.title ?? i.entry.title
  const url = `${PG_BASE}/ebooks/${i.entry.id}`
  const authorName = author?.name ?? i.entry.author
  const meta: Record<string, unknown> = {
    license: 'PD-US-not-renewed',
    license_url: null,
    attribution_text: `${title}${authorName ? ` by ${authorName}` : ''} — Project Gutenberg eBook #${i.entry.id} (${url}). ${i.note.note}`,
    content_type: magazine ? 'short_story' : 'book',
    origin_country: usOrigin ? 'US' : null,
    author_nationality: null,
    first_published_year: year,
    original_publication: original,
    pg_copyright_note: i.note.note,
    pg_copyright_field: i.page.pgCopyright,
    pg_loc_class: i.page.locClass,
    harvest: {
      signals: {
        pg_downloads_30d: i.page.downloads30d ?? i.entry.downloads ?? 0,
        [`pg_shelf_rank_${i.shelf.key}`]: i.shelfRank,
      },
      scopes: i.scopes,
      harvested_at: i.harvestedAt,
    },
  }
  if (illustrators.length) meta.illustrators = illustrators
  return {
    source: 'gutenberg',
    source_id: String(i.entry.id),
    title,
    author: authorName,
    author_birth_year: author?.birth ?? null,
    author_death_year: author?.death ?? null,
    language: 'en',
    genre: i.shelf.genre,
    subjects: i.page.subjects,
    popularity_rank: null,
    cover_url: null,
    source_url: url,
    published_year: year,
    word_count: null,
    description: null,
    est_v_level: null,
    curation_meta: meta,
  }
}
