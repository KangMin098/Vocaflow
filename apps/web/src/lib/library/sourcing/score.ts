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
  const genre = genreHits >= 2 ? 1 : genreHits === 1 ? 0.6 : 0.2
  if (genreHits === 0) notes.push('장르 표지 약함(검색 결과로만 걸림)')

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

  const fit = 0.5 * genre + 0.3 * audience + 0.2 * range
  return { fit: Math.round(fit * 1000) / 1000, notes }
}

export function combinedScore(pop: number | null, fit: number, rank: SourcingRequest['rank']): number {
  const w = RANK_WEIGHTS[rank]
  // 인기 신호가 없는 소스는 중간값(0.5)으로 보지 않고 0 — 신호 없는 것을 인기로 꾸미지 않는다
  return Math.round((w.pop * (pop ?? 0) + w.fit * fit) * 1000) / 1000
}
