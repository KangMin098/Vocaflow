import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { FAMILY, LIFE_CATALOG, LIFE_PARTS, LIFE_SEQUENCES, TALL, kinFor } from '../parts'

describe('동작 · 가족', () => {
  it('있는 부품·동작만 부르고 6초 안이며, 부품마다 쓰는 자리가 셋 이상', () => { for (const s of Object.values(LIFE_SEQUENCES)) { expect(validateSequence(s, LIFE_CATALOG)).toEqual([]); expect(s.ms).toBeLessThanOrEqual(6000) } for (const p of Object.values(LIFE_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('이름을 다 들은 뒤(0.83초)에 움직인다', () => { for (const s of Object.values(LIFE_SEQUENCES)) for (const x of s.steps) if (x.part !== 'line') expect(x.at).toBeGreaterThanOrEqual(830) })
  it('family 는 앱의 그림처럼 넷이고, 부르는 이는 늘 그 가운데 있다', () => { expect([...FAMILY].sort()).toEqual(['baby', 'brother', 'dad', 'mom']); for (const w of ['mom', 'dad', 'baby', 'brother', 'sister'] as const) expect(kinFor(w)).toContain(w); expect(LIFE_SEQUENCES.family.steps.filter(s => s.move === 'gather').map(s => s.n)).toEqual([1, 2, 3, 4]) })
  it('어른 · 아이 · 아기의 키가 뚜렷이 다르다', () => { expect(Math.min(TALL.dad, TALL.mom) / Math.max(TALL.brother, TALL.sister)).toBeGreaterThan(1.3); expect(TALL.sister / TALL.baby).toBeGreaterThan(1.3) })
})
