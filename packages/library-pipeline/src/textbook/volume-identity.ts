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

import { brandById, rungRole, type BrandDef, type RungRole } from './brand-catalog'
import { audienceOf } from './level-scale'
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
  /** 대상 한 줄 — `volumeAudience(...).label`. 판권면 「대상」·카탈로그 칸. */
  audienceLabel: string
  /** 표지에서 크게 — `volumeAudience(...).primary`(「7세 선행」). */
  audiencePrimary: string
  /** 표지에서 작게 — `volumeAudience(...).secondary`(「제 학년 초2~3 · V2」). */
  audienceSecondary: string
  /** 이 브랜드에서 이 권이 누구 책인가. */
  role: RungRole
}

export interface VolumeAudience {
  role: RungRole
  /** 주 표기 — 이 권을 집어 드는 독자. 표지에서 크게. */
  primary: string
  /** 보조 표기. 표지에서 작게. */
  secondary: string
  /** `primary · secondary` — 판권면 「대상」·카탈로그 칸. */
  label: string
}

function span(vLevels: readonly number[]) {
  const lo = Math.min(...vLevels)
  const hi = Math.max(...vLevels)
  const a = audienceOf(lo)
  const b = audienceOf(hi)
  const join = (x: string, y: string) => (x === y ? x : `${x}–${y}`)
  return {
    v: lo === hi ? `V${lo}` : `V${lo}–V${hi}`,
    reality: join(a.reality, b.reality),
    advanced: join(a.advanced, b.advanced),
  }
}

/**
 * **대상 표기의 정본 한 곳**(REVIEW-3 2) — 그 브랜드의 독자를 먼저 적는다.
 *
 * | 구분 | 주 표기 | 보조 표기 |
 * |---|---|---|
 * | 기본 | 「V4 · 초6~중1」(실제 대상) | 「선행 초3~4」 |
 * | 선행 | 「7세 선행」(선행 대상) | 「제 학년 초2~3 · V2」 |
 * | 최상위 | 「고3 상위」(실제 대상) | 「최상위 · V8」 |
 *
 * 값은 전부 `level-scale.ts`(DB 스냅샷)에서 온다. 표지 칩 · 판권면 · 어드민 카탈로그/발주가 이것을 쓴다.
 */
export function volumeAudience(brand: BrandDef, vLevels: readonly number[]): VolumeAudience {
  if (vLevels.length === 0) throw new Error(`${brand.name}: V 가 없는 권`)
  const role = rungRole(brand, vLevels[0]!)
  const x = span(vLevels)
  const [primary, secondary] =
    role === '기본'
      ? [`${x.v} · ${x.reality}`, `선행 ${x.advanced}`]
      : role === '선행'
        ? [`${x.advanced} 선행`, `제 학년 ${x.reality} · ${x.v}`]
        : [x.reality, `최상위 · ${x.v}`]
  return { role, primary, secondary, label: `${primary} · ${secondary}` }
}

type SeriesLike = Pick<SeriesDef, 'brand' | 'brandId' | 'short' | 'rungs'>
type RungLike = Pick<SeriesRung, 'step' | 'vLevels' | 'audience'>

/** 새 브랜드 권의 신원. `rung.audience` 가 없으면(기존 19권) null. */
export function volumeIdentityOf(series: SeriesLike, rung: RungLike): VolumeIdentity | null {
  if (!rung.audience) return null
  const brand = brandById(series.brandId)
  const vLevel = rung.vLevels[0]
  if (vLevel == null) throw new Error(`${series.brand} ${rung.step}권에 V 가 없다`)
  const aud = volumeAudience(brand, rung.vLevels)
  return {
    brandName: brand.name,
    brandNameKo: brand.nameKo,
    seriesName: series.brand,
    short: series.short ?? series.brand.split(' ').slice(-1)[0] ?? series.brand,
    n: rung.step,
    total: series.rungs.length,
    vLevel,
    audienceLabel: aud.label,
    audiencePrimary: aud.primary,
    audienceSecondary: aud.secondary,
    role: aud.role,
  }
}
