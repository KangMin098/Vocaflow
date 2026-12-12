// apps/web/src/lib/csat/cover-brief-adapter.ts
//
// **표지 브리프 어댑터** — 화면·서버 액션이 브리프를 얻는 유일한 입구.
//
// ⚠️ 정본은 팀원 A 가 만드는 `assembleCoverBrief`(`@vocaflow/library-pipeline/textbook-cover-brief`,
//   브랜드 그림 문법 `BrandDef.coverArt` + 시리즈 + 권 수준)다. 2026-12-05 이 파일을 쓸 때 그 서브패스가
//   2026-12-05 리드 통합에서 정본 호출로 바꿨다 — 이 파일은 시리즈 id·권 번호를 정본 입력으로 옮기고
//   기존 19권(그림 문법 없음)을 보류 주문으로 감쌀 뿐이다.

import { createHash } from 'node:crypto'

import { BRAND_CATALOG, brandById } from '@vocaflow/library-pipeline/textbook-brand-catalog'
import { SERIES_CATALOG } from '@vocaflow/library-pipeline/textbook-series-catalog'
import { COVER_COMMON_AVOID, assembleCoverBrief, coverArtOf } from '@vocaflow/library-pipeline/textbook-cover-brief'

export const LEGACY_GRAMMAR_VERSION = 'legacy-held'

export interface VolumeBrief {
  brief: string
  briefHash: string
  grammarVersion: string
  brandId: string
  /** 기존 Vocaflow 권(신원 없음) — 주문은 넣되 보류한다. */
  legacy: boolean
}

export function briefHashOf(brief: string, grammarVersion: string): string {
  return createHash('sha256').update(`${grammarVersion}\n${brief}`).digest('hex')
}

/** 브랜드 그림 문법 한 덩이 — 화면의 「브랜드 문법 보기」가 그대로 보인다(정본 `BrandDef.coverArt`). */
export function brandGrammarText(brandId: string): string {
  const b = BRAND_CATALOG.find((x) => x.id === brandId)
  if (!b) return ''
  const art = coverArtOf(b.id)
  if (!art) return `브랜드: ${b.name}(${b.nameKo}) · 그림 문법 없음 — 기존 권은 개정 결정 전까지 보류`
  return [
    `브랜드: ${b.name}(${b.nameKo}) · ${b.schoolLevel} · 문법 ${art.version}`,
    `매체: ${art.medium}`,
    `흑백: ${art.grayscale}`,
    `구도: ${art.composition}`,
    `씨앗: ${art.seed}`,
    `색: ${art.palette.join(' · ')}`,
    `소재: ${art.subjects.join(' · ')}`,
    `금지: ${[...art.avoid, ...COVER_COMMON_AVOID].join(' · ')}`,
  ].join('\n')
}

export function assembleVolumeBrief(seriesId: string, step: number): VolumeBrief | null {
  const series = SERIES_CATALOG.find((s) => s.id === seriesId)
  const rung = series?.rungs.find((r) => r.step === step)
  if (!series || !rung) return null
  const brand = brandById(series.brandId)
  // 정본 — 브랜드 그림 문법 + 시리즈 + 권 수준(팀원 A). 문법이 없는 기존 19권은 null 이다.
  const canon = assembleCoverBrief({ series, rung })
  if (canon) {
    return {
      brief: canon.brief,
      briefHash: canon.briefHash,
      grammarVersion: canon.grammarVersion,
      brandId: brand.id,
      legacy: false,
    }
  }
  // 기존 Vocaflow 권 — 주문은 넣되 보류(개정 결정 필요). 그림 문법이 없으니 기록용 브리프만.
  const brief = `legacy volume ${series.id} #${step} — held: cover revision decision required`
  return {
    brief,
    briefHash: briefHashOf(brief, LEGACY_GRAMMAR_VERSION),
    grammarVersion: LEGACY_GRAMMAR_VERSION,
    brandId: brand.id,
    legacy: true,
  }
}
