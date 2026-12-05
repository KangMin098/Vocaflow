// apps/web/src/lib/library/seed-fetchers/owid.ts
//
// Our World in Data 카탈로그 수확 — 글(article·topic page) 메타만. 사이트 표시: "articles … licensed under CC BY, unless stated otherwise".
//   목록: /sitemap.xml 의 최상위 경로(/grapher·/data-insights·/profile 등 하위 경로 제외) + lastmod(최신성 신호).
//   항목: 각 페이지 HTML 의 og:title · meta description · citation_author · 임베드 JSON 의 문서 type·publishedAt
//         · 하단 creativecommons 링크(라이선스 근거). 제3자 데이터·차트는 excluded_parts 로 표시.
//   robots.txt 는 전 경로 허용(크롤 지연 없음) → 호출자가 1초 간격.

import { decodeEntities } from './http'
import { attribution, isoDay, yearOf, type CatalogRow } from './cc-catalog-row'

export interface OwidSitemapEntry {
  slug: string
  url: string
  lastmod: string | null
}

const SKIP = new Set(['explorers', 'search', 'donate', 'subscribe', 'team', 'about', 'faqs', 'funding', 'jobs', 'privacy-policy', 'organization', 'history', 'teaching', 'latest', 'feedback', 'sdgs', 'charts', 'data', 'coverage'])

export function parseOwidSitemap(xml: string): OwidSitemapEntry[] {
  const out: OwidSitemapEntry[] = []
  for (const block of xml.split('<url>').slice(1)) {
    const url = /<loc>([^<]+)<\/loc>/.exec(block)?.[1]?.trim()
    if (!url) continue
    const m = /^https:\/\/ourworldindata\.org\/([^/?#]+)$/.exec(url)
    if (!m || SKIP.has(m[1]!)) continue
    out.push({ slug: m[1]!, url, lastmod: /<lastmod>([^<]+)<\/lastmod>/.exec(block)?.[1] ?? null })
  }
  return out
}

export interface OwidPageMeta {
  title: string | null
  description: string | null
  authors: string[]
  doc_type: string | null
  published_at: string | null
  license_url: string | null
}

function meta(html: string, attr: 'name' | 'property', key: string): string[] {
  const re = new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`, 'g')
  return [...html.matchAll(re)].map((m) => decodeEntities(m[1]!))
}

export function parseOwidPage(html: string): OwidPageMeta {
  const type = /"type":"(article|linear-topic-page|topic-page|data-insight|about-page|author|fragment|homepage)"/.exec(html)?.[1] ?? null
  const lic = /https?:\/\/creativecommons\.org\/licenses\/by\/(\d\.\d)\/?/.exec(html)
  return {
    title: meta(html, 'property', 'og:title')[0] ?? null,
    description: meta(html, 'name', 'description')[0] ?? null,
    authors: meta(html, 'name', 'citation_author'),
    doc_type: type,
    published_at: /"publishedAt":"([^"]+)"/.exec(html)?.[1] ?? null,
    license_url: lic ? `https://creativecommons.org/licenses/by/${lic[1]}/` : null,
  }
}

export function owidLicense(p: OwidPageMeta, html: string): string | null {
  if (p.license_url) return `CC BY ${/by\/(\d\.\d)/.exec(p.license_url)![1]}`
  return /licensed under CC BY/i.test(html) ? 'CC BY' : null
}

export function owidToRow(e: OwidSitemapEntry, p: OwidPageMeta, license: string | null, opts: { rank: number; now: Date; scope: string }): CatalogRow {
  const title = p.title ?? e.slug
  const author = p.authors.length ? p.authors.join('; ') : null
  const year = yearOf(p.published_at) ?? yearOf(e.lastmod)
  return {
    source: 'owid',
    source_id: e.slug,
    title,
    author,
    author_birth_year: null,
    author_death_year: null,
    language: 'en',
    genre: 'Data journalism / explainer',
    subjects: ['data', 'global-development', ...(p.doc_type ? [p.doc_type] : [])],
    popularity_rank: opts.rank,
    cover_url: null,
    source_url: e.url,
    published_year: yearOf(p.published_at),
    word_count: null,
    description: p.description,
    est_v_level: null,
    curation_meta: {
      license,
      license_url: p.license_url,
      license_basis: 'page footer: "licensed under CC BY, unless stated otherwise"',
      attribution_text: attribution({ title, author, site: 'Our World in Data', license, url: e.url }),
      content_type: 'article',
      owid_doc_type: p.doc_type,
      origin_country: 'GB',
      author_nationality: null,
      first_published_year: year,
      excluded_parts: ['third-party data and charts (sources credited per chart)', 'embedded images with own credits'],
      harvest: { signals: { recency_rank: opts.rank }, scopes: [`owid:${opts.scope}`], harvested_at: isoDay(opts.now) },
    },
  }
}
