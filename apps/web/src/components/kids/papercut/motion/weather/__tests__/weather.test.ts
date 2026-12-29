import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { WEATHER_CATALOG, WEATHER_PARTS } from '../parts'
import { CAPTION, mix, ORB, STARS, THING, TONES, WEATHER_SEQUENCES } from '../weather-scene'

const all = Object.values(WEATHER_SEQUENCES)
describe('날씨', () => {
  it('있는 부품·동작만 부르고, 부품마다 쓰는 자리가 셋 이상', () => { for (const s of all) expect(validateSequence(s, WEATHER_CATALOG)).toEqual([]); for (const p of Object.values(WEATHER_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('낱말이 먼저 다 들리고(가장 긴 말 0.83초) 그다음 움직인다', () => { expect(all).toHaveLength(8); for (const s of all) { expect(s.steps[0]).toMatchObject({ at: 0, part: 'line', move: 'say' }); expect(Math.min(...s.steps.slice(2).map(x => x.at))).toBeGreaterThanOrEqual(830); expect(s.ms).toBeLessThanOrEqual(3000) } })
  it('hot 과 cold 는 같은 데까지 가고 그 뒤만 다르다. 물건에 닿지 않는다', () => { const a = WEATHER_SEQUENCES.hot.steps, b = WEATHER_SEQUENCES.cold.steps; expect(a.slice(0, 3)).toEqual(b.slice(0, 3)); expect(a.map(x => x.at)).toEqual(b.map(x => x.at)); expect(THING.x - THING.stop).toBeGreaterThan(180) })
  it('해·달·별은 자막 자리를 비켜 뜬다', () => { const clear = (x: number, y: number, w: number) => x - w / 2 > CAPTION.right - 40 || x + w / 2 < CAPTION.left + 40 || y - w / 2 > CAPTION.bottom - 12; for (const [x, y, w] of STARS) expect(clear(x, y, w), `${x}`).toBe(true); expect(clear(ORB.x, ORB.y, ORB.sun)).toBe(true); expect(clear(ORB.x, ORB.y, ORB.moon)).toBe(true) })
  it('밤은 낮보다 어둡고, 빛깔 섞기는 끝에서 정확하다', () => { const l = (c: number) => (c >> 16) + ((c >> 8) & 255) + (c & 255); expect(l(TONES.night[0])).toBeLessThan(l(TONES.grey[0])); expect(l(TONES.grey[0])).toBeLessThan(l(TONES.clear[0])); expect(mix(0x102030, 0xffeedd, 0)).toBe(0x102030); expect(mix(0x102030, 0xffeedd, 1.2)).toBe(0xffeedd) })
})
