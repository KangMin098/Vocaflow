import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { BODY_SEQUENCES, BODY_WORDS, hill } from '../body-scene'
import { BODY_CATALOG, BODY_PARTS, BODY_RIG } from '../parts'

describe('몸 낱말', () => {
  it('있는 부품·동작만 부르고, 부품마다 쓰는 자리가 셋 이상', () => { for (const s of Object.values(BODY_SEQUENCES)) expect(validateSequence(s, BODY_CATALOG)).toEqual([]); for (const p of Object.values(BODY_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('이름을 다 들은 뒤(0.83초)에 돋보기가 오고, 비켜선 뒤에 움직인다', () => { const s = BODY_SEQUENCES.show, at = (m: string) => s.steps.find(x => x.move === m)!.at; expect(at('come')).toBeGreaterThanOrEqual(830); expect(at('dock')).toBeGreaterThanOrEqual(at('come') + 550); expect(at('act')).toBeGreaterThanOrEqual(at('dock') + 500); expect(s.ms).toBeGreaterThanOrEqual(at('act') + 1900) })
  it('여덟 낱말. 핍에게 없는 머리카락은 넣지 않는다', () => { expect(new Set(BODY_WORDS).size).toBe(8); expect(BODY_WORDS).not.toContain('hair') })
  it('언덕은 0 에서 시작해 1 에 올랐다 0 으로 돌아온다', () => { expect(hill(0, 0, 0.2, 0.7, 0.9)).toBe(0); expect(hill(0.4, 0, 0.2, 0.7, 0.9)).toBe(1); expect(hill(1, 0, 0.2, 0.7, 0.9)).toBe(0) })
  it('조각의 부모가 모두 있다', () => { for (const p of Object.values(BODY_RIG.parts)) if (p.parent) expect(BODY_RIG.parts[p.parent]).toBeTruthy() })
})
