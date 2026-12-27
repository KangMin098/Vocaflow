import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { dimmed, HOME, LAMPS, LIGHTS, MARKS, marksOf, timeAt, TIMES, WEATHER_LIGHT, WEATHERS } from '../home-plan'

const PUB = join(process.cwd(), 'public/kids/papercut')
describe('홈의 세 단계', () => {
  it('하루 스물네 시각이 네 때로 빠짐없이 나뉜다', () => { expect([4, 5, 9, 10, 16, 17, 19, 20, 0].map(timeAt)).toEqual(['night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night', 'night']) })
  it('마친 섬의 상징물만 선다: 단계 1 은 없고, 셋째 섬부터 섬 수만큼', () => { expect([0, 2, 3, 4, 5, 6, 9].map(n => marksOf({ islandsDone: n, levelsDone: n * 5 }))).toEqual([0, 0, 3, 4, 5, 6, 6]) })
  it('때와 날씨마다 빛의 값이 있고, 어두운 때에만 등불이 켜진다', () => {
    for (const t of TIMES) expect(LIGHTS[t].key[1]).toBeGreaterThan(0)
    for (const w of WEATHERS) expect(WEATHER_LIGHT[w].dim).toBeGreaterThan(0.7)
    expect([LIGHTS.morning.lamp, LIGHTS.day.lamp]).toEqual([0, 0]); expect(LIGHTS.night.lamp).toBe(1); expect(dimmed(0xffffff, 0.5)).toBe(0x808080)
  })
  it('상징물과 등불은 그림 안에 있고, 상징물은 땅의 앞쪽(아이가 누르는 곳)에 오지 않는다', () => {
    for (const m of MARKS) { expect(m.x).toBeGreaterThan(0); expect(m.x).toBeLessThan(HOME.w); expect(m.y).toBeLessThan(HOME.h * 0.55) }
    for (const l of LAMPS) expect(l.y).toBeLessThan(HOME.h)
  })
  it('그림이 다 있다', () => { for (const n of ['home2-sky', 'home2-back', 'home2-mid', 'home2-front', 'home3-paper', 'home3-back', 'home3-mid', 'home3-key', 'home3-cool', 'light', 'mark-1', 'mark-2', 'mark-3', 'mark-4', 'mark-5', 'mark-6', 'mark-sails', 'prop-boat', 'prop-pinwheel', 'prop-lamp', 'prop-flag-1', 'prop-flag-4']) expect(existsSync(join(PUB, `world/${n}.webp`)), n).toBe(true) })
})
