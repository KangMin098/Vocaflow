// apps/web/src/lib/admin/dict/exam-frequency.ts
// /admin/vocabulary 의 「시험 출현」 열·필터(지시함 ④-6) — 순수 함수 + 얇은 조회.
// 출처: 표 dictionary_exam_frequency(word, grade, kind, occurrences, exams). kind = hakpyeong(학평) · mock(모평) · suneung(수능).

import type { SupabaseClient } from '@supabase/supabase-js'

export const EXAM_KINDS = ['hakpyeong', 'mock', 'suneung'] as const
export type ExamKind = (typeof EXAM_KINDS)[number]

export const EXAM_KIND_LABEL: Record<ExamKind, string> = {
  hakpyeong: '학평',
  mock: '모평',
  suneung: '수능',
}

export interface ExamTotals {
  total: number
  hakpyeong: number
  mock: number
  suneung: number
}

export interface ExamFrequencyRow {
  word: string
  kind: string
  occurrences: number
}

export const EMPTY_EXAM: ExamTotals = { total: 0, hakpyeong: 0, mock: 0, suneung: 0 }

/** 단어별 출현 합계(학년 구분 없이 kind 별 합). 모르는 kind 는 total 에만 더한다. */
export function sumExamOccurrences(rows: readonly ExamFrequencyRow[]): Map<string, ExamTotals> {
  const out = new Map<string, ExamTotals>()
  for (const r of rows) {
    const n = Number(r.occurrences)
    if (!Number.isFinite(n) || n <= 0) continue
    const cur = out.get(r.word) ?? { ...EMPTY_EXAM }
    cur.total += n
    if ((EXAM_KINDS as readonly string[]).includes(r.kind)) cur[r.kind as ExamKind] += n
    out.set(r.word, cur)
  }
  return out
}

/** URL `exam` 값 — any(출현 있음) · none(출현 없음) · 시험 종류(그 종류에 출현). */
export type ExamFilter = 'any' | 'none' | ExamKind

export function parseExamFilter(v: string | null | undefined): ExamFilter | undefined {
  if (v === 'any' || v === 'none') return v
  return (EXAM_KINDS as readonly string[]).includes(v ?? '') ? (v as ExamKind) : undefined
}

/** 한 단어가 필터를 만족하는가. totals 가 없으면 출현 0. */
export function matchesExamFilter(totals: ExamTotals | undefined, filter: ExamFilter): boolean {
  const t = totals ?? EMPTY_EXAM
  if (filter === 'any') return t.total > 0
  if (filter === 'none') return t.total === 0
  return t[filter] > 0
}

/** kid_safe 필터 — yes · no · unknown(NULL = 미판정). */
export type KidSafeFilter = 'yes' | 'no' | 'unknown'
export function parseKidSafeFilter(v: string | null | undefined): KidSafeFilter | undefined {
  return v === 'yes' || v === 'no' || v === 'unknown' ? v : undefined
}

export function kidSafeLabel(v: boolean | null | undefined): '예' | '아니오' | '미판정' {
  return v === true ? '예' : v === false ? '아니오' : '미판정'
}

/** 있음/없음 필터(그림·음성). */
export type PresenceFilter = 'has' | 'none'
export function parsePresenceFilter(v: string | null | undefined): PresenceFilter | undefined {
  return v === 'has' || v === 'none' ? v : undefined
}

// ─────────────────────────────────────────────────────────────
// 조회
// ─────────────────────────────────────────────────────────────

const IN_CHUNK = 200

/** 화면에 보이는 단어들만 모아서 조회한다(쪽당 50어 · 한 번에 200어씩). 못 읽으면 null. */
export async function fetchExamTotals(
  client: SupabaseClient,
  words: readonly string[],
): Promise<Map<string, ExamTotals> | null> {
  if (words.length === 0) return new Map()
  const rows: ExamFrequencyRow[] = []
  for (let i = 0; i < words.length; i += IN_CHUNK) {
    const { data, error } = await client
      .from('dictionary_exam_frequency')
      .select('word, kind, occurrences')
      .in('word', words.slice(i, i + IN_CHUNK) as string[])
      .limit(5000)
    if (error) {
      console.error('[fetchExamTotals] failed:', error.message)
      return null
    }
    rows.push(...((data ?? []) as ExamFrequencyRow[]))
  }
  return sumExamOccurrences(rows)
}

// 필터용 전체 출현 집합 — 33천 행을 1,000 행씩 읽어야 해서 프로세스 안에 몇 분 쥐고 있는다.
const SET_TTL_MS = 5 * 60_000
let cached: { at: number; byWord: Map<string, ExamTotals> } | null = null

/** 필터(any · none · 종류)를 위한 단어별 합계 전체. 못 읽으면 null. now 는 테스트용 주입. */
export async function loadExamTotalsForFilter(
  client: SupabaseClient,
  now: number = Date.now(),
): Promise<Map<string, ExamTotals> | null> {
  if (cached && now - cached.at < SET_TTL_MS) return cached.byWord
  const rows: ExamFrequencyRow[] = []
  const page = 1000
  for (let from = 0; ; from += page) {
    const { data, error } = await client
      .from('dictionary_exam_frequency')
      .select('word, kind, occurrences')
      .order('word')
      .order('grade')
      .order('kind')
      .range(from, from + page - 1)
    if (error) {
      console.error('[loadExamTotalsForFilter] failed:', error.message)
      return null
    }
    const got = (data ?? []) as ExamFrequencyRow[]
    rows.push(...got)
    if (got.length < page) break
    if (from > 400_000) break
  }
  const byWord = sumExamOccurrences(rows)
  cached = { at: now, byWord }
  return byWord
}
