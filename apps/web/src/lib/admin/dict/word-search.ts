// apps/web/src/lib/admin/dict/word-search.ts
//
// /admin/vocabulary — shared_dictionary 검색 + 상세 조회 (Server-side only).
//
// 두 진입점:
//   searchDictWords(client, filters)  — 페이지 1쪽 (50개) + total count
//   fetchDictWordDetail(client, word) — 단일 단어 전체 필드

import type { SupabaseClient } from '@supabase/supabase-js'

import {
  fetchExamTotals,
  loadExamTotalsForFilter,
  matchesExamFilter,
  type ExamFilter,
  type ExamTotals,
  type KidSafeFilter,
  type PresenceFilter,
} from './exam-frequency'

// ─────────────────────────────────────────────────────────────
// 검색 필터 타입
// ─────────────────────────────────────────────────────────────

export interface DictSearchFilters {
  /** word / meaning_ko / lemma_band ILIKE '%q%' (q.length>=2) */
  q?: string
  /** v_level (0-11) 또는 'null' (미분류) */
  vLevel?: number | 'null' | null
  /** CEFR (A1-C2) */
  cefr?: string | null
  /** primary_pos */
  primaryPos?: string | null
  /** source enum */
  source?: string | null
  /** verified true/false */
  verified?: boolean | null
  /** kid_safe — yes · no · unknown(NULL = 미판정) */
  kidSafe?: KidSafeFilter | null
  /** 그림(image_url) 있음/없음 */
  picture?: PresenceFilter | null
  /** 음성(audio_url · audio_url_uk · audio_url_us 중 하나) 있음/없음 */
  audio?: PresenceFilter | null
  /** 시험 출현 — any · none · hakpyeong · mock · suneung */
  exam?: ExamFilter | null
  /** 1-based page index */
  page?: number
  /** page size (default 50) */
  limit?: number
}

// ─────────────────────────────────────────────────────────────
// 결과 row (table 표시용 — 핵심 컬럼만)
// ─────────────────────────────────────────────────────────────

export interface DictSearchRow {
  word: string
  primary_pos: string | null
  pos: string
  cefr_level: string | null
  cefr_confidence: number | null
  meaning_ko: string | null
  v_level: number | null
  v_level_rule_v1: number | null
  frequency_rank: number | null
  frequency_band: string | null
  verified: boolean | null
  source: string
  list_tags: string[] | null
  classified_by: string | null
  /** NULL = 미판정 */
  kid_safe: boolean | null
  image_url: string | null
  audio_url: string | null
  audio_url_uk: string | null
  audio_url_us: string | null
  /** 시험 출현 합계 — 보이는 쪽의 단어만 조회해 붙인다. undefined/null = 못 읽음 */
  exam?: ExamTotals | null
}

export interface DictSearchResult {
  rows: DictSearchRow[]
  total: number
  page: number
  limit: number
  hasNext: boolean
  /** 시험 출현 필터는 앞에서부터 훑으며 모으므로 total 이 「지금까지 찾은 수」(하한)일 수 있다. */
  totalIsLowerBound?: boolean
  /** 시험 출현 집계를 못 읽어 필터를 적용하지 못했다. */
  examFilterFailed?: boolean
}

// ─────────────────────────────────────────────────────────────
// 상세 row (모든 컬럼)
// ─────────────────────────────────────────────────────────────

export interface DictWordDetail extends DictSearchRow {
  meanings_ko: unknown | null
  senses: unknown | null
  example_en: string | null
  ipa: string | null
  ipa_uk: string | null
  ipa_us: string | null
  ngsl_sfi: number | null
  lemma_band: string | null
  pos_set: string[] | null
  synonyms: string[] | null
  antonyms: string[] | null
  collocations: string[] | null
  register: string | null
  korean_learner_note: string | null
  frequency_sources: unknown | null
  inflections: unknown | null
  /** VRL multi-dim */
  track_levels: unknown | null
  domain_levels: unknown | null
  skill_level: number | null
  skill_type: string | null
  track_levels_rule_v1: unknown | null
  domain_levels_rule_v1: unknown | null
  skill_level_rule_v1: number | null
  /** Classification provenance */
  claude_reasoning: string | null
  claude_classified_at: string | null
  vrl_calculated_at: string | null
  /** Schema Tier 1 */
  audio_url: string | null
  audio_url_uk: string | null
  audio_url_us: string | null
  image_url: string | null
  mnemonic_ko: string | null
  last_quality_audit_at: string | null
  /** timestamps */
  created_at: string | null
  updated_at: string | null
}

// ─────────────────────────────────────────────────────────────
// SELECT 컬럼 (성능 — table 용 슬림)
// ─────────────────────────────────────────────────────────────

const TABLE_COLS = [
  'word',
  'primary_pos',
  'pos',
  'cefr_level',
  'cefr_confidence',
  'meaning_ko',
  'v_level',
  'v_level_rule_v1',
  'frequency_rank',
  'frequency_band',
  'verified',
  'source',
  'list_tags',
  'classified_by',
  'kid_safe',
  'image_url',
  'audio_url',
  'audio_url_uk',
  'audio_url_us',
].join(', ')

const DETAIL_COLS = '*'

// ─────────────────────────────────────────────────────────────
// searchDictWords
// ─────────────────────────────────────────────────────────────

export async function searchDictWords(
  client: SupabaseClient,
  filters: DictSearchFilters,
): Promise<DictSearchResult> {
  const page = Math.max(1, filters.page ?? 1)
  const limit = Math.min(200, Math.max(10, filters.limit ?? 50))
  const offset = (page - 1) * limit

  // 시험 출현 외 조건은 DB 가 거른다. 쿼리 빌더는 한 번 쓰면 못 재사용하므로 매번 새로 만든다.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const build = (withCount: boolean): any => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q: any = client
      .from('shared_dictionary')
      .select(TABLE_COLS, withCount ? { count: 'exact' } : undefined)

    // 텍스트 검색 (q.length >= 2)
    if (filters.q && filters.q.trim().length >= 2) {
      const term = filters.q.trim().replace(/[%_]/g, '\\$&')
      q = q.or(
        `word.ilike.%${term}%,meaning_ko.ilike.%${term}%,lemma_band.ilike.%${term}%`,
      )
    }

    // V-Level
    if (filters.vLevel === 'null') {
      q = q.is('v_level', null)
    } else if (typeof filters.vLevel === 'number') {
      q = q.eq('v_level', filters.vLevel)
    }

    // CEFR
    if (filters.cefr) q = q.eq('cefr_level', filters.cefr)

    // primary_pos
    if (filters.primaryPos) q = q.eq('primary_pos', filters.primaryPos)

    // source
    if (filters.source) q = q.eq('source', filters.source)

    // verified
    if (filters.verified === true) q = q.eq('verified', true)
    else if (filters.verified === false) q = q.or('verified.is.null,verified.eq.false')

    // kid_safe — NULL 은 「아니오」가 아니라 미판정이다
    if (filters.kidSafe === 'yes') q = q.eq('kid_safe', true)
    else if (filters.kidSafe === 'no') q = q.eq('kid_safe', false)
    else if (filters.kidSafe === 'unknown') q = q.is('kid_safe', null)

    // 그림
    if (filters.picture === 'has') q = q.not('image_url', 'is', null)
    else if (filters.picture === 'none') q = q.is('image_url', null)

    // 음성 — 대표·영국·미국 중 하나라도 있으면 「있음」
    if (filters.audio === 'has') {
      q = q.or('audio_url.not.is.null,audio_url_uk.not.is.null,audio_url_us.not.is.null')
    } else if (filters.audio === 'none') {
      q = q.is('audio_url', null).is('audio_url_uk', null).is('audio_url_us', null)
    }

    // 정렬: frequency_rank ASC NULLS LAST (자주 쓰는 단어 우선)
    return q.order('frequency_rank', { ascending: true, nullsFirst: false }).order('word')
  }

  let rows: DictSearchRow[]
  let total: number
  let hasNext: boolean
  let totalIsLowerBound = false
  let examFilterFailed = false

  const examTotals = filters.exam ? await loadExamTotalsForFilter(client) : null
  if (filters.exam && examTotals) {
    // 시험 출현은 다른 표라 DB 에서 한 번에 못 건다 — 사전 행을 빈도순으로 훑으며 모으고,
    // 이번 쪽과 「다음 쪽이 있나」 한 건까지 모이면 멈춘다.
    const chunk = 500
    const want = offset + limit + 1
    const maxScan = 30_000
    const matched: DictSearchRow[] = []
    let from = 0
    let exhausted = false
    while (matched.length < want && from < maxScan) {
      const { data, error } = await build(false).range(from, from + chunk - 1)
      if (error) {
        console.error('[searchDictWords] failed:', error.message)
        return { rows: [], total: 0, page, limit, hasNext: false }
      }
      const got = (data ?? []) as DictSearchRow[]
      for (const r of got) {
        if (matchesExamFilter(examTotals.get(r.word), filters.exam)) matched.push(r)
      }
      from += chunk
      if (got.length < chunk) {
        exhausted = true
        break
      }
    }
    rows = matched.slice(offset, offset + limit)
    hasNext = matched.length > offset + limit
    total = matched.length
    totalIsLowerBound = !exhausted
    rows = rows.map((r) => ({ ...r, exam: examTotals.get(r.word) ?? { total: 0, hakpyeong: 0, mock: 0, suneung: 0 } }))
  } else {
    examFilterFailed = Boolean(filters.exam) && !examTotals
    const { data, error, count } = await build(true).range(offset, offset + limit - 1)
    if (error) {
      console.error('[searchDictWords] failed:', error.message)
      return { rows: [], total: 0, page, limit, hasNext: false }
    }
    rows = (data ?? []) as DictSearchRow[]
    total = count ?? rows.length
    hasNext = offset + rows.length < total
    // 이번 쪽의 단어만 한꺼번에 조회한다(못 읽으면 exam = null → 화면은 「?」).
    const totals = await fetchExamTotals(
      client,
      rows.map((r) => r.word),
    )
    rows = rows.map((r) => ({
      ...r,
      exam: totals ? (totals.get(r.word) ?? { total: 0, hakpyeong: 0, mock: 0, suneung: 0 }) : null,
    }))
  }

  return { rows, total, page, limit, hasNext, totalIsLowerBound, examFilterFailed }
}

// ─────────────────────────────────────────────────────────────
// fetchDictWordDetail
// ─────────────────────────────────────────────────────────────

export async function fetchDictWordDetail(
  client: SupabaseClient,
  word: string,
): Promise<DictWordDetail | null> {
  const { data, error } = await client
    .from('shared_dictionary')
    .select(DETAIL_COLS)
    .eq('word', word)
    .maybeSingle()

  if (error) {
    console.error('[fetchDictWordDetail] failed:', error.message)
    return null
  }
  return (data as DictWordDetail | null) ?? null
}

// ─────────────────────────────────────────────────────────────
// fetchDictSearchFacets — drop-down 후보 값
// ─────────────────────────────────────────────────────────────

export interface DictSearchFacets {
  primaryPosList: string[]
  sourceList: string[]
  cefrLevels: string[]
}

export async function fetchDictSearchFacets(
  client: SupabaseClient,
): Promise<DictSearchFacets> {
  const { data } = await client.rpc('dict_categorical_distributions')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = (data ?? {}) as any

  return {
    primaryPosList: Object.keys(d.by_primary_pos ?? {}).sort(),
    sourceList: Object.keys(d.by_source ?? {}).sort(),
    cefrLevels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  }
}
