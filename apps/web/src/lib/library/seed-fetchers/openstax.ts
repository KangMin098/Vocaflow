// apps/web/src/lib/library/seed-fetchers/openstax.ts
//
// OpenStax 카탈로그 수확 — 책별 라이선스(CC BY / CC BY-NC-SA …)를 CMS 에서 그대로 읽어 챕터 단위 행으로 편다.
//   책 목록: /apps/cms/api/v2/pages/?type=books.Book&fields=title,authors,license_name,license_url,license_version,book_state,book_subjects,publish_date,description
//   챕터: REX 사이트맵 /rex/sitemaps/<slug>.xml 의 /pages/<N>-introduction · /pages/<N>-<M>-<section> 로 묶는다.
//     (/apps/archive 는 robots.txt Disallow — TOC JSON 을 쓰지 않는다)
//   챕터 제목은 사이트맵에 없다 → 'Chapter N' + 절 제목(슬러그 복원)을 description 에 담는다.
//   NC·ND 책도 행은 넣는다 — 판정은 rights 단계.

import { stripHtml } from './http'
import { attribution, isoDay, yearOf, type CatalogRow } from './cc-catalog-row'

export interface OpenStaxBook {
  id: number
  meta: { slug: string; html_url?: string; first_published_at?: string | null; locale?: string }
  title: string
  description?: string | null
  publish_date?: string | null
  book_state?: string | null
  license_name?: string | null
  license_url?: string | null
  license_version?: string | null
  book_subjects?: Array<{ subject_name: string }> | null
  authors?: Array<{ value: { name: string; senior_author?: boolean } }> | null
}

export interface OpenStaxChapter {
  number: number
  introUrl: string
  sections: string[]
}

/** 'introduction-to-the-cell' → 'Introduction to the Cell' 같은 대략적 복원(관사·전치사는 소문자) */
export function titleFromSlug(slug: string): string {
  const small = new Set(['a', 'an', 'the', 'of', 'and', 'or', 'in', 'on', 'to', 'for', 'at', 'by', 'with', 'from', 'as', 'vs'])
  return slug
    .split('-')
    .filter(Boolean)
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
}

/** REX 사이트맵 → 챕터 목록(번호순). 'N-introduction' 이 있는 번호만 챕터로 본다 */
export function parseRexSitemapChapters(xml: string, slug: string): OpenStaxChapter[] {
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!)
  const prefix = `https://openstax.org/books/${slug}/pages/`
  const chapters = new Map<number, OpenStaxChapter>()
  for (const loc of locs) {
    if (!loc.startsWith(prefix)) continue
    const page = loc.slice(prefix.length)
    const intro = /^(\d+)-introduction$/.exec(page)
    if (intro) {
      const n = Number(intro[1])
      const ch = chapters.get(n) ?? { number: n, introUrl: loc, sections: [] }
      ch.introUrl = loc
      chapters.set(n, ch)
      continue
    }
    const sec = /^(\d+)-(\d+)-(.+)$/.exec(page)
    if (sec) {
      const n = Number(sec[1])
      const ch = chapters.get(n) ?? { number: n, introUrl: '', sections: [] }
      ch.sections.push(titleFromSlug(sec[3]!))
      chapters.set(n, ch)
    }
  }
  return [...chapters.values()].filter((c) => c.introUrl).sort((a, b) => a.number - b.number)
}

/** 'Creative Commons Attribution-NonCommercial-ShareAlike License' + '4.0' → 'CC BY-NC-SA 4.0' */
export function openStaxLicense(name: string | null | undefined, version: string | null | undefined): string | null {
  if (!name) return null
  const parts: string[] = []
  if (/Attribution/i.test(name)) parts.push('BY')
  if (/NonCommercial/i.test(name)) parts.push('NC')
  if (/NoDerivatives|NoDerivs/i.test(name)) parts.push('ND')
  if (/ShareAlike/i.test(name)) parts.push('SA')
  if (!/Creative Commons/i.test(name) || !parts.length) return name
  return `CC ${parts.join('-')}${version ? ` ${version}` : ''}`
}

export function openStaxChapterToRow(
  book: OpenStaxBook,
  ch: OpenStaxChapter,
  opts: { bookRank: number; chapterCount: number; now: Date; scope: string },
): CatalogRow {
  const license = openStaxLicense(book.license_name, book.license_version)
  const authors = (book.authors ?? []).filter((a) => a.value.senior_author).map((a) => a.value.name)
  const author = authors.length ? authors.join('; ') : 'OpenStax'
  const title = `${book.title} — Chapter ${ch.number}`
  const year = yearOf(book.publish_date ?? book.meta.first_published_at ?? null)
  const sections = ch.sections.slice(0, 12)
  return {
    source: 'openstax',
    source_id: `${book.meta.slug}#${ch.number}`,
    title,
    author,
    author_birth_year: null,
    author_death_year: null,
    language: 'en',
    genre: 'Textbook chapter',
    subjects: ['textbook', ...(book.book_subjects ?? []).map((s) => s.subject_name)].filter((v, i, a) => a.indexOf(v) === i),
    popularity_rank: null,
    cover_url: null,
    source_url: ch.introUrl,
    published_year: year,
    word_count: null,
    description: sections.length ? `Sections: ${sections.join('; ')}` : book.description ? stripHtml(book.description).slice(0, 400) : null,
    est_v_level: null,
    curation_meta: {
      license,
      license_url: book.license_url ?? null,
      license_raw: book.license_name ?? null,
      attribution_text: attribution({ title, author, site: 'OpenStax (Rice University)', license, url: ch.introUrl }),
      content_type: 'chapter',
      origin_country: 'US',
      author_nationality: null,
      first_published_year: year,
      book: { slug: book.meta.slug, title: book.title, state: book.book_state ?? null, chapters: opts.chapterCount },
      excluded_parts: ['third-party images/figures with separate credits'],
      harvest: {
        signals: { book_rank: opts.bookRank, chapter: ch.number, sections: ch.sections.length },
        scopes: [`openstax:${opts.scope}`],
        harvested_at: isoDay(opts.now),
      },
    },
  }
}
