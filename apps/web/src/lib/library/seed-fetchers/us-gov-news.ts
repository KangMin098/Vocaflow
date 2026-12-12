// apps/web/src/lib/library/seed-fetchers/us-gov-news.ts
//
// 미국 연방기관 글 카탈로그 수확 — NASA(nasa.gov WordPress REST) · VOA Learning English(RSS).
//   라이선스는 'US Government work' 류 표기를 그대로 남긴다 — 미국 밖 저작권·제3자 사진/통신사 기사 혼입 때문에
//   메인 rights 단계가 hold 로 처리한다(여기서는 판정하지 않는다).
//   NASA: /wp-json/wp/v2/posts?per_page=100&page=N&_embed=wp:term (robots Crawl-delay 1)
//   VOA:  learningenglish.voanews.com/rssfeeds 의 /api/<zone> RSS 묶음(각 ~20건) → 링크로 중복 제거.

import { decodeEntities, stripHtml } from './http'
import { attribution, isoDay, yearOf, type CatalogRow } from './cc-catalog-row'

export const NASA_LICENSE = 'US Government work (NASA; 17 U.S.C. §105 — third-party content excepted)'
export const VOA_LICENSE = 'US Government work (VOA; 17 U.S.C. §105 — AP/Reuters/third-party content excepted)'

export interface NasaPost {
  id: number
  date: string | null
  link: string
  title: { rendered: string }
  excerpt?: { rendered: string } | null
  _embedded?: { 'wp:term'?: Array<Array<{ name: string; taxonomy: string }>> } | null
}

export function nasaPostToRow(p: NasaPost, opts: { rank: number; now: Date; scope: string }): CatalogRow {
  const title = stripHtml(p.title.rendered)
  const terms = (p._embedded?.['wp:term'] ?? []).flat().filter((t) => typeof t?.name === 'string').map((t) => decodeEntities(t.name))
  const year = yearOf(p.date)
  return {
    source: 'nasa',
    source_id: String(p.id),
    title,
    author: 'NASA',
    author_birth_year: null,
    author_death_year: null,
    language: 'en',
    genre: 'Science news',
    subjects: ['space', 'science', ...terms].filter((v, i, a) => a.indexOf(v) === i).slice(0, 12),
    popularity_rank: opts.rank,
    cover_url: null,
    source_url: p.link,
    published_year: year,
    word_count: null,
    description: p.excerpt?.rendered ? stripHtml(p.excerpt.rendered).replace(/\s*\[…\]$/, '…') || null : null,
    est_v_level: null,
    curation_meta: {
      license: NASA_LICENSE,
      license_url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
      attribution_text: attribution({ title, author: 'NASA', site: 'nasa.gov', license: 'US Government work', url: p.link }),
      content_type: 'article',
      origin_country: 'US',
      author_nationality: 'US',
      first_published_year: year,
      excluded_parts: ['images/video (may include third-party or partner credits)'],
      harvest: { signals: { recency_rank: opts.rank }, scopes: [`nasa:${opts.scope}`], harvested_at: isoDay(opts.now) },
    },
  }
}

export interface VoaItem {
  title: string
  link: string
  pubDate: string | null
  category: string | null
  description: string | null
}

/** 피드 페이지에서 /api/<zone> 링크 목록 */
export function parseVoaFeedList(html: string): string[] {
  const out = new Set<string>()
  for (const m of html.matchAll(/href="(\/api\/[a-z0-9_-]*)"/gi)) out.add(`https://learningenglish.voanews.com${m[1]}`)
  return [...out]
}

export function parseVoaRss(xml: string): VoaItem[] {
  const items: VoaItem[] = []
  for (const block of xml.split('<item>').slice(1)) {
    const get = (tag: string) => {
      const m = new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`).exec(block)
      const v = m?.[1]?.trim()
      return v ? decodeEntities(v) : null
    }
    const title = get('title')
    const link = get('link')
    if (!title || !link) continue
    items.push({ title, link, pubDate: get('pubDate'), category: get('category'), description: get('description') })
  }
  return items
}

export function voaItemToRow(it: VoaItem, opts: { rank: number; now: Date; scope: string }): CatalogRow {
  const id = /\/a\/(?:[^/]*-)?(\d+)\.html/.exec(it.link)?.[1] ?? it.link
  const d = it.pubDate ? new Date(it.pubDate) : null
  const year = d && !Number.isNaN(d.getTime()) ? d.getUTCFullYear() : null
  const isVideo = /video/i.test(`${it.title} ${it.category ?? ''}`)
  return {
    source: 'voa_learning',
    source_id: id,
    title: it.title,
    author: 'VOA Learning English',
    author_birth_year: null,
    author_death_year: null,
    language: 'en',
    genre: it.category,
    subjects: ['learning-english', ...(it.category ? [it.category] : []), ...(isVideo ? ['video'] : [])],
    popularity_rank: opts.rank,
    cover_url: null,
    source_url: it.link,
    published_year: year,
    word_count: null,
    description: it.description ? stripHtml(it.description) || null : null,
    est_v_level: null,
    curation_meta: {
      license: VOA_LICENSE,
      license_url: 'https://learningenglish.voanews.com/p/6861.html',
      attribution_text: attribution({ title: it.title, author: 'VOA Learning English', site: 'Voice of America', license: 'US Government work', url: it.link }),
      content_type: 'article',
      origin_country: 'US',
      author_nationality: 'US',
      first_published_year: year,
      media_kind: isVideo ? 'video' : 'text',
      excluded_parts: ['photos/audio/video', 'wire-service (AP/Reuters) material if credited'],
      harvest: { signals: { recency_rank: opts.rank }, scopes: [`voa_learning:${opts.scope}`], harvested_at: isoDay(opts.now) },
    },
  }
}
