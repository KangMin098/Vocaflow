// packages/library-pipeline/src/textbook/volume-identity.ts
//
// **한 권의 신원 — 브랜드 → 시리즈 → 권 · 대상 · 기본/선행.**
//
// 표지·판권면은 원래 `Vocaflow` 한 브랜드 · 일곱 단 사다리 · 「n단 · 학령」만 알았다.
// 학교급 브랜드(2026-12-05 · brand-portfolio)의 권은 이 셋이 다 다르다 — 브랜드가 따로 있고,
// 시리즈 권 수가 2~6권이고, 대상은 학령이 아니라 `level-scale.ts` 의 실제·선행 수준이다.
//
// ⚠️ **`rung.audience` 가 있는 권에만 신원을 낸다.** 기존 세 시리즈(이미 낸 19권)는 null 이고,
//   표지·판권면이 예전 경로 그대로 찍힌다 — 그 출력이 바뀌면 19권이 전부 「개정」이 된다.

import { brandById, rungRole } from './brand-catalog'
import { levelAudienceLabel } from './level-scale'
import type { SeriesDef } from './series-catalog'
import type { SeriesRung } from './series'

export interface VolumeIdentity {
  /** 브랜드 영문 — `BrandDef.name` (「Kite」). */
  brandName: string
  /** 브랜드 한글 — `BrandDef.nameKo` (「카이트」). */
  brandNameKo: string
  /** 시리즈 이름 — `SeriesDef.brand` (「Kite Grammar」). */
  seriesName: string
  /** 표지 짧은 이름 — `SeriesDef.short` (「GRAMMAR」). 없으면 시리즈 이름의 마지막 낱말. */
  short: string
  /** 시리즈 안의 권 번호(1부터). */
  n: number
  /** 시리즈 권 수. 사다리 띠가 이 칸 수다. */
  total: number
  vLevel: number
  /** 「V4 · 초6~중1 · 선행 초3~4」 — `levelAudienceLabel`. */
  audienceLabel: string
  /** 이 브랜드에서 이 권이 누구 책인가. */
  role: '기본' | '선행'
}

type SeriesLike = Pick<SeriesDef, 'brand' | 'brandId' | 'short' | 'rungs'>
type RungLike = Pick<SeriesRung, 'step' | 'vLevels' | 'audience'>

/** 새 브랜드 권의 신원. `rung.audience` 가 없으면(기존 19권) null. */
export function volumeIdentityOf(series: SeriesLike, rung: RungLike): VolumeIdentity | null {
  if (!rung.audience) return null
  const brand = brandById(series.brandId)
  const vLevel = rung.vLevels[0]
  if (vLevel == null) throw new Error(`${series.brand} ${rung.step}권에 V 가 없다`)
  return {
    brandName: brand.name,
    brandNameKo: brand.nameKo,
    seriesName: series.brand,
    short: series.short ?? series.brand.split(' ').slice(-1)[0] ?? series.brand,
    n: rung.step,
    total: series.rungs.length,
    vLevel,
    audienceLabel: levelAudienceLabel(rung.vLevels),
    role: rungRole(brand, vLevel),
  }
}
