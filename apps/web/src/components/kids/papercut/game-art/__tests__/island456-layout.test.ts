// apps/web/src/components/kids/papercut/game-art/__tests__/island456-layout.test.ts
// 섬 4 · 5 · 6 의 안 지도: 그림이 있고, 구역 5 × 자리 6 이 모두 그림 안에 서로 떨어져 있다.
import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GAME_ASSETS } from '../assets.generated'
import { ISLAND_LAYOUTS, fitsLayout } from '../GameMap'

const pub = resolve(__dirname, '../../../../../../public')
describe.each([4, 5, 6])('섬 %i 안 지도', no => {
  const lay = ISLAND_LAYOUTS[no - 1]!, art = GAME_ASSETS[lay.bg as keyof typeof GAME_ASSETS]
  it('그림이 목록과 같은 크기로 있다', () => { expect(existsSync(pub + art.src)).toBe(true); expect(statSync(pub + art.src).size).toBe(art.bytes) })
  it('구역 다섯 · 자리 여섯이 그림 안에 있고 겹치지 않는다', () => {
    expect(lay.spots.map(r => r.length)).toEqual([6, 6, 6, 6, 6]); expect(lay.gates).toHaveLength(5)
    const all = lay.spots.flat(); for (const [x, y] of [...all, ...lay.gates, ...lay.line.flat(), lay.summit, lay.dock]) { expect(x).toBeGreaterThan(2); expect(x).toBeLessThan(98); expect(y).toBeGreaterThan(8); expect(y).toBeLessThan(97) }
    for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(all[i][0] - all[j][0], (all[i][1] - all[j][1]) / 1.5)).toBeGreaterThan(lay.nodePct)
  })
  it('레벨 다섯 × 유닛 여섯이 들어간다', () => { expect(fitsLayout(Array.from({ length: 5 }, (_, l) => ({ unitIds: Array.from({ length: 6 }, (_, u) => `${l}-${u}`) })), lay)).toBe(true) })
})
