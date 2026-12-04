// apps/web/src/lib/library/seed-fetchers/bloom.ts
//
// Bloom Library seed fetcher — OPDS(Atom) 카탈로그. 대량 접근은 API 키가 필요하다:
//   GET https://api.bloomlibrary.org/v1/opds?key=<email>:<key>&lang=en
//   (키 없이 /v1/books 를 부르면 "Bulk catalog access is through our OPDS feed with an API key" — 2026-12-04 확인)
//   키는 환경변수 BLOOM_API_KEY(admin@bloomlibrary.org 에 요청). 없으면 오류로 보고하고 plan 은 다른 소스로 진행.
// 책마다 라이선스가 다르다(cc-by · cc-by-nc · cc0 …) → row.license 로 넘겨 rights.ts 가 CC BY·CC0 만 통과시킨다.
// plan 전용 — source CHECK 에 'bloom' 이 없다(sourcing/committable.ts).

import { decodeEntities, defaultHttpGet, type HttpGet } from './http'
import type { FetchBatchParams, FetchBatchResult, SeedRow, SourceFetcher, SourceOptions } from './types'

export const BLOOM_OPDS_URL = 'https://api.bloomlibrary.org/v1/opds'

function tag(xml: string, name: string): string | null {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))
  return m?.[1] != null ? decodeEntities(m[1].trim()) : null
}

/** Bloom 라이선스 표기('cc-by' · 'cc-by-nc-sa' · 'cc0' · URL) → rights.ts 가 읽는 문구 */
export function bloomLicenseLabel(raw: string | null): string | null {
  if (!raw) return null
  const s = raw.trim().toLowerCase()
  if (/cc0|publicdomain\/zero/.test(s)) return 'CC0'
  const m = s.match(/(?:cc-|licenses\/)(by(?:-(?:nc|nd|sa))*)/)
  if (m?.[1]) return `CC ${m[1].toUpperCase()} 4.0`
  return raw.trim()
}

export function parseBloomOpds(xml: string): SeedRow[] {
  const rows: SeedRow[] = []
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1]!
    const id = tag(e, 'id')
    const title = tag(e, 'title')
    if (!id || !title) continue
    const author = e.match(/<author>\s*<name>([\s\S]*?)<\/name>/)?.[1]
    const licenseRaw =
      tag(e, 'dcterms:license') ?? tag(e, 'rights') ?? e.match(/<link[^>]+rel="license"[^>]+href="([^"]+)"/)?.[1] ?? null
    const cover = e.match(/<link[^>]+rel="http:\/\/opds-spec\.org\/image"[^>]+href="([^"]+)"/)?.[1] ?? null
    const alt = e.match(/<link[^>]+rel="alternate"[^>]+href="([^"]+)"/)?.[1] ?? null
    const subjects = [...e.matchAll(/<category[^>]+term="([^"]+)"/g)].map((c) => decodeEntities(c[1]!))
    const bookId = id.replace(/^.*[/:]/, '')
    rows.push({
      source: 'bloom',
      source_id: bookId,
      title,
      author: author ? decodeEntities(author.trim()) : null,
      author_birth_year: null,
      author_death_year: null,
      language: 'en',
      genre: 'Picture book',
      subjects: ['bloom', 'picture-book', 'children', ...subjects],
      popularity_rank: null,
      cover_url: cover,
      source_url: alt ?? `https://bloomlibrary.org/book/${bookId}`,
      published_year: Number(tag(e, 'updated')?.slice(0, 4)) || null,
      word_count: null,
      description: tag(e, 'summary'),
      license: bloomLicenseLabel(licenseRaw),
    })
  }
  return rows
}

export function createBloomFetcher(deps: { get?: HttpGet; apiKey?: () => string | undefined } = {}): SourceFetcher {
  const get = deps.get ?? defaultHttpGet
  const apiKey = deps.apiKey ?? (() => process.env['BLOOM_API_KEY'])
  let cache: Promise<SeedRow[]> | null = null
  return {
    getOptions(): SourceOptions {
      return {
        sorts: [{ value: 'default', label: '피드 순서' }],
        genres: [{ value: '', label: '전체' }],
        advanced: [],
        maxBatch: 100,
        hint: 'Bloom Library — OPDS(API 키 BLOOM_API_KEY). CC BY·CC0 만 통과. plan 전용.',
      }
    },
    async fetchBatch(params: FetchBatchParams): Promise<FetchBatchResult> {
      const key = apiKey()
      if (!key) throw new Error('BLOOM_API_KEY 미설정 — Bloom 대량 카탈로그는 OPDS 키 필요(admin@bloomlibrary.org)')
      cache ??= get(`${BLOOM_OPDS_URL}?key=${encodeURIComponent(key)}&lang=en`, { accept: 'application/atom+xml', timeoutMs: 30_000 }).then(
        (res) => {
          if (res.status < 200 || res.status >= 300) throw new Error(`bloom HTTP ${res.status}`)
          return parseBloomOpds(res.text)
        },
      )
      cache.catch(() => {
        cache = null
      })
      const rows = await cache
      const offset = params.offset ?? 0
      const page = rows.slice(offset, offset + (params.limit ?? 50))
      return {
        source: 'bloom',
        total_available: rows.length,
        fetched: page,
        next_offset: offset + page.length < rows.length && page.length ? offset + page.length : null,
      }
    },
  }
}

export const bloomFetcher = createBloomFetcher()
