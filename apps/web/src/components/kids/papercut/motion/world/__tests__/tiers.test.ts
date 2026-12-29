import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { setGrowth } from '../../grow/growth'
import { airNow, gradeOf, ISLE6_LIGHTS, setAir, soften, worldTier } from '../air'
import { grounded, groundMark, groundUrl, islandNow } from '../ground'
import { TIMES, WEATHERS } from '../home-plan'
import { seaArt } from '../sea-art'
import { paperOnly } from '../../rig/__tests__/paper'

paperOnly()

const PUB = join(process.cwd(), 'public'), P = '/kids/papercut', SKY = `${P}/weather/sky-bg.webp`, FIELD = `${P}/weather/field.webp`, ROOM = `${P}/color/color-bg.webp`
afterEach(() => { setGrowth({ islandsDone: 0, levelsDone: 0 }); setAir({}) })
describe('세계의 단계', () => {
  it('걷는 섬이 단계를 정한다: 1~3 → 1 · 4~5 → 2 · 6 → 3', () => { expect([1, 2, 3, 4, 5, 6, 7].map(n => worldTier(n))).toEqual([1, 1, 1, 2, 2, 3, 3]); expect([0, 2, 3, 5, 6].map(n => islandNow(n))).toEqual([1, 3, 4, 6, 6]) })
  it('섬 1~3 의 장면은 지금 그림 그대로다', () => { for (const i of [1, 2, 3]) expect(grounded({ sky: SKY, field: FIELD, room: ROOM, pip: 'x' }, i)).toEqual({ sky: SKY, field: FIELD, room: ROOM, pip: 'x' }) })
  it('섬 4~6 은 하늘 · 땅 · 방만 바뀌고 그림이 다 있다', () => {
    for (const i of [4, 5, 6]) { const g = grounded({ sky: SKY, field: FIELD, room: ROOM, pip: 'x' }, i); expect(g.pip).toBe('x'); for (const u of [g.sky, g.field, g.room, groundMark(g.sky)!]) { expect([SKY, FIELD, ROOM]).not.toContain(u); expect(existsSync(join(PUB, u)), u).toBe(true) } }
    expect(groundUrl(`${P}/market/kitchen-bg.webp`, 'room', 6)).toBe(`${P}/market/kitchen-bg.webp`); expect(groundMark(SKY)).toBeNull()
  })
  it('바다도 같다: 단계 1 은 받은 그림, 2 · 3 은 먼 섬과 앞 바위가 더 있다', () => {
    const sea = `${P}/world/sea-bg.webp`; expect(seaArt(sea, 1).extra).toEqual([])
    for (const t of [2, 3] as const) { const s = seaArt(sea, t); for (const u of [s.bg!, ...s.waves!, ...s.extra]) expect(existsSync(join(PUB, u)), u).toBe(true) }
    expect(seaArt('/other.webp', 3).bg).toBeUndefined()
  })
  it('홈이 정한 때와 날씨를 이어받는다. 배경의 빛깔만 어두워지고 주인공 쪽은 덜 물든다', () => {
    setAir({ time: 'night', weather: 'rain' }); expect(airNow()).toEqual({ time: 'night', weather: 'rain' }); expect(gradeOf({ time: 'day', weather: 'clear' })).toBe(0xffffff)
    for (const time of TIMES) for (const weather of WEATHERS) { const g = gradeOf({ time, weather }), s = soften(g, 0.28); for (const b of [16, 8, 0]) { expect((g >> b) & 255).toBeGreaterThan(95); expect((s >> b) & 255).toBeGreaterThan(205) } }
    for (const [u, v] of ISLE6_LIGHTS) { expect(u).toBeGreaterThan(0.2); expect(v).toBeLessThan(0.8) }
  })
})
