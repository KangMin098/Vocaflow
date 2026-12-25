import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { STATE_SEQUENCES } from '../feel-scene'
import { PAIRS, SMALL, STATE_CATALOG, STATE_PARTS } from '../parts'
import { PIP_SIZE } from '../size-scene'

const at = (q: keyof typeof STATE_SEQUENCES, move: string) => STATE_SEQUENCES[q].steps.find(s => s.move === move)!.at
describe('기분 · 크기 낱말', () => {
  it('있는 부품·동작만 부르고 6초 안이며, 부품마다 쓰는 자리가 셋 이상', () => { for (const s of Object.values(STATE_SEQUENCES)) { expect(validateSequence(s, STATE_CATALOG)).toEqual([]); expect(s.ms).toBeLessThanOrEqual(6000) } for (const p of Object.values(STATE_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('이름을 다 들은 뒤(0.83초)에 움직인다', () => { for (const s of Object.values(STATE_SEQUENCES)) for (const x of s.steps) if (x.move !== 'say') expect(x.at).toBeGreaterThanOrEqual(830) })
  it('까닭이 끝난 뒤에 얼굴이 바뀐다', () => { expect(at('happy', 'feel')).toBeGreaterThanOrEqual(at('happy', 'come') + 950); expect(at('sad', 'feel')).toBeGreaterThanOrEqual(at('sad', 'leave') + 1100) })
  it('세 쌍은 물건도 색도 서로 다르고, 한 쌍 안에서는 크기만 뚜렷이 다르다', () => { expect(new Set(PAIRS.map(p => p.art)).size).toBe(3); expect(new Set(PAIRS.map(p => p.color)).size).toBe(3); expect(SMALL).toBeLessThan(0.4); expect(PIP_SIZE.big / PIP_SIZE.small).toBeGreaterThan(2) })
})
