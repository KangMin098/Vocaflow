// apps/web/src/lib/library/sourcing/open-library.ts
// plan 메타데이터 — Open Library 인기 신호(평점 수·want-to-read)와 저자 사망연도.
// 점수·권리 판정에는 쓰지 않는다(메타데이터만). S5 에서 사망연도 근거 후보로 읽는다.
//   검색: https://openlibrary.org/search.json?title=&author=&fields=…&limit=1
//   저자: https://openlibrary.org/authors/<OLxxxA>.json → death_date(자유 형식)

import { defaultHttpGet, getJson, type HttpGet } from '../seed-fetchers/http'

export interface OpenLibrarySignals {
  work_url: string
  ratings_count: number | null
  ratings_average: number | null
  want_to_read: number | null
  already_read: number | null
  author_name: string | null
  author_url: string | null
  author_death_year: number | null
}

interface OlSearch {
  docs?: Array<{
    key?: string
    author_key?: string[]
    author_name?: string[]
    ratings_count?: number
    ratings_average?: number
    want_to_read_count?: number
    already_read_count?: number
  }>
}

/** '1930-07-07' · '7 July 1930' · 'July 7, 1930' · '1930' → 1930. 연도가 없거나 둘 이상(범위)이면 null. */
export function parseOlYear(s: string | null | undefined): number | null {
  if (!s) return null
  const years = s.match(/\b(\d{3,4})\b/g)
  if (!years || years.length !== 1) return null
  const y = Number(years[0])
  return y >= 500 && y <= 2100 ? y : null
}

const BASE = 'https://openlibrary.org'

export async function lookupOpenLibrary(
  title: string,
  author: string | null,
  opts: { get?: HttpGet; timeoutMs?: number } = {},
): Promise<OpenLibrarySignals | null> {
  const get = opts.get ?? defaultHttpGet
  const timeoutMs = opts.timeoutMs ?? 15_000
  const qs = new URLSearchParams({
    title,
    fields: 'key,author_key,author_name,ratings_count,ratings_average,want_to_read_count,already_read_count',
    limit: '1',
  })
  if (author) qs.set('author', author)
  const { body } = await getJson<OlSearch>(get, `${BASE}/search.json?${qs}`, 'open_library search', timeoutMs)
  const d = body.docs?.[0]
  if (!d?.key) return null
  const authorKey = d.author_key?.[0] ?? null
  let deathYear: number | null = null
  if (authorKey) {
    const a = await getJson<{ death_date?: string }>(get, `${BASE}/authors/${authorKey}.json`, 'open_library author', timeoutMs)
    deathYear = parseOlYear(a.body.death_date)
  }
  return {
    work_url: `${BASE}${d.key}`,
    ratings_count: d.ratings_count ?? null,
    ratings_average: d.ratings_average != null ? Math.round(d.ratings_average * 100) / 100 : null,
    want_to_read: d.want_to_read_count ?? null,
    already_read: d.already_read_count ?? null,
    author_name: d.author_name?.[0] ?? null,
    author_url: authorKey ? `${BASE}/authors/${authorKey}` : null,
    author_death_year: deathYear,
  }
}
