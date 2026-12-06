// packages/library-pipeline/src/textbook/cover-art-plate.test.ts
//
// 표지 그림 판(`CoverSpec.artPlate`)의 계약 — 그림은 한 층을 더할 뿐이고, 없으면 표지가 바이트까지 같다.
//
// 폴백 해시는 artPlate 도입 직전 출력(2026-12-05, 전 시리즈 × 대기/완료 × 112·168·240 × 고정/유동 = 2052장)을
// 도입 전 코드와 나란히 돌려 같음을 확인한 뒤 고정한 값이다. 카탈로그·표지 배치를 의도적으로 바꾸면
// 이 값도 함께 바뀐다 — 그때는 brandFingerprint · legacy-cover-lock 과 같이 이유를 적고 갱신한다.
// 갱신 2026-12-05: 한 권짜리 시리즈 사다리 막대 높이 NaN → maxH(cover.ts). 기존 19권 잠금은 그대로다.

import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'

import { artPlateTextZones, coverSvg, coverTextZones, type CoverSpec } from './cover'
import { SERIES_CATALOG } from './series-catalog'
import { volumeIdentityOf } from './volume-identity'

const FALLBACK_HASH = '7b23543a042ccc58af3a3754b57785b1c0ebc5e14659e0251d1f5a01b2885762'

function allSpecs(): CoverSpec[] {
  const out: CoverSpec[] = []
  for (const s of SERIES_CATALOG)
    for (const r of s.rungs) {
      out.push({ brand: s.brand, step: r.step, totalSteps: s.rungs.length, schoolBand: r.schoolBand, accent: s.accent })
      const id = volumeIdentityOf(s, r)
      if (id)
        out.push({
          brand: id.seriesName,
          line: `${id.brandName} · ${id.short}`,
          step: id.n,
          volume: String(id.n),
          totalSteps: id.total,
          schoolBand: id.audiencePrimary,
          role: id.role,
          vLevel: id.vLevel,
          accent: s.accent,
        })
    }
  return out
}

const kite = (): CoverSpec => {
  const s = SERIES_CATALOG.find((x) => x.brandId === 'kite')!
  const r = s.rungs[0]!
  const id = volumeIdentityOf(s, r)!
  return {
    brand: id.seriesName,
    line: `${id.brandName} · ${id.short}`,
    step: id.n,
    volume: String(id.n),
    totalSteps: id.total,
    schoolBand: id.audiencePrimary,
    role: id.role,
    vLevel: id.vLevel,
    accent: s.accent,
  }
}

describe('표지 그림 판', () => {
  it('artPlate 가 없으면 출력이 도입 전과 바이트까지 같다(폴백 해시)', () => {
    const outs: string[] = []
    for (const sp of allSpecs())
      for (const pending of [false, true])
        for (const w of [112, 168, 240])
          for (const fluid of [false, true]) outs.push(coverSvg({ ...sp, pending }, w, { fluid }))
    expect(outs.length).toBe(2052)
    // 한 권짜리 시리즈의 사다리 막대가 NaN 이던 결함(2026-12-05 화면 확인)이 다시 오지 않게 한다.
    expect(outs.filter((o) => o.includes('NaN')).length).toBe(0)
    const got = createHash('sha256').update(outs.join('\n')).digest('hex')
    if (process.env.PRINT_FALLBACK_HASH) console.log('FALLBACK_HASH=' + got)
    expect(got).toBe(FALLBACK_HASH)
  })

  it('브랜드 권에 그림 판을 깔면 <image> 층이 들어가고 표식은 빠진다 · 신원 글자는 그대로', () => {
    const spec = kite()
    const plain = coverSvg(spec, 240)
    const art = coverSvg({ ...spec, artPlate: { url: 'plate.png' } }, 240)
    expect(art).toContain('<image href="plate.png"')
    expect(plain).not.toContain('<image')
    expect(plain).toContain('aria-hidden="true"') // 표식
    expect(art).not.toContain('aria-hidden="true"')
    const texts = (s: string) => [...s.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1])
    expect(texts(art)).toEqual(texts(plain))
    expect(art).not.toContain('opacity="0.84"')
  })

  it('needsScrim 이면 그림 위 글자 자리마다 종이색 반투명 판', () => {
    const spec = { ...kite(), artPlate: { url: 'p.png', needsScrim: true } }
    const svg = coverSvg(spec, 240)
    const onArt = coverTextZones(spec, 240).filter((z) => z.over === 'art')
    expect(onArt.length).toBe(2)
    expect(svg.match(/opacity="0\.84"/g)?.length).toBe(onArt.length)
  })

  it('URL 은 이스케이프된다 · 대기 권과 예전 배치(19권)는 그림 판을 받지 않는다', () => {
    expect(coverSvg({ ...kite(), artPlate: { url: 'a"b.png' } }, 240)).toContain('href="a&quot;b.png"')
    expect(coverSvg({ ...kite(), pending: true, artPlate: { url: 'p.png' } }, 240)).not.toContain('<image')
    const legacy: CoverSpec = { brand: 'Vocaflow Reading', step: 3, totalSteps: 7, schoolBand: '중학 1-2' }
    expect(coverSvg({ ...legacy, artPlate: { url: 'p.png' } }, 240)).toBe(coverSvg(legacy, 240))
    expect(coverTextZones(legacy)).toEqual([])
  })

  it('글자 자리는 표지 안에 있고, 그림 위 자리는 색면 위, 색면 자리는 그 아래', () => {
    for (const w of [112, 240]) {
      const H = Math.round(w / (5 / 7))
      const zones = coverTextZones(kite(), w)
      expect(zones.map((z) => z.id)).toEqual(expect.arrayContaining(['head', 'chip', 'volume', 'depth']))
      const bandTop = Math.round(H * 0.58)
      for (const z of zones) {
        expect(z.x).toBeGreaterThanOrEqual(0)
        expect(z.y).toBeGreaterThanOrEqual(0)
        expect(z.x + z.w).toBeLessThanOrEqual(w)
        expect(z.y + z.h).toBeLessThanOrEqual(H)
        if (z.over === 'art') expect(z.y + z.h).toBeLessThanOrEqual(bandTop)
        else expect(z.y).toBeGreaterThanOrEqual(bandTop)
      }
    }
  })
})

describe('artPlateTextZones — 그림 판 위 글자 자리를 원본 비율 좌표로', () => {
  const brandSpecs = allSpecs().filter((s) => s.line != null && coverTextZones(s).length > 0)

  it('브랜드 권마다 head·chip 두 자리 · 모두 0–1 안', () => {
    expect(brandSpecs.length).toBeGreaterThan(0)
    for (const s of brandSpecs) {
      const z = artPlateTextZones(s, { width: 1024, height: 1536 }, 168)
      expect(z.map((x) => x.id).sort()).toEqual(['chip', 'head'])
      for (const r of z) {
        expect(r.x).toBeGreaterThanOrEqual(0)
        expect(r.y).toBeGreaterThanOrEqual(0)
        expect(r.x + r.w).toBeLessThanOrEqual(1.0001)
        expect(r.y + r.h).toBeLessThanOrEqual(1.0001)
        expect(r.w).toBeGreaterThan(0)
        expect(r.h).toBeGreaterThan(0)
      }
    }
  })

  it('xMidYMid slice 계산과 맞는다 — 세로 2:3 판은 가로를 맞추고 위아래를 잘라 가운데', () => {
    const s = brandSpecs[0]!
    const W = 168
    const H = Math.round(W / (5 / 7))
    const spineW = Math.max(3, Math.round(W * 0.044))
    const box = { x: spineW + 0.5, y: 0.5, w: W - spineW - 1, h: Math.round(H * 0.58) - 0.5 }
    const sc = Math.max(box.w / 1024, box.h / 1536)
    const dh = 1536 * sc
    const oy = box.y + (box.h - dh) / 2
    const head = coverTextZones(s, W).find((z) => z.id === 'head')!
    const got = artPlateTextZones(s, { width: 1024, height: 1536 }, W).find((z) => z.id === 'head')!
    expect(got.x).toBeCloseTo((head.x - box.x) / (1024 * sc), 3)
    expect(got.y).toBeCloseTo((head.y - oy) / dh, 3)
    // 가로를 맞추므로 위쪽은 잘린다 — 첫 줄은 원본의 위 1/3 보다 아래(가운데 쪽)에 온다.
    expect(got.y).toBeGreaterThan(0.1)
  })

  it('그림 판을 받지 않는 권 · 크기 0 은 빈 배열', () => {
    const legacy: CoverSpec = { brand: 'Vocaflow Reading', step: 1, totalSteps: 7, schoolBand: '중1' }
    expect(artPlateTextZones(legacy, { width: 1024, height: 1536 })).toEqual([])
    expect(artPlateTextZones(brandSpecs[0]!, { width: 0, height: 1536 })).toEqual([])
  })
})
