import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { eggCell } from '../count-scene'
import { EGG_COUNTS, HOME_CATALOG, HOME_PARTS, HOME_PLAY, HOME_SEQUENCES } from '../parts'

describe('먹을 것 · 침대 · 나무', () => {
  it('있는 부품·동작만 부르고 6초 안이며, 부품마다 쓰는 자리가 셋 이상', () => { for (const s of Object.values(HOME_SEQUENCES)) { expect(validateSequence(s, HOME_CATALOG)).toEqual([]); expect(s.ms).toBeLessThanOrEqual(6000) } for (const p of Object.values(HOME_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('이름을 다 들은 뒤(0.83초)에 움직인다', () => { for (const s of Object.values(HOME_SEQUENCES)) for (const x of s.steps) if (x.part !== 'line') expect(x.at).toBeGreaterThanOrEqual(830) })
  it('우유와 물은 같은 시간표다 — 다른 것은 담긴 것뿐', () => { expect(HOME_PLAY.milk).toBe(HOME_PLAY.water); expect(new Set(Object.values(HOME_PLAY)).size).toBe(6) })
  it('큰 수는 그 수만큼만 담고, 다섯은 윗줄 · 나머지는 아랫줄이며 줄 사이에 쉰다', () => { for (const n of Object.values(EGG_COUNTS)) { const at = HOME_SEQUENCES[`eggs-${n}`].steps.filter(s => s.move === 'take'); expect(at.map(s => s.n)).toEqual(Array.from({ length: n }, (_, i) => i + 1)); expect(at[5].at - at[4].at).toBeGreaterThan(at[1].at - at[0].at) } expect([4, 5].map(i => eggCell(i).row)).toEqual([0, 1]) })
  it('다 따른 뒤에 마시고, 침대가 다 된 뒤에 눕는다', () => { const at = (q: keyof typeof HOME_SEQUENCES, m: string) => HOME_SEQUENCES[q].steps.filter(s => s.move === m).at(-1)!.at; expect(at('drink', 'sip')).toBeGreaterThanOrEqual(at('drink', 'pour') + 1050); expect(at('rice', 'bite')).toBeGreaterThanOrEqual(at('rice', 'pour') + 1150); expect(at('bed', 'lie')).toBeGreaterThanOrEqual(at('bed', 'build') + 400) })
})
