// apps/web/src/lib/library/seed-fetchers/global-voices.ts
//
// Global Voices(globalvoices.org) 카탈로그 수확 — 시민 저널리즘 기사, 사이트 표시 라이선스 CC BY 3.0.
//   메타: WordPress REST /wp-json/wp/v2/posts?per_page=100&page=N&_embed=wp:term (최신순)
//   저자: REST 의 users 는 401 → RSS /feed/?paged=N 의 dc:creator 를 링크로 맞춘다.
//   본문은 저장하지 않는다 — content 는 단어 수·사진/인용/임베드 개수·제휴 재게재 문구 탐지에만 쓴다.
//   robots.txt Crawl-delay: 10 → 요청 간격은 호출자(harvest 스크립트)가 10초로 둔다.
//   라이선스는 항목 필드가 없어 페이지 하단 표시(creativecommons.org/licenses/by/3.0)를 근거로 기록하고,
//   제휴 매체 재게재로 보이는 글은 partner_republish=true 로 남긴다(판정은 rights 단계).

import { decodeEntities, stripHtml } from './http'
import { attribution, isoDay, yearOf, type CatalogRow } from './cc-catalog-row'

export const GV_LICENSE = 'CC BY 3.0'
export const GV_LICENSE_URL = 'https://creativecommons.org/licenses/by/3.0/'

export interface GvPost {
  id: number
  date: string | null
  slug: string
  link: string
  title: { rendered: string }
  excerpt?: { rendered: string } | null
  content?: { rendered: string } | null
  _embedded?: { 'wp:term'?: Array<Array<{ name: string; taxonomy: string }>> } | null
}

/** RSS 의 <item> 에서 link → dc:creator */
export function parseGvFeedAuthors(xml: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const item of xml.split('<item>').slice(1)) {
    const link = /<link>([^<]+)<\/link>/.exec(item)?.[1]?.trim()
    const creator = /<dc:creator><!\[CDATA\[([^\]]*)\]\]><\/dc:creator>/.exec(item)?.[1]?.trim()
    if (link && creator) out.set(link, decodeEntities(creator))
  }
  return out
}

const PARTNER_RE = /(originally (?:published|appeared)|is republished|republished (?:here|on global voices|under)|content[- ]sharing agreement|partnership with)/i

export function gvContentStats(html: string): {
  word_count: number
  images: number
  blockquotes: number
  embeds: number
  partner_republish: boolean
} {
  const text = stripHtml(html)
  return {
    word_count: text ? text.split(' ').length : 0,
    images: (html.match(/<img\b/gi) ?? []).length,
    blockquotes: (html.match(/<blockquote\b/gi) ?? []).length,
    embeds: (html.match(/<iframe\b/gi) ?? []).length,
    partner_republish: PARTNER_RE.test(text),
  }
}

export function gvPostToRow(p: GvPost, opts: { rank: number; author: string | null; now: Date; scope: string }): CatalogRow {
  const title = stripHtml(p.title.rendered)
  const terms = (p._embedded?.['wp:term'] ?? []).flat()
  const subjects = terms
    .filter((t) => t?.taxonomy === 'category' && typeof t.name === 'string')
    .map((t) => decodeEntities(t.name))
    .filter((n) => n !== 'English')
  const stats = gvContentStats(p.content?.rendered ?? '')
  const excluded: string[] = []
  if (stats.images) excluded.push(`photos/images (${stats.images}) — 별도 저작자 표시, 본문 라이선스와 분리`)
  if (stats.blockquotes) excluded.push(`quoted third-party material (${stats.blockquotes} blockquotes — 트윗·외부 인용)`)
  if (stats.embeds) excluded.push(`embedded media (${stats.embeds} iframes)`)
  const year = yearOf(p.date)
  return {
    source: 'global_voices',
    source_id: String(p.id),
    title,
    author: opts.author,
    author_birth_year: null,
    author_death_year: null,
    language: 'en',
    genre: 'News / citizen media',
    subjects,
    popularity_rank: opts.rank,
    cover_url: null,
    source_url: p.link,
    published_year: year,
    word_count: stats.word_count || null,
    description: p.excerpt?.rendered ? stripHtml(p.excerpt.rendered) || null : null,
    est_v_level: null,
    curation_meta: {
      license: GV_LICENSE,
      license_url: GV_LICENSE_URL,
      license_basis: 'site footer CC BY 3.0 notice (no per-post license field)',
      attribution_text: attribution({ title, author: opts.author, site: 'Global Voices', license: GV_LICENSE, url: p.link }),
      content_type: 'article',
      origin_country: null,
      author_nationality: null,
      first_published_year: year,
      excluded_parts: ['photos/images', 'third-party quotes & embeds', ...excluded],
      partner_republish: stats.partner_republish,
      harvest: { signals: { recency_rank: opts.rank }, scopes: [`global_voices:${opts.scope}`], harvested_at: isoDay(opts.now) },
    },
  }
}
