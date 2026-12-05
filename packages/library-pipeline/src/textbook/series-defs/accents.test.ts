// packages/library-pipeline/src/textbook/series-defs/accents.test.ts
//
// **31 시리즈 색이 `series-ink` 자로 갈리고 읽히는지** 잰다. 기준의 근거는 `accents.ts` 머리말.

import { describe, expect, it } from 'vitest'

import { COVER_PAPER, contrastRatio, levelInk, rgbDistance, seriesInk } from '../series-ink'
import { SERIES_CATALOG } from '../series-catalog'
import { BRAND_HUE, NEW_SERIES_ACCENT, type NewSeriesId } from './accents'

/** 기존 세 시리즈 — 전 학령이라 모든 학교급 매대에 같이 선다. */
const EXISTING = ['#2E7D5A', '#8B5CF6', '#B5803A']

const BAND: Record<string, string> = {
  dot: '미취학', sprout: '미취학', nest: '미취학',
  pebble: '초등', kite: '초등', acorn: '초등',
  compass: '중등', keystone: '중등', anchor: '중등',
  summit: '고등', axis: '고등', prime: '고등',
  apex: '수능', zenith: '수능', sprint: '수능',
}

/** 시리즈 id 의 앞 토막이 브랜드 id 다(`acorn-voca-recall` → `acorn`). */
const brandOf = (id: string) => id.split('-')[0]!

const EXISTING_HUE = EXISTING.map(hueOf)

function hueOf(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  if (d === 0) return 0
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return h * 60
}
const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

/**
 * 깊이 표본 = **각 시리즈가 실제로 내는 V 들**(REVIEW-3 1 · 깊이가 V 에 묶였다).
 * 새 시리즈는 `levelInk(accent, V)`, 기존 세 시리즈는 `seriesInk(accent, 단, 단수)` 그대로다.
 * `inks` 는 V(1~8) → 그 V 의 표지 색면. 그 V 의 권이 없으면 비어 있다.
 */
interface Entry { id: string; band: string | null; accent: string; inks: Map<number, string> }

const catalogById = new Map(SERIES_CATALOG.map((s) => [s.id as string, s]))
const LEGACY_BY_ACCENT = new Map(
  SERIES_CATALOG.filter((s) => EXISTING.includes(s.accent)).map((s) => [s.accent, s]),
)

const entries: Entry[] = [
  ...EXISTING.map((a) => ({ id: a, band: null as string | null, accent: a })),
  ...(Object.entries(NEW_SERIES_ACCENT) as [NewSeriesId, string][]).map(([id, a]) => ({ id, band: BAND[brandOf(id)]!, accent: a })),
].map((e) => {
  const inks = new Map<number, string>()
  if (e.band === null) {
    const s = LEGACY_BY_ACCENT.get(e.accent)!
    s.rungs.forEach((r, i) => inks.set(r.vLevels[0]!, seriesInk(e.accent, i + 1, s.rungs.length)))
  } else {
    const s = catalogById.get(e.id)
    if (!s) throw new Error(`카탈로그에 없는 시리즈: ${e.id}`)
    for (const r of s.rungs) inks.set(r.vLevels[0]!, levelInk(e.accent, r.vLevels[0]!).fill)
  }
  return { ...e, inks }
})

/** 표지 면 = 그 accent 의 가장 밝은 깊이(V1). 매대에서 브랜드 색으로 읽히는 자리다. */
const face = (e: Entry) => (e.band === null ? seriesInk(e.accent, 1, 5) : levelInk(e.accent, 1).fill)

const sameShelf = (a: Entry, b: Entry) => a.band === null || b.band === null || a.band === b.band

function pairs(): [Entry, Entry][] {
  const out: [Entry, Entry][] = []
  for (let i = 0; i < entries.length; i += 1) for (let j = i + 1; j < entries.length; j += 1) out.push([entries[i]!, entries[j]!])
  return out
}

describe('브랜드 · 시리즈 색 표', () => {
  it('31 시리즈 · 6자리 hex · 서로 다르다', () => {
    expect(entries).toHaveLength(31)
    const all = entries.map((e) => (e.band === null ? e.id : NEW_SERIES_ACCENT[e.id as NewSeriesId]))
    for (const a of all) expect(a).toMatch(/^#[0-9A-F]{6}$/)
    expect(new Set(all).size).toBe(31)
  })

  it('모든 새 시리즈의 브랜드가 BRAND_HUE 와 학교급 표에 있다', () => {
    for (const id of Object.keys(NEW_SERIES_ACCENT)) {
      expect(BRAND_HUE).toHaveProperty(brandOf(id))
      expect(BAND[brandOf(id)], id).toBeDefined()
    }
  })

  it('같은 학교급 매대: 표지 면 24 넘게 · 같은 V 의 실제 권끼리 16 넘게 갈린다', () => {
    for (const [a, b] of pairs()) {
      if (!sameShelf(a, b)) continue
      const d0 = rgbDistance(face(a), face(b))
      expect(d0, `${a.id} · ${b.id} 표지 면 ${d0.toFixed(1)}`).toBeGreaterThan(24)
      for (const [v, ink] of a.inks) {
        const other = b.inks.get(v)
        if (!other) continue
        const d = rgbDistance(ink, other)
        expect(d, `${a.id} · ${b.id} V${v} ${d.toFixed(1)}`).toBeGreaterThan(16)
      }
    }
  })

  it('31색 전체: 표지 면 12 넘게 갈린다', () => {
    for (const [a, b] of pairs()) {
      const d = rgbDistance(face(a), face(b))
      expect(d, `${a.id} · ${b.id} ${d.toFixed(1)}`).toBeGreaterThan(12)
    }
  })

  it('모든 깊이에서 종이색 글자가 읽힌다(≥ 4.5:1)', () => {
    for (const e of entries) {
      for (const ink of e.inks.values()) expect(contrastRatio(ink, COVER_PAPER), `${e.id} ${ink}`).toBeGreaterThanOrEqual(4.5)
    }
    for (const a of Object.values(NEW_SERIES_ACCENT)) expect(contrastRatio(a, COVER_PAPER)).toBeGreaterThanOrEqual(4.5)
  })

  describe('브랜드 hue', () => {
    const brands = Object.keys(BAND)

    it('15 브랜드 hue 가 모두 다르고 서로 15° 이상 · 같은 구간끼리 40° 이상', () => {
      for (let i = 0; i < brands.length; i += 1) {
        for (let j = i + 1; j < brands.length; j += 1) {
          const a = brands[i]!
          const b = brands[j]!
          const d = hueGap(BRAND_HUE[a as keyof typeof BRAND_HUE], BRAND_HUE[b as keyof typeof BRAND_HUE])
          expect(d, `${a}(${BAND[a]}) · ${b}(${BAND[b]}) hue 차 ${d}°`).toBeGreaterThanOrEqual(BAND[a] === BAND[b] ? 40 : 15)
        }
      }
    })

    it('기존 세 시리즈 hue 와 20° 이상', () => {
      for (const b of brands) {
        for (const h of EXISTING_HUE) {
          const d = hueGap(BRAND_HUE[b as keyof typeof BRAND_HUE], h)
          expect(d, `${b} · 기존 ${h.toFixed(1)}° 차 ${d.toFixed(1)}°`).toBeGreaterThanOrEqual(20)
        }
      }
    })

    it('한 브랜드의 두 시리즈 accent hue 차 ≤ 15°', () => {
      const byBrand = new Map<string, string[]>()
      for (const [id, a] of Object.entries(NEW_SERIES_ACCENT)) byBrand.set(brandOf(id), [...(byBrand.get(brandOf(id)) ?? []), a])
      for (const [b, list] of byBrand) {
        for (let i = 0; i < list.length; i += 1) {
          for (let j = i + 1; j < list.length; j += 1) {
            const d = hueGap(hueOf(list[i]!), hueOf(list[j]!))
            expect(d, `${b} ${list[i]} · ${list[j]} hue 차 ${d.toFixed(1)}°`).toBeLessThanOrEqual(15)
          }
        }
      }
    })
  })
})
