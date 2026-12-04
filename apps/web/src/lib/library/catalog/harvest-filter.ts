// apps/web/src/lib/library/catalog/harvest-filter.ts
//
// catalog harvest(목록 확보)의 순수 로직 — 적합성 필터 · 기존 행과의 병합 · 변경 판정.
// 설계: docs/proposals/lcp-sourcing-request.next2.md §A-1. 본문은 받지 않는다.
// curation_meta 는 `harvest` 키 하나만 read-modify-write 한다(다른 단계의 value·rights·work 와 기존 키 보존).

import type { SeedRow } from '../seed-fetchers/types'
import { sameJson } from './contract'

/** curation_meta.harvest — 목록 수확이 남기는 원시 신호(enrich 가 백분위를 계산한다) */
export interface CatalogHarvest {
  /** 소스 원값 — pg_downloads · se_rank · se_subject_rank_<slug> · storyweaver_reads · storyweaver_likes · storyweaver_level_rank */
  signals: Record<string, number>
  /** 이 행을 잡은 수확 범위(누적·정렬) — 예: 'gutenberg:fantasy' · 'standard_ebooks:all' */
  scopes: string[]
  /** 신호·범위가 마지막으로 바뀐 날(YYYY-MM-DD) — 같은 값 재수확은 바꾸지 않는다 */
  harvested_at: string
}

/** 수확해 쓰는 열 — library_seed_catalog 열 그대로(curation_meta 제외) */
export const HARVEST_COLUMNS = [
  'title',
  'author',
  'author_birth_year',
  'author_death_year',
  'language',
  'genre',
  'subjects',
  'popularity_rank',
  'cover_url',
  'source_url',
  'published_year',
  'word_count',
  'description',
  'est_v_level',
] as const
type HarvestColumn = (typeof HARVEST_COLUMNS)[number]

// 사전·색인·악보·정기간행물·비본문 — 제목 또는 주제에 걸리면 뺀다.
const EXCLUDE_TITLE =
  /\b(dictionary|dictionaries|lexicon|glossary|vocabulary of|index of|an index|concordance|encyclop(a)?edia|almanac|catalogue|catalog of|bibliography|thesaurus|gazetteer|sheet music|hymnal|hymns? and tunes|songbook|directory|the project gutenberg|magazine|quarterly|monthly review|gazette|proceedings of|transactions of|bulletin of|report of the|census|statutes|manual of|grammar of|cook ?book|recipes?)\b/i
const EXCLUDE_SUBJECT =
  /\b(dictionaries|indexes|music --|musical scores|scores|periodicals|almanacs|catalogs|bibliography|encyclopedias|directories|glossaries|concordances|sound recordings|statistics|cookery|law --|statutes)\b/i
const BLOCKED_LICENSE = /all rights reserved|copyrighted|\bcopyright\b(?! ?free)/i

export interface FilterVerdict {
  ok: boolean
  reason?: 'not_english' | 'not_text' | 'copyrighted' | 'non_book' | 'no_title'
}

/** 문학 전용 큐레이션 소스 — 제목 규칙을 쓰지 않는다(「The Devil's Dictionary」「A Journal of the Plague Year」 같은 작품명 오탐). */
export const LITERARY_SOURCES = new Set(['standard_ebooks', 'storyweaver', 'lit2go', 'gdl', 'book_dash', 'bloom'])

/** 수확 적합성 — 영어 · 권리상 쓸 가능성 · 도서/이야기/그림책/단편. NC·ND 라이선스는 통과(판정 단계가 막는다). */
export function harvestFilter(row: SeedRow): FilterVerdict {
  if (!row.title?.trim()) return { ok: false, reason: 'no_title' }
  const lang = (row.language ?? 'en').toLowerCase()
  if (!(lang === 'en' || lang.startsWith('en-') || lang === 'english')) return { ok: false, reason: 'not_english' }
  if (row.media_type != null && row.media_type.toLowerCase() !== 'text') return { ok: false, reason: 'not_text' }
  if (row.copyright === true) return { ok: false, reason: 'copyrighted' }
  if (row.license && BLOCKED_LICENSE.test(row.license)) return { ok: false, reason: 'copyrighted' }
  if (LITERARY_SOURCES.has(row.source)) return { ok: true }
  if (EXCLUDE_TITLE.test(row.title)) return { ok: false, reason: 'non_book' }
  const subj = [...(row.subjects ?? []), ...(row.bookshelves ?? [])].join(' | ')
  if (EXCLUDE_SUBJECT.test(subj)) return { ok: false, reason: 'non_book' }
  return { ok: true }
}

/** 같은 실행 안에서 한 행이 여러 범위에 잡히면 합친다(주제 누적 · 신호 병합 · 최상 순위). */
export function combineHarvested(a: HarvestedRow, b: HarvestedRow): HarvestedRow {
  const subjects = [...new Set([...(a.row.subjects ?? []), ...(b.row.subjects ?? [])])]
  return {
    row: {
      ...a.row,
      ...Object.fromEntries(Object.entries(b.row).filter(([, v]) => v !== null && v !== undefined)),
      subjects,
      genre: a.row.genre ?? b.row.genre,
      popularity_rank: a.row.popularity_rank ?? b.row.popularity_rank,
    } as SeedRow,
    signals: { ...a.signals, ...b.signals },
    scopes: [...new Set([...a.scopes, ...b.scopes])].sort(),
  }
}

export interface HarvestedRow {
  row: SeedRow
  signals: Record<string, number>
  scopes: string[]
}

export type ExistingCatalogRow = Partial<Record<HarvestColumn, unknown>> & {
  source: string
  source_id: string
  curation_meta?: Record<string, unknown> | null
}

export interface MergePlan {
  kind: 'insert' | 'update' | 'same'
  /** upsert 할 완전한 행(열 전부 + curation_meta). same 이면 null */
  row: Record<string, unknown> | null
  changed: string[]
}

/**
 * 기존 행 + 수확값 → upsert 행. 규칙:
 *  - 수확값이 null/undefined 인 열은 기존 값을 지킨다(적재·보강 단계가 채운 저자 등을 지우지 않는다).
 *  - curation_meta 는 harvest 키만 바꾼다. signals 는 기존과 병합, scopes 는 누적.
 *  - harvested_at 은 signals·scopes 가 실제로 바뀔 때만 오늘로 — 같은 재수확은 변경 0.
 */
export function planMerge(existing: ExistingCatalogRow | null, h: HarvestedRow, today: string): MergePlan {
  const out: Record<string, unknown> = { source: h.row.source, source_id: h.row.source_id }
  const changed: string[] = []
  const inc = h.row as unknown as Record<string, unknown>
  for (const c of HARVEST_COLUMNS) {
    const prev = existing ? (existing[c] ?? null) : null
    const v = inc[c]
    const next = v === null || v === undefined ? prev : v
    out[c] = next ?? (c === 'subjects' ? [] : c === 'language' ? 'en' : null)
    if (existing && !sameJson(prev, next)) changed.push(c)
  }
  const meta = { ...((existing?.curation_meta as Record<string, unknown> | null) ?? {}) }
  const prevH = meta['harvest'] as CatalogHarvest | undefined
  const signals = { ...(prevH?.signals ?? {}), ...h.signals }
  const scopes = [...new Set([...(prevH?.scopes ?? []), ...h.scopes])].sort()
  const same = prevH != null && sameJson(prevH.signals, signals) && sameJson(prevH.scopes, scopes)
  if (!same) {
    meta['harvest'] = { signals, scopes, harvested_at: today } satisfies CatalogHarvest
    if (existing) changed.push('curation_meta.harvest')
  }
  // 책마다 라이선스가 다른 소스(gdl·bloom 등) — 행 표기를 curation_meta.license 로 남겨 rights-apply 가 읽는다.
  const lic = (h.row as { license?: string | null }).license
  if (lic && meta['license'] !== lic) {
    meta['license'] = lic
    if (existing) changed.push('curation_meta.license')
  }
  out['curation_meta'] = meta
  if (!existing) return { kind: 'insert', row: out, changed: ['*'] }
  return changed.length ? { kind: 'update', row: out, changed } : { kind: 'same', row: null, changed }
}
