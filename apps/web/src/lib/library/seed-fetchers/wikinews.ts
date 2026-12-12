// apps/web/src/lib/library/seed-fetchers/wikinews.ts
//
// English Wikinews(en.wikinews.org) 카탈로그 수확기 — Category:Published 기사만, 최신순 + 주제 다양성.
// 목록·메타데이터만(본문·이미지 안 받음). Wikinews 는 2026 년 폐쇄 공지 뒤에도 보관본이 읽힌다.
// 라이선스(Wikinews:Copyright 정본): 2024-12-16 이후 게시 → CC BY 4.0 · 2005-09-25 ~ 2024-12-15 → CC BY 2.5 ·
//   2005-09-25 이전 → Public Domain. 게시일은 기사의 날짜 분류(예: Category:April 24, 2026)로 읽고, 못 읽으면 license=null.
// jsonl 전용 — library_seed_catalog source CHECK 에 'wikinews' 가 없다.

import type { CatalogRow } from './scp-wiki'
import type { HttpGet } from './http'

export const WIKINEWS_API = 'https://en.wikinews.org/w/api.php'
export const WIKINEWS_LICENSE_EVIDENCE =
  'https://en.wikinews.org/wiki/Wikinews:Copyright — after 2024-12-16 CC BY 4.0; 2005-09-25..2024-12-15 CC BY 2.5; before 2005-09-25 public domain. Attribution: "Wikinews".'

/** Wikinews 주제 분류(상위 범주). 앞에 있을수록 대표 주제로 우선한다. */
export const WIKINEWS_TOPICS = [
  'Science and technology',
  'Health',
  'Environment',
  'Culture and entertainment',
  'Sports',
  'Education',
  'Economy and business',
  'Weather',
  'Disasters and accidents',
  'Politics and conflicts',
  'Crime and law',
  'Wackynews',
  'Obituaries',
] as const

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** 날짜 분류 「Category:April 24, 2026」 → '2026-04-24'. 여러 개면 가장 이른 날(최초 게시일). */
export function publishDate(categories: string[]): string | null {
  const dates: string[] = []
  for (const c of categories) {
    const m = c.match(/^Category:([A-Z][a-z]+) (\d{1,2}), (\d{4})$/)
    if (!m) continue
    const mi = MONTHS.indexOf(m[1])
    if (mi < 0) continue
    dates.push(`${m[3]}-${String(mi + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`)
  }
  return dates.sort()[0] ?? null
}

export function wikinewsLicense(date: string | null): { license: string | null; license_url: string | null } {
  if (!date) return { license: null, license_url: null }
  if (date >= '2024-12-16') return { license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/' }
  if (date >= '2005-09-25') return { license: 'CC BY 2.5', license_url: 'https://creativecommons.org/licenses/by/2.5/' }
  return { license: 'Public Domain', license_url: null }
}

export function primaryTopic(categories: string[]): string | null {
  const names = new Set(categories.map((c) => c.replace(/^Category:/, '')))
  return WIKINEWS_TOPICS.find((t) => names.has(t)) ?? null
}

export interface WikinewsPage {
  pageid: number
  title: string
  missing?: boolean
  categories?: Array<{ title: string }>
  extract?: string
  lastrevid?: number
  length?: number
}

export function publishedListUrl(cont: string | null): string {
  const u = new URL(WIKINEWS_API)
  const p: Record<string, string> = {
    action: 'query',
    format: 'json',
    list: 'categorymembers',
    cmtitle: 'Category:Published',
    cmsort: 'timestamp',
    cmdir: 'desc',
    cmlimit: '500',
    cmnamespace: '0',
  }
  for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v)
  if (cont) u.searchParams.set('cmcontinue', cont)
  return u.toString()
}

export function parsePublishedList(json: unknown): { pages: Array<{ pageid: number; title: string }>; cont: string | null } {
  const j = json as { query?: { categorymembers?: Array<{ pageid: number; title: string }> }; continue?: { cmcontinue?: string } }
  return { pages: j.query?.categorymembers ?? [], cont: j.continue?.cmcontinue ?? null }
}

export function wikinewsPagesUrl(pageids: number[]): string {
  const u = new URL(WIKINEWS_API)
  const p: Record<string, string> = {
    action: 'query',
    format: 'json',
    formatversion: '2',
    pageids: pageids.join('|'),
    prop: 'categories|extracts|info',
    clshow: '!hidden',
    cllimit: 'max',
    exintro: '1',
    explaintext: '1',
    exsentences: '2',
    exlimit: '20',
  }
  for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v)
  return u.toString()
}

export function parseWikinewsPages(json: unknown): WikinewsPage[] {
  const j = json as { query?: { pages?: WikinewsPage[] } }
  return j.query?.pages ?? []
}

/** 요약 앞의 날짜 줄(「Friday, April 24, 2026」)을 떼어낸다. */
export function cleanExtract(s: string | undefined): string | null {
  if (!s) return null
  const t = s.replace(/^\s*[A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}, \d{4}\s*/, '').replace(/\s+/g, ' ').trim()
  return t || null
}

export function wikinewsPageToRow(p: WikinewsPage, harvestedAt: string): { row: CatalogRow | null; skip: string | null } {
  if (p.missing) return { row: null, skip: 'missing' }
  const cats = (p.categories ?? []).map((c) => c.title)
  if (!cats.includes('Category:Published')) return { row: null, skip: 'not_published' }
  const topic = primaryTopic(cats)
  if (!topic) return { row: null, skip: 'no_topic' }
  const date = publishDate(cats)
  const lic = wikinewsLicense(date)
  const slug = p.title.replace(/ /g, '_')
  const url = `https://en.wikinews.org/wiki/${encodeURIComponent(slug)}`
  const year = date ? Number(date.slice(0, 4)) : null
  const subjects = cats
    .map((c) => c.replace(/^Category:/, ''))
    .filter((c) => !/^(Published|Archived|[A-Z][a-z]+ \d{1,2}, \d{4})$/.test(c))
  return {
    skip: null,
    row: {
      source: 'wikinews',
      source_id: String(p.pageid),
      title: p.title,
      author: 'Wikinews contributors',
      author_birth_year: null,
      author_death_year: null,
      language: 'en',
      genre: topic,
      subjects: subjects.slice(0, 15),
      popularity_rank: null,
      cover_url: null,
      source_url: url,
      published_year: year,
      word_count: null,
      description: cleanExtract(p.extract),
      est_v_level: null,
      curation_meta: {
        license: lic.license,
        license_url: lic.license_url,
        license_evidence: WIKINEWS_LICENSE_EVIDENCE,
        attribution_text: `"${p.title}", Wikinews (Wikinews contributors), published ${date ?? 'unknown date'}, ${url}${lic.license ? `, licensed under ${lic.license}${lic.license_url ? ` (${lic.license_url})` : ''}` : ''}`,
        content_type: 'article',
        share_alike: false,
        origin_country: null,
        author_nationality: null,
        first_published_year: year,
        published_date: date,
        topic,
        wiki_revision_id: p.lastrevid ?? null,
        wiki_pageid: p.pageid,
        images_excluded: true,
        harvest: { signals: { recency_date: date ? Number(date.replace(/-/g, '')) : 0 }, scopes: [`wikinews:published-recent:${topic}`], harvested_at: harvestedAt },
      },
    },
  }
}

/** 최신순 후보에서 주제별 라운드로빈으로 고른다(한 주제 쏠림 방지). 입력은 최신순이어야 한다. */
export function pickDiverse(rows: CatalogRow[], want: number): CatalogRow[] {
  const byTopic = new Map<string, CatalogRow[]>()
  for (const r of rows) {
    const t = r.genre ?? 'other'
    if (!byTopic.has(t)) byTopic.set(t, [])
    byTopic.get(t)!.push(r)
  }
  const out: CatalogRow[] = []
  const queues = [...byTopic.values()]
  while (out.length < want && queues.some((q) => q.length)) {
    for (const q of queues) {
      const r = q.shift()
      if (r) out.push(r)
      if (out.length >= want) break
    }
  }
  return out
}

export interface WikinewsHarvestOptions {
  get: HttpGet
  sleep: (ms: number) => Promise<void>
  now: Date
  candidates: number
  want: number
}

async function json(get: HttpGet, url: string): Promise<unknown> {
  const r = await get(url, { accept: 'application/json', timeoutMs: 30_000 })
  if (r.status < 200 || r.status >= 300) throw new Error(`HTTP ${r.status} ${url}`)
  return JSON.parse(r.text)
}

export async function harvestWikinews(o: WikinewsHarvestOptions) {
  const harvestedAt = o.now.toISOString().slice(0, 10)
  const ids: number[] = []
  let cont: string | null = null
  do {
    const r = parsePublishedList(await json(o.get, publishedListUrl(cont)))
    ids.push(...r.pages.map((p) => p.pageid))
    cont = r.cont
    await o.sleep(1000)
  } while (cont && ids.length < o.candidates)
  const order = new Map(ids.slice(0, o.candidates).map((id, i) => [id, i]))
  const skips: Record<string, number> = {}
  const rows: CatalogRow[] = []
  const list = [...order.keys()]
  for (let i = 0; i < list.length; i += 20) {
    for (const p of parseWikinewsPages(await json(o.get, wikinewsPagesUrl(list.slice(i, i + 20))))) {
      const r = wikinewsPageToRow(p, harvestedAt)
      if (r.row) rows.push(r.row)
      else skips[r.skip ?? 'unknown'] = (skips[r.skip ?? 'unknown'] ?? 0) + 1
    }
    await o.sleep(1000)
  }
  rows.sort((a, b) => (order.get(Number(a.source_id)) ?? 0) - (order.get(Number(b.source_id)) ?? 0))
  const picked = pickDiverse(rows, o.want)
  const perTopic: Record<string, number> = {}
  for (const r of picked) perTopic[r.genre!] = (perTopic[r.genre!] ?? 0) + 1
  picked.sort((a, b) => (order.get(Number(a.source_id)) ?? 0) - (order.get(Number(b.source_id)) ?? 0))
  // popularity_rank 는 null 유지 — Wikinews 에는 인기 신호가 없고 최신순은 인기가 아니다(신호는 recency_date).
  return { rows: picked, skips, perTopic, candidates: list.length }
}
