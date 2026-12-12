// apps/web/src/lib/teacher/band-distribution.ts
// 교사·학급(4막 O) — 학급 구성원의 구간(audience_band) × 칸(current_v_level) 분포를 표로 모으는 순수 함수.
// 입력은 RPC `class_band_distribution` 이 돌려주는 집계 행(band · level · n)이다 — 개인 행은 화면에 오지 않는다.

import { RUNG_LEVELS } from '@/lib/curriculum/bands'
import { AUDIENCE_BANDS, type AudienceBand } from '@/lib/learner/audience'

export type BandKey = AudienceBand | 'unset'
/** 칸 열 — 0~11, 미진단은 'none' */
export type LevelKey = number | 'none'

export interface BandLevelRow {
  band: string | null
  level: number | null
  n: number | null
}

export interface BandDistribution {
  total: number
  bands: readonly BandKey[]
  levels: readonly LevelKey[]
  /** counts[band][String(level)] */
  counts: Record<BandKey, Record<string, number>>
  bandTotals: Record<BandKey, number>
  levelTotals: Record<string, number>
  max: number
}

export const DIST_BANDS: readonly BandKey[] = [...AUDIENCE_BANDS, 'unset']
export const DIST_LEVELS: readonly LevelKey[] = [...RUNG_LEVELS, 'none']

function bandKey(b: string | null): BandKey {
  return (AUDIENCE_BANDS as readonly string[]).includes(b ?? '') ? (b as AudienceBand) : 'unset'
}

function levelKey(l: number | null): LevelKey {
  return typeof l === 'number' && Number.isInteger(l) && l >= 0 && l <= 11 ? l : 'none'
}

export function buildBandDistribution(rows: readonly BandLevelRow[]): BandDistribution {
  const counts = {} as Record<BandKey, Record<string, number>>
  const bandTotals = {} as Record<BandKey, number>
  const levelTotals: Record<string, number> = {}
  for (const b of DIST_BANDS) {
    counts[b] = {}
    bandTotals[b] = 0
  }
  for (const l of DIST_LEVELS) levelTotals[String(l)] = 0
  let total = 0
  let max = 0
  for (const r of rows) {
    const n = typeof r.n === 'number' && Number.isFinite(r.n) && r.n > 0 ? Math.trunc(r.n) : 0
    if (n === 0) continue
    const b = bandKey(r.band)
    const l = String(levelKey(r.level))
    const v = (counts[b][l] ?? 0) + n
    counts[b][l] = v
    bandTotals[b] += n
    levelTotals[l] = (levelTotals[l] ?? 0) + n
    total += n
    if (v > max) max = v
  }
  return { total, bands: DIST_BANDS, levels: DIST_LEVELS, counts, bandTotals, levelTotals, max }
}
