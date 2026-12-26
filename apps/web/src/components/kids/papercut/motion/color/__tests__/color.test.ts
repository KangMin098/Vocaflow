import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { COLOR_SEQUENCES } from '../color-scene'
import { COLOR_CATALOG, COLOR_PARTS, COLOR_WORDS, THINGS } from '../parts'

describe('색 낱말', () => {
  it('있는 부품·동작만 부르고, 부품마다 쓰는 자리가 셋 이상', () => { expect(validateSequence(COLOR_SEQUENCES.paint, COLOR_CATALOG)).toEqual([]); for (const p of Object.values(COLOR_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('이름을 다 들은 뒤(0.83초)에 붓을 들고, 다 칠한 뒤에 물건이 뛴다', () => { const s = COLOR_SEQUENCES.paint, at = (m: string) => s.steps.find(x => x.move === m)!.at; expect(at('raise')).toBeGreaterThanOrEqual(830); expect(at('hop')).toBeGreaterThanOrEqual(at('sweep') + 1150); expect(s.ms).toBeLessThanOrEqual(6000) })
  it('같은 것은 색뿐이게 물건 셋이 다 다르다. 칠해도 달라지지 않는 white 는 없다', () => { expect(new Set(THINGS.map(t => t.art)).size).toBe(3); expect(COLOR_WORDS).toHaveLength(8); expect(COLOR_WORDS).not.toContain('white') })
})
