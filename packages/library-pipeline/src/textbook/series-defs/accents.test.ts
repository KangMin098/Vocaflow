// packages/library-pipeline/src/textbook/series-defs/accents.test.ts
//
// **31 시리즈 색이 `series-ink` 자로 갈리고 읽히는지** 잰다. 기준의 근거는 `accents.ts` 머리말.

import { describe, expect, it } from 'vitest'

import { COVER_PAPER, contrastRatio, rgbDistance, seriesInk } from '../series-ink'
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

const ORDER = ['미취학', '초등', '중등', '고등', '수능']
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

interface Entry { id: string; band: string | null; inks: string[] }
const DEPTHS = [1, 3, 5] // seriesInk(a, k, 5) → t = 0 · 0.5 · 1

const entries: Entry[] = [
  ...EXISTING.map((a) => ({ id: a, band: null })),
  ...(Object.entries(NEW_SERIES_ACCENT) as [NewSeriesId, string][]).map(([id, a]) => ({ id, band: BAND[brandOf(id)]! })),
].map((e) => {
  const accent = e.band === null ? e.id : NEW_SERIES_ACCENT[e.id as NewSeriesId]
  return { ...e, inks: DEPTHS.map((k) => seriesInk(accent, k, 5)) }
})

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

  it('같은 학교급 매대: 표지 면(t=0) 24 넘게 · 모든 깊이 16 넘게 갈린다', () => {
    for (const [a, b] of pairs()) {
      if (!sameShelf(a, b)) continue
      const d0 = rgbDistance(a.inks[0]!, b.inks[0]!)
      expect(d0, `${a.id} · ${b.id} 표지 면 ${d0.toFixed(1)}`).toBeGreaterThan(24)
      for (let t = 0; t < DEPTHS.length; t += 1) {
        const d = rgbDistance(a.inks[t]!, b.inks[t]!)
        expect(d, `${a.id} · ${b.id} 깊이 ${t} ${d.toFixed(1)}`).toBeGreaterThan(16)
      }
    }
  })

  it('31색 전체: 표지 면(t=0) 8 넘게 갈린다 — 구간이 hue 를 번갈아 쓰므로 다른 매대끼리는 약하다', () => {
    for (const [a, b] of pairs()) {
      const d = rgbDistance(a.inks[0]!, b.inks[0]!)
      expect(d, `${a.id} · ${b.id} ${d.toFixed(1)}`).toBeGreaterThan(8)
    }
  })

  it('모든 깊이에서 종이색 글자가 읽힌다(≥ 4.5:1)', () => {
    for (const e of entries) {
      for (const ink of e.inks) expect(contrastRatio(ink, COVER_PAPER), `${e.id} ${ink}`).toBeGreaterThanOrEqual(4.5)
    }
    for (const a of Object.values(NEW_SERIES_ACCENT)) expect(contrastRatio(a, COVER_PAPER)).toBeGreaterThanOrEqual(4.5)
  })

  describe('브랜드 hue', () => {
    const brands = Object.keys(BAND)

    it('같은 구간 브랜드끼리 40° 이상 · 이웃 구간끼리 25° 이상', () => {
      for (let i = 0; i < brands.length; i += 1) {
        for (let j = i + 1; j < brands.length; j += 1) {
          const a = brands[i]!
          const b = brands[j]!
          const gap = Math.abs(ORDER.indexOf(BAND[a]!) - ORDER.indexOf(BAND[b]!))
          if (gap > 1) continue
          const d = hueGap(BRAND_HUE[a as keyof typeof BRAND_HUE], BRAND_HUE[b as keyof typeof BRAND_HUE])
          expect(d, `${a}(${BAND[a]}) · ${b}(${BAND[b]}) hue 차 ${d}°`).toBeGreaterThanOrEqual(gap === 0 ? 40 : 25)
        }
      }
    })

    it('기존 세 시리즈 hue(전 학령 · 모든 매대)와 40° 이상', () => {
      for (const b of brands) {
        for (const h of EXISTING_HUE) {
          const d = hueGap(BRAND_HUE[b as keyof typeof BRAND_HUE], h)
          expect(d, `${b} · 기존 ${h.toFixed(1)}° 차 ${d.toFixed(1)}°`).toBeGreaterThanOrEqual(40)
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
