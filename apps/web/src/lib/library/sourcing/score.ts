// apps/web/src/lib/library/sourcing/score.ts
// 후보 점수 = w_pop·pop + w_fit·fit. 순수 함수 — 가중·백분위 정의는 이 파일 한 곳.
// 설계 §5.4

import type { SourcingRequest } from './request'
import { GENRE_KEYWORDS } from './genre-map'

export const RANK_WEIGHTS: Record<SourcingRequest['rank'], { pop: number; fit: number }> = {
  popularity: { pop: 0.7, fit: 0.3 },
  fit: { pop: 0.3, fit: 0.7 },
  balanced: { pop: 0.5, fit: 0.5 },
  recent: { pop: 0.5, fit: 0.5 },
}

/** 값 목록 → 같은 소스 안 백분위(0–1, 높을수록 인기). 동률은 같은 백분위. null 은 null. */
export function percentiles(values: Array<number | null>): Array<number | null> {
  const known = values.filter((v): v is number => v != null).sort((a, b) => a - b)
  if (known.length === 0) return values.map(() => null)
  if (known.length === 1) return values.map((v) => (v == null ? null : 1))
  return values.map((v) => {
    if (v == null) return null
    const below = known.filter((k) => k < v).length
    const equal = known.filter((k) => k === v).length
    return (below + (equal - 1) / 2) / (known.length - 1)
  })
}

export interface FitSignals {
  title: string
  subjects: string[]
  genre: string | null
  wordCount: number | null
  estVLevel: number | null
}

/** 성인 전용 주제 표지 — teen·child 요청에서 탈락 */
export const ADULT_ONLY = /erotic|sexual|sex instruction|pornograph|prostitut/i
/** 단편(집) 표지 — 제목·주제 */
export const SHORT_STORY = /short stor|short fiction|\bshorts\b|\bstories\b|\btales\b|novella/i
const YOUTH = /juvenile|children|young adult|boys|girls|school stories/i

export function fitScore(c: FitSignals, req: SourcingRequest): { fit: number; notes: string[] } {
  const notes: string[] = []
  const text = [c.genre ?? '', ...c.subjects].join(' | ')

  // 장르 일치 강도 — subjects/genre 에 키워드가 몇 번 나오는가(0, 1, 2+)
  let genreHits = 0
  for (const g of req.genres) {
    const re = new RegExp(GENRE_KEYWORDS[g].source, 'gi')
    genreHits = Math.max(genreHits, (text.match(re) ?? []).length)
  }
  // 장르 없는 요청(그림책 등)은 장르 축을 중립(0.6)으로 — 없는 조건으로 감점하지 않는다
  const genre = req.genres.length === 0 ? 0.6 : genreHits >= 2 ? 1 : genreHits === 1 ? 0.6 : 0.2
  if (req.genres.length > 0 && genreHits === 0) notes.push('장르 표지 약함(검색 결과로만 걸림)')

  // 대상 신호
  let audience = 0.5
  if (req.audience === 'teen' || req.audience === 'child') {
    if (YOUTH.test(text)) {
      audience = 1
      notes.push('청소년/아동 표지')
    }
  } else if (req.audience === 'adult' && !YOUTH.test(text)) audience = 0.8

  // 수준·길이
  let range = 0.5
  const { minWords, maxWords } = req.length
  if (c.wordCount != null && (minWords != null || maxWords != null)) {
    const ok = (minWords == null || c.wordCount >= minWords) && (maxWords == null || c.wordCount <= maxWords)
    range = ok ? 1 : 0
  }
  const { vLevelMin, vLevelMax } = req.level
  if (c.estVLevel != null && (vLevelMin != null || vLevelMax != null)) {
    const ok = (vLevelMin == null || c.estVLevel >= vLevelMin) && (vLevelMax == null || c.estVLevel <= vLevelMax)
    range = Math.min(range === 0.5 ? 1 : range, ok ? 1 : 0)
  }

  // 형태(kind) 신호 — 단편은 제목·주제의 단편 표지나 짧은 분량, 아동 그림책은 가장 쉬운 레벨
  let kind = 0.5
  if (req.kind === 'short_story') {
    if (SHORT_STORY.test([c.title, ...c.subjects].join(' | '))) {
      kind = 1
      notes.push('단편(집) 표지')
    } else if (c.wordCount != null) kind = c.wordCount <= 25_000 ? 1 : 0.2
    else kind = 0.3
  } else if (req.kind === 'picture_book' && req.audience === 'child' && c.estVLevel != null) {
    kind = c.estVLevel <= 2 ? 1 : c.estVLevel <= 3 ? 0.7 : 0.3
  }

  const fit = 0.45 * genre + 0.25 * audience + 0.15 * range + 0.15 * kind
  return { fit: Math.round(fit * 1000) / 1000, notes }
}

export function combinedScore(pop: number | null, fit: number, rank: SourcingRequest['rank']): number {
  const w = RANK_WEIGHTS[rank]
  // 인기 신호가 없는 소스는 중간값(0.5)으로 보지 않고 0 — 신호 없는 것을 인기로 꾸미지 않는다
  return Math.round((w.pop * (pop ?? 0) + w.fit * fit) * 1000) / 1000
}

// ── 보유가 적은 칸 우선 정렬 (지시함 ③-2) ─────────────────────────────────────────
// 후보의 「읽히는 칸」(0~11)에 발행 도서가 몇 권 있는지 보고, 적은 칸의 후보를 위로 올린다.
// 읽히는 칸이 없는 후보는 기존 순서를 지킨 채 뒤로 간다. 같은 보유 수·같은 칸 안에서는 기존 순서가 유지된다.

export type RungHeldCounts = ReadonlyMap<number, number> | Record<number, number>

/** 칸별 발행 도서 수 조회 — 목록에 없는 칸은 0권(공급 집계를 읽었을 때만 쓴다). */
export function heldAtRung(held: RungHeldCounts, rung: number): number {
  const v = held instanceof Map ? held.get(rung) : (held as Record<number, number>)[rung]
  return typeof v === 'number' ? v : 0
}

/** 읽히는 칸 값이 0~11 의 정수일 때만 칸으로 인정한다. */
export function validRung(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 11 ? v : null
}

export type CandidateSortMode = 'rung-need' | 'original'

/**
 * 후보 정렬. 'original' 은 입력 순서 그대로(복사본), 'rung-need' 는 칸 보유가 적은 후보 먼저.
 * 안정 정렬 — 입력 순서(=점수 순)가 동률 해소 기준이다.
 */
export function sortByRungNeed<T>(
  items: readonly T[],
  getRung: (item: T) => number | null | undefined,
  held: RungHeldCounts,
  mode: CandidateSortMode = 'rung-need',
): T[] {
  const indexed = items.map((item, i) => ({ item, i, rung: validRung(getRung(item)) }))
  if (mode === 'original') return indexed.map((x) => x.item)
  indexed.sort((a, b) => {
    if (a.rung == null && b.rung == null) return a.i - b.i
    if (a.rung == null) return 1
    if (b.rung == null) return -1
    return heldAtRung(held, a.rung) - heldAtRung(held, b.rung) || a.i - b.i
  })
  return indexed.map((x) => x.item)
}
