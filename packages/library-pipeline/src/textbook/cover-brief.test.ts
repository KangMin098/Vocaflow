// packages/library-pipeline/src/textbook/cover-brief.test.ts
//
// 브랜드 그림 문법 15벌과 브리프 조립을 잠근다(COVER-IMAGE-WORKORDER 2·3절).

import { describe, expect, it } from 'vitest'

import { BRAND_CATALOG, COVER_ART_PAPER, type BrandDef } from './brand-catalog'
import { brandFingerprint } from './brand'
import { COVER_COMMON_AVOID, SERIES_ART_THEME, assembleCoverBrief, readerAgeOf } from './cover-brief'
import { SERIES_CATALOG } from './series-catalog'
import { COVER_PAPER } from './series-ink'

const NEW_SERIES = SERIES_CATALOG.filter((s) => s.brandId !== 'vocaflow')
const VOLUMES = NEW_SERIES.flatMap((series) => series.rungs.map((rung) => ({ series, rung })))
const ART_BRANDS = BRAND_CATALOG.filter((b) => b.coverArt)

describe('브랜드 그림 문법', () => {
  it('vocaflow 를 뺀 15 브랜드만 문법을 갖고, 기존 지문은 그대로다', () => {
    expect(ART_BRANDS.map((b) => b.id)).not.toContain('vocaflow')
    expect(ART_BRANDS).toHaveLength(15)
    expect(brandFingerprint()).toBe('8ded9c49')
  })

  it('매체 · 흑백 명암 구조가 브랜드끼리 겹치지 않는다', () => {
    expect(new Set(ART_BRANDS.map((b) => b.coverArt!.medium)).size).toBe(15)
    expect(new Set(ART_BRANDS.map((b) => b.coverArt!.grayscaleKey)).size).toBe(15)
  })

  it('색은 2~3개 hex 이고 종이색으로 끝난다', () => {
    expect(COVER_ART_PAPER).toBe(COVER_PAPER)
    for (const b of ART_BRANDS) {
      const p = b.coverArt!.palette
      expect(p.length).toBeGreaterThanOrEqual(2)
      expect(p.length).toBeLessThanOrEqual(3)
      for (const c of p) expect(c).toMatch(/^#[0-9A-F]{6}$/i)
      expect(p[p.length - 1]).toBe(COVER_PAPER)
    }
  })

  it('소재 범위 · 금지 목록 · 버전이 비어 있지 않다', () => {
    for (const b of ART_BRANDS) {
      expect(b.coverArt!.subjects.length).toBeGreaterThanOrEqual(4)
      expect(b.coverArt!.avoid.length).toBeGreaterThan(0)
      expect(b.coverArt!.version).toBeTruthy()
    }
  })
})

describe('브리프 조립', () => {
  it('새 28 시리즈 76권 전부 조립되고 해시가 서로 다르다', () => {
    expect(VOLUMES).toHaveLength(76)
    const briefs = VOLUMES.map((v) => assembleCoverBrief(v))
    for (const b of briefs) expect(b).not.toBeNull()
    expect(new Set(briefs.map((b) => b!.briefHash)).size).toBe(76)
    expect(new Set(briefs.map((b) => b!.brief)).size).toBe(76)
    for (const b of briefs) expect(b!.briefHash).toMatch(/^[0-9a-f]{16}$/)
  })

  it('모든 새 시리즈에 그림 주제가 있다', () => {
    for (const s of NEW_SERIES) expect(SERIES_ART_THEME[s.id], s.id).toBeTruthy()
  })

  it('기존 세 시리즈(19권)는 브리프가 없다', () => {
    for (const series of SERIES_CATALOG.filter((s) => s.brandId === 'vocaflow')) {
      for (const rung of series.rungs) expect(assembleCoverBrief({ series, rung })).toBeNull()
    }
  })

  it('브리프는 세로 2:3 · 글자 금지 · 공통 금지를 담는다', () => {
    const b = assembleCoverBrief(VOLUMES[0]!)!
    expect(b.brief).toContain('2:3')
    expect(b.brief).toContain('no text')
    for (const a of COVER_COMMON_AVOID) expect(b.brief).toContain(a)
    expect(b.brief).toMatch(/OMR/)
  })

  it('독자 나이가 밀도를 가른다', () => {
    expect(readerAgeOf('7세')).toBe('preschool')
    expect(readerAgeOf('초2~3')).toBe('early-elementary')
    expect(readerAgeOf('초6~중1')).toBe('upper-elementary')
    expect(readerAgeOf('중2')).toBe('middle')
    expect(readerAgeOf('고3 상위')).toBe('high')
    const ages = new Set(VOLUMES.map((v) => assembleCoverBrief(v)!.readerAge))
    expect(ages.size).toBeGreaterThanOrEqual(4)
  })

  it('같은 입력이면 같은 해시, 문법을 고치면 해시가 바뀐다', () => {
    const vol = VOLUMES[0]!
    const a = assembleCoverBrief(vol)!
    expect(assembleCoverBrief(vol)!.briefHash).toBe(a.briefHash)
    const brand = BRAND_CATALOG.find((b) => b.id === vol.series.brandId) as BrandDef
    const before = brand.coverArt!
    try {
      ;(brand as { coverArt?: BrandDef['coverArt'] }).coverArt = { ...before, medium: `${before.medium}, revised` }
      expect(assembleCoverBrief(vol)!.briefHash).not.toBe(a.briefHash)
      ;(brand as { coverArt?: BrandDef['coverArt'] }).coverArt = { ...before, version: 'ca-test' }
      const c = assembleCoverBrief(vol)!
      expect(c.grammarVersion).toContain('ca-test')
      expect(c.briefHash).not.toBe(a.briefHash)
    } finally {
      ;(brand as { coverArt?: BrandDef['coverArt'] }).coverArt = before
    }
    expect(assembleCoverBrief(vol)!.briefHash).toBe(a.briefHash)
  })
})
