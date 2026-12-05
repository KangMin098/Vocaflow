// apps/web/src/lib/curriculum/load.ts
// 커리큘럼 지도의 서버 로더 — 공개 화면(/curriculum · /for/* · /standards · /)과 어드민(/admin/curriculum*)이 같이 쓴다.
//
// 읽는 곳: `vocaflow_levels`(칸 이름·기준선·사전 누적) · `curriculum_rungs`(단계 카드) · RPC `curriculum_supply()`
// (칸×자산 발행·후보 수) · `library_books`(샘플 제목). 행은 나가지 않고 이름·집계·제목만 나간다.
//
// ⚠️ `kr_public_line`(교과서 기준선)은 고르지 않는다 — 학습자 화면에 내지 않는 열이다(지시함 최종 목표 1).
// ⚠️ 무엇이든 못 읽으면 그 부분만 「모름」(null)이다. 0 으로 접지 않는다 — 공급을 못 읽은 칸은 「집계 준비 중」·「준비 중」.
//    클라이언트가 이상해도(테스트 픽스처 등) 던지지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { AudienceBand } from '@/lib/learner/audience'
import { applyBandShelf, isOnShelf, type AgeBand } from '@/lib/learner/band-shelf'

import { MAX_LEVEL, RUNG_LEVELS } from './bands'
import { pickExcerpt, tokenize, type RungExcerpt } from './excerpt'
import {
  DEFAULT_THRESHOLDS,
  parseCanDo,
  parseGraduation,
  parseThresholds,
  readinessOf,
  supplyByLevel,
  type CanDo,
  type Graduation,
  type Readiness,
  type ReadinessThresholds,
  type RungSupply,
  type SupplyAsset,
} from './readiness'

export interface RungView {
  level: number
  /** `capability_name_ko` — 못 읽으면 null */
  capability: string | null
  /** 기본 경로 · 영어유치원 경로 · 시험 요구선 */
  lines: { reality: string | null; advanced: string | null; exam: string | null }
  /** 단계 카드가 있는 칸인가(curriculum_rungs 는 V0~V8 만) */
  hasCard: boolean
  cardName: string | null
  canDo: CanDo
  graduation: Graduation
  thresholds: ReadinessThresholds
  isDraft: boolean
  /** 공급 실측 — RPC 를 못 읽으면 null */
  supply: RungSupply | null
  readiness: Readiness
  /** 이 칸에서 읽히는 발행 도서 하나의 제목 */
  sample: string | null
  dict: { measured: number | null; defined: number | null }
  classification: { method: string | null; confidence: number | null }
}

export interface CurriculumData {
  rungs: RungView[]
  supplyAvailable: boolean
  levelsAvailable: boolean
}

type Db = SupabaseClient

function asDb(client: unknown): Db {
  return client as Db
}

async function safe<T>(label: string, run: () => PromiseLike<{ data: T | null; error: unknown }>): Promise<T | null> {
  try {
    const { data, error } = await run()
    if (error) {
      const e = error as { code?: string; message?: string }
      console.error(`[curriculum] ${label} 읽기 실패`, e.code ?? '', e.message ?? '')
      return null
    }
    return data ?? null
  } catch (err) {
    console.error(`[curriculum] ${label} 읽기 실패`, err instanceof Error ? err.message : '')
    return null
  }
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)
const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

const LEVEL_COLUMNS =
  'level, capability_name_ko, kr_reality_line, kr_advanced_line, kr_exam_line, dict_cumulative_count, cumulative_word_count, classification_method, classification_confidence'

export async function loadCurriculum(client: unknown): Promise<CurriculumData> {
  const db = asDb(client)
  const [levels, rungs, supplyRows, books] = await Promise.all([
    safe<Record<string, unknown>[]>('vocaflow_levels', () => db.from('vocaflow_levels').select(LEVEL_COLUMNS).order('level')),
    // `select('*')` — 아직 적용 전인 열(can_do_by_area)이 있어도 없어도 깨지지 않게.
    safe<Record<string, unknown>[]>('curriculum_rungs', () => db.from('curriculum_rungs').select('*').order('level')),
    safe<unknown[]>('curriculum_supply', () => db.rpc('curriculum_supply')),
    safe<Record<string, unknown>[]>('library_books 샘플', () =>
      db
        .from('library_books')
        .select('title, readable_from_v')
        .eq('status', 'published')
        .not('readable_from_v', 'is', null)
        .order('title')
        .limit(2000),
    ),
  ])

  const levelBy = new Map<number, Record<string, unknown>>()
  for (const r of levels ?? []) {
    const l = num(r['level'])
    if (l !== null) levelBy.set(l, r)
  }
  const rungBy = new Map<number, Record<string, unknown>>()
  for (const r of rungs ?? []) {
    const l = num(r['level'])
    if (l !== null) rungBy.set(l, r)
  }
  const supply = Array.isArray(supplyRows) ? supplyByLevel(supplyRows) : null
  const sampleBy = new Map<number, string>()
  for (const b of books ?? []) {
    const l = num(b['readable_from_v'])
    const t = str(b['title'])
    if (l !== null && t && !sampleBy.has(l)) sampleBy.set(l, t)
  }

  const out: RungView[] = RUNG_LEVELS.map((level) => {
    const v = levelBy.get(level)
    const c = rungBy.get(level)
    const byArea = c?.['can_do_by_area']
    const canDo = byArea && typeof byArea === 'object' && !Array.isArray(byArea) ? parseCanDo(byArea) : parseCanDo(c?.['can_do'])
    const thresholds = c ? parseThresholds(c['readiness_thresholds']) : DEFAULT_THRESHOLDS
    const s = supply ? (supply.get(level) ?? null) : null
    // RPC 는 읽었는데 그 칸의 행만 없으면 그 칸은 실제로 0 이다(함수가 12칸을 모두 낸다 — 빠진 칸은 0).
    const rungSupply = supply ? (s ?? supplyByLevel([{ level, asset: 'book', published: 0, candidates: 0 }]).get(level)!) : null
    return {
      level,
      capability: str(v?.['capability_name_ko']),
      lines: { reality: str(v?.['kr_reality_line']), advanced: str(v?.['kr_advanced_line']), exam: str(v?.['kr_exam_line']) },
      hasCard: !!c,
      cardName: str(c?.['name_ko']),
      canDo,
      graduation: parseGraduation(c?.['graduation']),
      thresholds,
      isDraft: c?.['is_draft'] === true,
      supply: rungSupply,
      readiness: readinessOf(rungSupply, thresholds),
      sample: sampleBy.get(level) ?? null,
      dict: { measured: num(v?.['dict_cumulative_count']), defined: num(v?.['cumulative_word_count']) },
      classification: { method: str(v?.['classification_method']), confidence: num(v?.['classification_confidence']) },
    }
  })

  return { rungs: out, supplyAvailable: supply !== null, levelsAvailable: levels !== null }
}

/** 전 칸 발행 합계 — 공급을 못 읽었으면 null */
export function supplyTotals(data: CurriculumData): Record<SupplyAsset, number> | null {
  if (!data.supplyAvailable) return null
  const t: Record<SupplyAsset, number> = { book: 0, article: 0, word_set: 0, comic: 0, bank_item: 0 }
  for (const r of data.rungs) {
    if (!r.supply) continue
    for (const k of Object.keys(t) as SupplyAsset[]) t[k] += r.supply[k].published
  }
  return t
}

export interface ShelfBook {
  title: string
  author: string | null
  level: number
}

const ageOf = (v: unknown): AgeBand | null =>
  v === 'kids' || v === 'teen' || v === 'all' || v === 'adult' ? v : null

function clampRange(min: number, max: number): { lo: number; hi: number } {
  const lo = Math.max(0, Math.min(MAX_LEVEL, min))
  return { lo, hi: Math.max(lo, Math.min(MAX_LEVEL, max)) }
}

/**
 * 이 칸 범위에서 읽히는 발행 도서 — 구간 서가 규칙(`band-shelf`, 지시함 ⑩-2)을 건 기본 서가.
 * 못 읽으면 null, 없으면 빈 목록. 칸 오름차순 → 같은 칸 안에서 서가 우선순위 → 제목.
 */
export async function loadBandShelf(
  client: unknown,
  audience: AudienceBand,
  min: number,
  max: number,
  limit = 8,
): Promise<ShelfBook[] | null> {
  const db = asDb(client)
  const { lo, hi } = clampRange(min, max)
  const rows = await safe<Record<string, unknown>[]>('library_books 서가', () =>
    db
      .from('library_books')
      .select('title, author, readable_from_v, age_band')
      .eq('status', 'published')
      .gte('readable_from_v', lo)
      .lte('readable_from_v', hi)
      .order('readable_from_v')
      .order('title')
      .limit(1000),
  )
  if (!rows) return null
  const books = rows.flatMap((r) => {
    const title = str(r['title'])
    const level = num(r['readable_from_v'])
    return title && level !== null ? [{ title, author: str(r['author']), level, age_band: ageOf(r['age_band']) }] : []
  })
  return applyBandShelf(audience, books)
    .sort((a, b) => a.level - b.level)
    .slice(0, limit)
    .map(({ title, author, level }) => ({ title, author, level }))
}

/**
 * 「지금 열린 자료」 책·글 수 — 이 칸 범위의 발행 자료 가운데 이 구간 기본 서가에 오르는 것만 센다.
 * 각각 못 읽으면 null(0 으로 접지 않는다).
 */
export async function loadBandOpenCounts(
  client: unknown,
  audience: AudienceBand,
  min: number,
  max: number,
): Promise<{ book: number | null; article: number | null }> {
  const db = asDb(client)
  const { lo, hi } = clampRange(min, max)
  const read = (table: 'library_books' | 'library_articles') =>
    safe<Record<string, unknown>[]>(`${table} 구간 서가 수`, () =>
      db
        .from(table)
        .select('age_band')
        .eq('status', 'published')
        .gte('readable_from_v', lo)
        .lte('readable_from_v', hi)
        .limit(5000),
    )
  const [books, articles] = await Promise.all([read('library_books'), read('library_articles')])
  const count = (rows: Record<string, unknown>[] | null) =>
    rows ? rows.filter((r) => isOnShelf(audience, ageOf(r['age_band']))).length : null
  return { book: count(books), article: count(articles) }
}

/**
 * 「함께 읽는 그림책」 수 — 함께 읽는 칸(`read_along_from_v`, 그림책만 채움 · 85% 초안)이 이 칸 범위인
 * 발행 도서 가운데 이 구간 기본 서가에 오르는 것. 열이 아직 없거나(SQL 승인 대기) 못 읽으면 null.
 */
export async function loadBandReadAlongCount(
  client: unknown,
  audience: AudienceBand,
  min: number,
  max: number,
): Promise<number | null> {
  const db = asDb(client)
  const { lo, hi } = clampRange(min, max)
  const rows = await safe<Record<string, unknown>[]>('library_books 함께 읽는 수', () =>
    db
      .from('library_books')
      .select('age_band')
      .eq('status', 'published')
      .gte('read_along_from_v', lo)
      .lte('read_along_from_v', hi)
      .limit(5000),
  )
  return rows ? rows.filter((r) => isOnShelf(audience, ageOf(r['age_band']))).length : null
}

/** 중앙값 — 빈 목록이면 null. 짝수 개면 가운데 둘의 평균을 반올림한다. */
export function medianOf(values: readonly number[]): number | null {
  if (values.length === 0) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 === 1 ? s[mid]! : Math.round((s[mid - 1]! + s[mid]!) / 2)
}

export interface ReadAlongStats {
  /** 함께 읽는 칸이 이 범위이고 이 구간 기본 서가에 오르는 발행 도서 수 */
  count: number
  /** 그 책들의 「함께 읽는 칸에서 새 낱말 수」(`new_words_at_read_along`) 중앙값 — 잰 책이 없으면 null */
  newWordsMedian: number | null
}

/**
 * 「함께 읽는 그림책 n · 새 낱말 m개」 — `loadBandReadAlongCount` 와 같은 조건에 새 낱말 수 중앙값을 더한다.
 * 대표값은 **중앙값**이다(그림책 몇 권의 긴 꼬리가 평균을 끌어올리지 않게). 못 읽으면 null.
 */
export async function loadBandReadAlongStats(
  client: unknown,
  audience: AudienceBand,
  min: number,
  max: number,
): Promise<ReadAlongStats | null> {
  const db = asDb(client)
  const { lo, hi } = clampRange(min, max)
  const rows = await safe<Record<string, unknown>[]>('library_books 함께 읽는 새 낱말', () =>
    db
      .from('library_books')
      .select('age_band, new_words_at_read_along')
      .eq('status', 'published')
      .gte('read_along_from_v', lo)
      .lte('read_along_from_v', hi)
      .limit(5000),
  )
  if (!rows) return null
  const onShelf = rows.filter((r) => isOnShelf(audience, ageOf(r['age_band'])))
  const words = onShelf.flatMap((r) => {
    const n = num(r['new_words_at_read_along'])
    return n !== null && n >= 0 ? [n] : []
  })
  return { count: onShelf.length, newWordsMedian: medianOf(words) }
}

/** 사전 표제어 실측 총수(`shared_dictionary`) — 못 읽으면 null */
export async function loadDictionaryTotal(client: unknown): Promise<number | null> {
  const db = asDb(client)
  try {
    const { count, error } = await db.from('shared_dictionary').select('*', { count: 'exact' }).limit(0)
    if (error || typeof count !== 'number') return null
    return count
  } catch {
    return null
  }
}

/**
 * 칸마다 발행 글 한 편의 앞부분 — 낱말에 사전 칸을 붙인다(단계 카드 첫 화면 ①).
 * 그 칸의 발행 글이 없으면 그 칸은 빠진다(다른 칸 글로 채우지 않는다). 못 읽으면 빈 목록.
 */
export async function loadRungExcerpts(client: unknown, perLevel = 4, charsPerDoc = 4000): Promise<RungExcerpt[]> {
  const db = asDb(client)
  // 칸마다 발행 글 몇 편의 앞부분을 읽고, 그 칸 자가 보이는 토막(40~60낱말 · 93~97% · 새 낱말 1~3)을 고른다.
  const perRung = await Promise.all(
    RUNG_LEVELS.map((level) =>
      safe<Record<string, unknown>[]>(`library_articles V${level} 토막`, () =>
        db
          .from('library_articles')
          .select('title, content')
          .eq('status', 'published')
          .eq('readable_from_v', level)
          .order('id')
          .limit(perLevel),
      ).then((rows) => ({
        level,
        docs: (rows ?? []).flatMap((r) => {
          const title = str(r['title'])
          const body = typeof r['content'] === 'string' ? (r['content'] as string).slice(0, charsPerDoc) : ''
          return title && body.trim() ? [{ title, body }] : []
        }),
      })),
    ),
  )
  const withDocs = perRung.filter((p) => p.docs.length > 0)
  if (withDocs.length === 0) return []
  const keys = [
    ...new Set(withDocs.flatMap((p) => p.docs.flatMap((d) => tokenize(d.body).flatMap((t) => (t.key ? [t.key] : []))))),
  ]
  const dict = new Map<string, number>()
  for (let i = 0; i < keys.length; i += 300) {
    const chunk = keys.slice(i, i + 300)
    const rows = await safe<Record<string, unknown>[]>('shared_dictionary 칸', () =>
      db.from('shared_dictionary').select('word, v_level').in('word', chunk).not('v_level', 'is', null),
    )
    if (!rows) return []
    for (const d of rows) {
      const w = str(d['word'])?.toLowerCase()
      const v = num(d['v_level'])
      if (w && v !== null && (!dict.has(w) || v < dict.get(w)!)) dict.set(w, v)
    }
  }
  return withDocs.flatMap((p) => {
    const ex = pickExcerpt(p.level, p.docs, dict)
    return ex ? [ex] : []
  })
}

/** 그림책 목록 후보(gdl, 본문 없음 · 권리 판정 중) 수 — 못 읽으면 null */
export async function loadPictureBookCandidates(client: unknown): Promise<number | null> {
  const db = asDb(client)
  try {
    const { count, error } = await db.from('library_seed_catalog').select('*', { count: 'exact', head: true }).eq('source', 'gdl')
    if (error || typeof count !== 'number') return null
    return count
  } catch {
    return null
  }
}
