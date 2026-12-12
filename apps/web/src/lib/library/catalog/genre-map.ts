// apps/web/src/lib/library/catalog/genre-map.ts
// LCP 관리자 장르 지도 — 권리·영어·본문 경로·분류가 모두 확인된 행만 센다.

import { GENRE_KEYWORDS, GENRE_KEYWORDS_KO } from '../sourcing/genre-map'
import { ARTICLE_BODY_SOURCES } from '../sourcing/article-commit'
import { BOOK_BODY_SOURCES } from '../sourcing/committable'
import type { Audience } from './browse'

export const GENRE_MAP_GENRES = [
  'fantasy', 'adventure', 'mystery', 'sci_fi', 'horror', 'romance', 'humor', 'fairy_tale',
  'myth_folklore', 'school_family', 'animal', 'historical', 'biography', 'science', 'history', 'philosophy', 'current_affairs',
] as const
export type GenreMapGenre = (typeof GENRE_MAP_GENRES)[number]
export type GenreMapForm = 'book' | 'short_story' | 'series' | 'article'
export const GENRE_MAP_FORMS: readonly GenreMapForm[] = ['book', 'short_story', 'series', 'article']

export interface GenreMapRow {
  genre: GenreMapGenre
  audience: Audience
  form: GenreMapForm
  eligible: number
}

export interface GenreMapCatalogRow {
  source: string
  language: string | null
  genre: string | null
  subjects: string[] | null
  curation_meta: Record<string, unknown> | null
}

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}

export function genreMapForm(row: GenreMapCatalogRow): GenreMapForm | null {
  const meta = row.curation_meta ?? {}
  const value = object(meta['value']) ?? {}
  const form = meta['content_type'] ?? value['form']
  if (form === 'article' || form === 'chapter') return 'article'
  if (form === 'short_story') return 'short_story'
  if (form === 'series') return 'series'
  if (form === 'comic') return null
  return 'book'
}

export function genreMapEligible(row: GenreMapCatalogRow): boolean {
  const meta = row.curation_meta ?? {}
  const rights = object(meta['rights'])
  const value = object(meta['value'])
  const work = object(meta['work'])
  const form = genreMapForm(row)
  if (!form || rights?.['verdict'] !== 'pass' || !/^(en|eng|english)$/i.test(row.language?.trim() ?? '')) return false
  if (value?.['not_a_work'] || work?.['primary'] === false) return false
  const body = object(meta['body_source'])
  if (Object.prototype.hasOwnProperty.call(meta, 'body_source') && body === null) return false
  const bodySource = typeof body?.['source'] === 'string' ? body['source'] : row.source
  if (bodySource === 'librivox') return false
  if (form === 'article') return (ARTICLE_BODY_SOURCES as readonly string[]).includes(bodySource)
  if (form === 'short_story') return (BOOK_BODY_SOURCES as readonly string[]).includes(bodySource) || (ARTICLE_BODY_SOURCES as readonly string[]).includes(bodySource)
  if (form === 'series') return (BOOK_BODY_SOURCES as readonly string[]).includes(bodySource)
  return (BOOK_BODY_SOURCES as readonly string[]).includes(bodySource)
}

export function genreMapMatches(row: GenreMapCatalogRow, genre: GenreMapGenre): boolean {
  const english = [row.genre ?? '', ...(row.subjects ?? [])].join(' | ')
  const normalized = typeof row.curation_meta?.['genre_norm'] === 'string' ? row.curation_meta['genre_norm'] as string : ''
  return GENRE_KEYWORDS[genre].test(english) || (normalized !== '' && GENRE_KEYWORDS_KO[genre].test(normalized))
}

export function genreMapMatchesAudience(row: GenreMapCatalogRow, audience: Audience): boolean {
  const value = object(row.curation_meta?.['value'])
  const fit = object(value?.['audience_fit'])
  return typeof fit?.[audience] === 'number' && (fit[audience] as number) >= 0.4
}

export function emptyGenreMap(): GenreMapRow[] {
  return GENRE_MAP_GENRES.flatMap((genre) => (['child', 'teen', 'adult'] as const).flatMap((audience) =>
    GENRE_MAP_FORMS.map((form) => ({ genre, audience, form, eligible: 0 })),
  ))
}

export function aggregateGenreMap(rows: readonly GenreMapCatalogRow[]): GenreMapRow[] {
  const out = emptyGenreMap()
  const index = new Map(out.map((row) => [`${row.genre}|${row.audience}|${row.form}`, row]))
  for (const row of rows) {
    if (!genreMapEligible(row)) continue
    const form = genreMapForm(row)
    if (!form) continue
    for (const genre of GENRE_MAP_GENRES) {
      if (!genreMapMatches(row, genre)) continue
      for (const audience of ['child', 'teen', 'adult'] as const) {
        if (!genreMapMatchesAudience(row, audience)) continue
        const bucket = index.get(`${genre}|${audience}|${form}`)
        if (bucket) bucket.eligible += 1
      }
    }
  }
  return out
}
