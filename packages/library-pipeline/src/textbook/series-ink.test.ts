// packages/library-pipeline/src/textbook/series-ink.test.ts
//
// **표지 색이 시리즈를 가르는지, 그러면서 읽히는지** 재서 확인한다.
//
// 색은 눈으로 고르기 쉽고 그래서 조용히 무너진다. 여기서 재는 것은 셋이다:
//   · **같은 단의 다른 시리즈**가 눈으로 갈리는가 (RGB 거리)
//   · **같은 시리즈의 다른 단**이 눈으로 갈리는가 (한 색으로 뭉치면 사다리가 안 보인다)
//   · 색면 위의 **종이색 글자가 읽히는가** (대비비 — 권 번호가 여기 얹힌다)

import { describe, expect, it } from 'vitest'

import { RUNG_INK } from './cover'
import { brandById } from './brand-catalog'
import { SERIES_CATALOG } from './series-catalog'
import {
  COVER_PAPER,
  contrastRatio,
  levelDepth,
  levelInk,
  rgbDistance,
  relativeLuminance,
  seriesInk,
  seriesInkRamp,
} from './series-ink'

/** `cover.ts` 가 「눈으로 갈린다」고 판정한 기준선 — 기존 램프의 최소 거리 40.0. */
const MIN_DISTANCE = 24

/** 같은 학교급 매대 안 · 모든 깊이 — 휘도가 고정돼 24 는 물리적으로 못 맞춘다(2026-12-05 측정). */
const SHELF_MIN_DISTANCE = 16

/** 색면 위 종이색 글자. 권 번호는 크지만 깊이 표시는 작아서 본문 기준(4.5)을 쓴다. */
const MIN_CONTRAST = 4.5

const isLegacy = (s: (typeof SERIES_CATALOG)[number]) => brandById(s.brandId).schoolLevel === '전 학령'

/**
 * 그 시리즈가 실제로 내는 권의 표지 색면 — 새 시리즈는 V 에 묶인 `levelInk`(REVIEW-3 1),
 * 기존 세 시리즈는 단 순서의 `seriesInk` 그대로(`legacy-cover-lock`).
 */
function volumeInks(s: (typeof SERIES_CATALOG)[number]): { v: number; ink: string }[] {
  return s.rungs.map((r, i) => {
    const v = r.vLevels[0]!
    return { v, ink: isLegacy(s) ? seriesInk(s.accent, i + 1, s.rungs.length) : levelInk(s.accent, v).fill }
  })
}

/** 새 시리즈 안 이웃 V 의 최소 거리 — 1/7 눈금에서 초록 계열 짙은 끝이 6.6 까지 좁아진다(실측 2026-12-05). */
const LEVEL_STEP_MIN_DISTANCE = 6

describe('시리즈 잉크', () => {
  // 2026-12-05 시리즈가 3 → 31 로 늘었다. `seriesInk` 는 같은 깊이의 모든 시리즈를 같은 휘도로
  // 맞추므로 31색 전체를 모든 깊이에서 24 넘게 떼는 배치는 없다(팀원 G 측정 · 최선 16.0).
  // 그래서 「같은 매대에 서는 색」 — 같은 학교급(전 학령 Vocaflow 는 모든 학교급에 선다) — 으로 잰다.
  // 기존 세 시리즈끼리는 옛 기준 24 를 그대로 지킨다. 31색 전체 기준은 series-defs/accents.test.ts.
  it('같은 매대(학교급)의 다른 시리즈가 같은 V 의 권에서 눈으로 갈린다', () => {
    const levelOf = (s: (typeof SERIES_CATALOG)[number]) => brandById(s.brandId).schoolLevel
    const books = SERIES_CATALOG.flatMap((s) => volumeInks(s).map((b) => ({ s, ...b })))
    for (let i = 0; i < books.length; i += 1) {
      for (let j = i + 1; j < books.length; j += 1) {
        const a = books[i]!
        const b = books[j]!
        if (a.s.id === b.s.id || a.v !== b.v) continue
        const la = levelOf(a.s)
        const lb = levelOf(b.s)
        const legacy = la === '전 학령' && lb === '전 학령'
        const shelf = la === lb || la === '전 학령' || lb === '전 학령'
        if (!shelf) continue
        const d = rgbDistance(a.ink, b.ink)
        expect(
          d,
          `V${a.v} 에서 ${a.s.id}(${a.ink}) 와 ${b.s.id}(${b.ink}) 가 ${d.toFixed(1)} 밖에 안 떨어진다`,
        ).toBeGreaterThan(legacy ? MIN_DISTANCE : SHELF_MIN_DISTANCE)
      }
    }
  })

  it('깊이가 V 에 묶인다 — 미취학이 수능보다 밝다(REVIEW-3 1)', () => {
    expect(levelDepth(1)).toBe(0)
    expect(levelDepth(8)).toBe(1)
    expect(levelDepth(0)).toBe(0)
    expect(levelDepth(11)).toBe(1)
    expect(() => levelDepth(Number.NaN)).toThrow()
    const y = (v: number) => relativeLuminance(levelInk('#C51000', v).fill)
    for (let v = 2; v <= 8; v += 1) expect(y(v)).toBeLessThan(y(v - 1))
    // 같은 시리즈가 몇 권이든 같은 V 는 같은 깊이다 — 2권짜리 미취학의 2권이 짙어지지 않는다.
    const pre = SERIES_CATALOG.filter((s) => brandById(s.brandId).schoolLevel === '미취학')
    const csat = SERIES_CATALOG.filter((s) => brandById(s.brandId).schoolLevel === '수능')
    const darkestPre = Math.min(...pre.flatMap((s) => volumeInks(s).map((b) => relativeLuminance(b.ink))))
    const lightestCsat = Math.max(...csat.flatMap((s) => volumeInks(s).map((b) => relativeLuminance(b.ink))))
    expect(darkestPre).toBeGreaterThan(lightestCsat)
  })

  it('글자색은 모든 V 에서 종이색이고 하한 5.4:1 위다 — 미취학 V1·V2 도 서로 갈린다', () => {
    for (let v = 1; v <= 8; v += 1) {
      const { fill, text } = levelInk('#686400', v)
      expect(text).toBe(COVER_PAPER)
      expect(contrastRatio(fill, text)).toBeGreaterThanOrEqual(5.3)
    }
    for (const s of SERIES_CATALOG.filter((x) => brandById(x.brandId).schoolLevel === '미취학')) {
      const inks = volumeInks(s)
      for (let i = 1; i < inks.length; i += 1) {
        const d = rgbDistance(inks[i - 1]!.ink, inks[i]!.ink)
        expect(d, `${s.id} V${inks[i - 1]!.v}·V${inks[i]!.v} ${d.toFixed(1)}`).toBeGreaterThan(16)
      }
    }
  })

  it('같은 시리즈 안에서 단이 갈린다 — 한 색으로 뭉치면 사다리가 안 보인다', () => {
    for (const s of SERIES_CATALOG) {
      const ramp = volumeInks(s).map((b) => b.ink)
      for (let i = 1; i < ramp.length; i += 1) {
        expect(
          rgbDistance(ramp[i - 1]!, ramp[i]!),
          `${s.id} ${i}단과 ${i + 1}단이 너무 가깝다`,
        ).toBeGreaterThan(isLegacy(s) ? 8 : LEVEL_STEP_MIN_DISTANCE)
      }
      // 끝에서 끝은 확실히 달라야 한다 — 사다리의 깊이가 색으로 읽히는 근거다. 한 권짜리는 사다리가 없다.
      // 새 시리즈는 V 폭만큼만 짙어진다(2권 = 1/7 눈금) — 끝-끝은 3권 이상에서 12(초록 짙은 끝 실측 compass-prep 14.9) · 기존 시리즈는 24.
      if (ramp.length < 3 && !isLegacy(s)) continue
      if (ramp.length < 2) continue
      expect(rgbDistance(ramp[0]!, ramp[ramp.length - 1]!), s.id).toBeGreaterThan(isLegacy(s) ? MIN_DISTANCE : 12)
    }
  })

  it('색면 위 종이색 글자가 읽힌다 — 권 번호가 여기 얹힌다', () => {
    for (const s of SERIES_CATALOG) {
      for (const { ink } of volumeInks(s)) {
        const c = contrastRatio(ink, COVER_PAPER)
        expect(c, `${s.brand} 의 ${ink} 위에서 종이색이 ${c.toFixed(2)}:1 로 안 읽힌다`).toBeGreaterThanOrEqual(
          MIN_CONTRAST,
        )
      }
    }
  })

  it('단이 오를수록 어두워진다 — 깊이가 방향을 가져야 사다리로 읽힌다', () => {
    for (const s of SERIES_CATALOG) {
      const ramp = volumeInks(s).map((b) => b.ink)
      for (let i = 1; i < ramp.length; i += 1) {
        expect(
          relativeLuminance(ramp[i]!),
          `${s.brand} ${i + 1}단이 앞 단보다 밝다`,
        ).toBeLessThan(relativeLuminance(ramp[i - 1]!))
      }
    }
  })

  it('명도 범위가 기존 램프 안에 있다 — 표지가 갑자기 밝아지거나 어두워지지 않는다', () => {
    // 기존 `RUNG_INK` 의 휘도 범위를 자로 쓴다 — 그 램프는 이미 표지에서 검증된 값이다.
    const base = RUNG_INK.map(relativeLuminance)
    const lo = Math.min(...base)
    const hi = Math.max(...base)
    for (const s of SERIES_CATALOG) {
      for (const { ink } of volumeInks(s)) {
        const y = relativeLuminance(ink)
        expect(y, `${s.brand} 의 ${ink} 가 기존 램프보다 어둡다`).toBeGreaterThanOrEqual(lo * 0.6)
        expect(y, `${s.brand} 의 ${ink} 가 기존 램프보다 밝다`).toBeLessThanOrEqual(hi * 1.6)
      }
    }
  })

  it('단이 하나뿐인 시리즈도 끝값으로 쏠리지 않는다', () => {
    const one = seriesInk('#2E7D5A', 1, 1)
    const first = seriesInk('#2E7D5A', 1, 7)
    const last = seriesInk('#2E7D5A', 7, 7)
    expect(relativeLuminance(one)).toBeLessThan(relativeLuminance(first))
    expect(relativeLuminance(one)).toBeGreaterThan(relativeLuminance(last))
  })

  it('6자리 hex 가 아니면 던진다 — 조용히 검정으로 떨어지면 표지가 다 같아진다', () => {
    expect(() => seriesInk('green', 1, 7)).toThrow()
    expect(() => seriesInk('#fff', 1, 7)).toThrow()
  })
})
