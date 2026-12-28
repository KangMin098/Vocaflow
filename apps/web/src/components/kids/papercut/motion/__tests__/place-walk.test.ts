// apps/web/src/components/kids/papercut/motion/__tests__/place-walk.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { castOf } from '../grow/cast'
import { CROSS_S, GAP, greeters, greetSpots, islandArt, ISLANDS, seaOf, WELCOME_S } from '../place/walk-scene'

describe('자리 찾기의 무대', () => {
  it('멈춘 섬의 무리가 맞이한다(섬 1~3 첫째 · 4~5 둘째 · 6 셋째). 안내하는 아이는 겹치지 않는다', () => {
    for (const n of [1, 2, 3]) expect(greeters(n, 'pip')).toEqual(castOf(1).filter(w => w !== 'pip'))
    for (const n of [4, 5]) expect(greeters(n, 'pip')).toEqual(castOf(2)); expect(greeters(6, 'pip')).toEqual(castOf(3))
  })
  it('어느 섬에서 멈추든 서로 겹치지 않고 섬 앞에 선다', () => { for (const n of [3, 4]) { const s = greetSpots(n); expect(s).toHaveLength(n); for (let i = 1; i < n; i++) expect(s[i] - s[i - 1]).toBeGreaterThan(120); expect(s[n - 1]).toBeLessThan(GAP / 2) } })
  it('여섯 섬의 그림이 있고, 다 건너고 맞이해도 십이 초를 넘지 않는다', () => { expect(new Set(Array.from({ length: ISLANDS }, (_, i) => islandArt(i + 1))).size).toBe(6); expect(CROSS_S * 5 + WELCOME_S).toBeLessThan(12) })
  it('바다의 빛은 걸으며 스민다', () => { expect(seaOf(1)).toBe(0); expect(seaOf(3)).toBe(0); expect(seaOf(4)).toBe(1); expect(seaOf(6)).toBe(2) })
  it('맞고 틀림도 수도 받지 않는다', () => { const code = readFileSync('src/components/kids/papercut/motion/place/PlaceWalk.tsx', 'utf8'); expect(code).toContain('answered: () => void'); expect(code).not.toMatch(/correct|score|passed/i) })
})
