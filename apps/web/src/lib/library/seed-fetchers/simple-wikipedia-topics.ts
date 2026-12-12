// apps/web/src/lib/library/seed-fetchers/simple-wikipedia-topics.ts
//
// Simple English Wikipedia 주제 선별 카탈로그 — 조회수 상위(Wikimedia Pageviews API top) 문서 중
// 과학·역사·인물·문화로 분류되는 것만 고른다. 목록·메타데이터만(본문 안 받음).
//   1) GET wikimedia.org/api/rest_v1/metrics/pageviews/top/simple.wikipedia/all-access/YYYY/MM/all-days (월별 상위 1000)
//   2) MediaWiki API(prop=categories|revisions|extracts|pageprops)로 분류·리비전 id·요약 한두 문장
// 기존 simple-wikipedia.ts(카테고리·검색 탐색용 SourceFetcher)는 조회수 신호·리비전을 안 다뤄 따로 둔다.
// 라이선스: 위키백과 본문은 CC BY-SA 4.0(2023-06 이후 판 · 사이트 바닥글). 리비전 id 를 남겨 그 판에 귀속한다.

import type { CatalogRow } from './scp-wiki'
import type { HttpGet } from './http'

export const SIMPLE_API = 'https://simple.wikipedia.org/w/api.php'
export const SIMPLE_LICENSE = 'CC BY-SA 4.0'
export const SIMPLE_LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/4.0/'
export const SIMPLE_LICENSE_EVIDENCE =
  'simple.wikipedia.org page footer: "Text is available under the Creative Commons Attribution-ShareAlike 4.0 License" (https://simple.wikipedia.org/wiki/Wikipedia:Copyrights)'

export type Topic = 'people' | 'science' | 'history' | 'culture'

export function pageviewsTopUrl(year: number, month: number): string {
  return `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/simple.wikipedia/all-access/${year}/${String(month).padStart(2, '0')}/all-days`
}

export function parsePageviewsTop(json: unknown): Array<{ article: string; views: number }> {
  const j = json as { items?: Array<{ articles?: Array<{ article: string; views: number }> }> }
  return j.items?.[0]?.articles ?? []
}

const UNSUITABLE = /\b(sex|sexual|xvideo|ejaculat|intercourse|porn|pornograph|erotic|nud(e|ity)|penis|vagina|masturbat|fetish|orgasm|prostitut)/i

/** 문서 제목만으로 걸러지는 것: 이름공간·대문·목록·성적 주제. */
export function skipTitle(article: string): string | null {
  const t = article.replace(/_/g, ' ')
  if (t === 'Main Page' || t.includes(':')) return 'non_article'
  if (/^(List|Lists|Timeline) of /i.test(t)) return 'list'
  if (UNSUITABLE.test(t)) return 'unsuitable'
  return null
}

const TOPIC_RULES: Array<[Topic, RegExp]> = [
  ['people', /\b\d{3,4}s? births\b|\b\d{3,4}s? deaths\b|\bLiving people\b/i],
  ['science', /physic|chemi|biolog|astronom|planet|star|galax|animal|mammal|bird|reptile|insect|fish|plant|disease|medic|anatom|mathemat|scien|chemical element|geolog|volcan|weather|climate|ecolog|evolution|computer|technolog|invent|space|genetic|energy/i],
  ['history', /histor|\bwars?\b|battle|empire|dynast|centur|revolution|ancient|kingdom|civilization|archaeolog|medieval|colonial|independence/i],
  ['culture', /music|film|movie|art\b|arts\b|paint|literat|novel|poet|religio|mytholog|language|sport|football|food|cuisine|culture|festival|holiday|game|architect|dance|television|theatre|theater|philosoph/i],
]

/** 카테고리 이름으로 주제를 정한다. 인물(생몰 분류)이 가장 확실하므로 먼저 본다. 해당 없음 → null. */
export function classifyTopic(categories: string[]): Topic | null {
  const names = categories.map((c) => c.replace(/^Category:/, ''))
  if (names.some((n) => UNSUITABLE.test(n))) return null
  for (const [topic, re] of TOPIC_RULES) if (names.some((n) => re.test(n))) return topic
  return null
}

export function lifeYears(categories: string[]): { birth: number | null; death: number | null } {
  const y = (re: RegExp) => {
    for (const c of categories) {
      const m = c.match(re)
      if (m) return Number(m[1])
    }
    return null
  }
  return { birth: y(/^Category:(\d{3,4}) births$/), death: y(/^Category:(\d{3,4}) deaths$/) }
}

export interface SimplePage {
  pageid: number
  title: string
  missing?: boolean
  categories?: Array<{ title: string }>
  revisions?: Array<{ revid: number; timestamp: string }>
  extract?: string
  pageprops?: { disambiguation?: string }
}

export function parseSimplePages(json: unknown): SimplePage[] {
  const j = json as { query?: { pages?: SimplePage[] } }
  return j.query?.pages ?? []
}

export function simplePagesUrl(titles: string[]): string {
  const u = new URL(SIMPLE_API)
  const p: Record<string, string> = {
    action: 'query',
    format: 'json',
    formatversion: '2',
    titles: titles.join('|'),
    prop: 'categories|revisions|extracts|pageprops',
    clshow: '!hidden',
    cllimit: 'max',
    rvprop: 'ids|timestamp',
    exintro: '1',
    explaintext: '1',
    exsentences: '2',
    exlimit: '20',
    ppprop: 'disambiguation',
    redirects: '1',
  }
  for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v)
  return u.toString()
}

export function simplePageToRow(
  p: SimplePage,
  views: number,
  scopes: string[],
  harvestedAt: string,
): { row: CatalogRow | null; skip: string | null } {
  if (p.missing) return { row: null, skip: 'missing' }
  if (p.pageprops?.disambiguation !== undefined) return { row: null, skip: 'disambiguation' }
  const cats = (p.categories ?? []).map((c) => c.title)
  const topic = classifyTopic(cats)
  if (!topic) return { row: null, skip: 'off_topic' }
  const rev = p.revisions?.[0]
  const slug = p.title.replace(/ /g, '_')
  const url = `https://simple.wikipedia.org/wiki/${encodeURIComponent(slug)}`
  const permalink = rev ? `https://simple.wikipedia.org/w/index.php?oldid=${rev.revid}` : null
  const life = topic === 'people' ? lifeYears(cats) : { birth: null, death: null }
  return {
    skip: null,
    row: {
      source: 'simple_wikipedia',
      source_id: slug,
      title: p.title,
      author: 'Simple English Wikipedia contributors',
      // 문서 주제 인물의 생몰년이 아니라 저작자 정보 칸이므로 비운다(기여자 집단 — 사망연도 개념 없음).
      author_birth_year: null,
      author_death_year: null,
      language: 'en',
      genre: topic,
      subjects: [topic, ...cats.map((c) => c.replace(/^Category:/, '')).slice(0, 12)],
      popularity_rank: null,
      cover_url: null,
      source_url: url,
      published_year: null,
      word_count: null,
      description: p.extract?.trim() || null,
      est_v_level: null,
      curation_meta: {
        license: SIMPLE_LICENSE,
        license_url: SIMPLE_LICENSE_URL,
        license_evidence: SIMPLE_LICENSE_EVIDENCE,
        attribution_text: `"${p.title}", Simple English Wikipedia contributors, ${url} (revision ${rev?.revid ?? 'unknown'}), licensed under ${SIMPLE_LICENSE} (${SIMPLE_LICENSE_URL})`,
        content_type: 'article',
        share_alike: true,
        origin_country: null,
        author_nationality: null,
        first_published_year: null,
        wiki_revision_id: rev?.revid ?? null,
        wiki_revision_timestamp: rev?.timestamp ?? null,
        wiki_permalink: permalink,
        wiki_pageid: p.pageid,
        topic,
        subject_life_years: topic === 'people' ? life : undefined,
        harvest: { signals: { pageviews: views }, scopes, harvested_at: harvestedAt },
      },
    },
  }
}

export interface SimpleHarvestOptions {
  get: HttpGet
  sleep: (ms: number) => Promise<void>
  now: Date
  months: Array<{ year: number; month: number }>
  want: number
  /** 한 주제가 전체의 이 비율을 넘지 않게 한다(주제 다양성). */
  maxTopicShare?: number
}

async function json(get: HttpGet, url: string): Promise<unknown> {
  const r = await get(url, { accept: 'application/json', timeoutMs: 30_000 })
  if (r.status < 200 || r.status >= 300) throw new Error(`HTTP ${r.status} ${url}`)
  return JSON.parse(r.text)
}

export async function harvestSimpleWikipedia(o: SimpleHarvestOptions) {
  const harvestedAt = o.now.toISOString().slice(0, 10)
  const views = new Map<string, number>()
  const scopes = o.months.map((m) => `simple_wikipedia:pageviews-top:${m.year}-${String(m.month).padStart(2, '0')}`)
  for (const m of o.months) {
    for (const a of parsePageviewsTop(await json(o.get, pageviewsTopUrl(m.year, m.month)))) {
      views.set(a.article, (views.get(a.article) ?? 0) + a.views)
    }
    await o.sleep(1000)
  }
  const skips: Record<string, number> = {}
  const bump = (k: string) => (skips[k] = (skips[k] ?? 0) + 1)
  const ranked = [...views.entries()].sort((a, b) => b[1] - a[1]).filter(([a]) => {
    const s = skipTitle(a)
    if (s) bump(s)
    return !s
  })
  const cap = Math.ceil(o.want * (o.maxTopicShare ?? 0.4))
  const perTopic: Record<string, number> = {}
  const rows: CatalogRow[] = []
  const seen = new Set<string>()
  for (let i = 0; i < ranked.length && rows.length < o.want; i += 20) {
    const batch = ranked.slice(i, i + 20)
    const byTitle = new Map(batch.map(([a, v]) => [a.replace(/_/g, ' '), v]))
    const body = json(o.get, simplePagesUrl(batch.map(([a]) => a.replace(/_/g, ' '))))
    const j = (await body) as { query?: { pages?: SimplePage[]; redirects?: Array<{ from: string; to: string }> } }
    for (const r of j.query?.redirects ?? []) {
      if (byTitle.has(r.from) && !byTitle.has(r.to)) byTitle.set(r.to, byTitle.get(r.from)!)
    }
    for (const p of parseSimplePages(j)) {
      const res = simplePageToRow(p, byTitle.get(p.title) ?? 0, scopes, harvestedAt)
      if (!res.row) {
        bump(res.skip ?? 'unknown')
        continue
      }
      const t = res.row.genre!
      if (seen.has(res.row.source_id)) continue
      if ((perTopic[t] ?? 0) >= cap) {
        bump('topic_cap')
        continue
      }
      seen.add(res.row.source_id)
      perTopic[t] = (perTopic[t] ?? 0) + 1
      rows.push(res.row)
      if (rows.length >= o.want) break
    }
    await o.sleep(1000)
  }
  const pv = (r: CatalogRow) => (r.curation_meta.harvest as { signals: { pageviews: number } }).signals.pageviews
  rows.sort((a, b) => pv(b) - pv(a))
  rows.forEach((r, i) => (r.popularity_rank = i + 1))
  return { rows, skips, perTopic, candidates: views.size }
}
