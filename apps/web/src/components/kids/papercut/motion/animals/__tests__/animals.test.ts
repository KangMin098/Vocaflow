import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { ANIMALS, ANIMALS_SEQUENCES, BIRD_BODY, hops } from '../animals-scene'
import { ANIMALS_CATALOG, ANIMALS_PARTS } from '../parts'

describe('동물 만나기', () => {
  it('있는 부품·동작만 부르고, 부품마다 쓰는 자리가 셋 이상', () => { for (const s of Object.values(ANIMALS_SEQUENCES)) expect(validateSequence(s, ANIMALS_CATALOG)).toEqual([]); for (const p of Object.values(ANIMALS_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('이름을 다 들은 뒤(0.83초)에 나오고, 나온 뒤에 제 일을 한다', () => { const s = ANIMALS_SEQUENCES.meet, at = (m: string) => s.steps.find(x => x.move === m)!.at; expect(at('say')).toBe(0); expect(at('stir')).toBeGreaterThanOrEqual(830); expect(at('act')).toBeGreaterThanOrEqual(at('come') + 820); expect(s.ms).toBeGreaterThanOrEqual(at('act') + 1050) })
  it('여덟 동물, 겹치지 않는다', () => { expect(new Set(ANIMALS).size).toBe(8) })
  it('폴짝은 처음과 끝에 땅에 닿는다', () => { for (const n of [1, 2, 3, 6]) { expect(hops(0, n)).toBeCloseTo(0); expect(hops(1, n)).toBeCloseTo(0); expect(hops(0.5 / n, n)).toBeCloseTo(1) } })
  it('나는 새의 몸에는 가지가 들지 않는다(가지는 그림의 0.735 아래)', () => { expect(Math.max(...BIRD_BODY.map(p => p[1]))).toBeLessThanOrEqual(0.74) })
})
