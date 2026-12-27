import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { HAND, MARKET_SEQUENCES, needleAt, SCALE, slotX, slotY } from '../market-scene'
import { MARKET_CATALOG, MARKET_PARTS } from '../parts'

const Q = MARKET_SEQUENCES, counts = [1, 2, 3, 4, 5] as const
describe('가게와 부엌', () => {
  it('있는 부품·동작만 부르고, 부품마다 쓰는 자리가 셋 이상', () => {
    for (const s of Object.values(Q)) expect(validateSequence(s, MARKET_CATALOG)).toEqual([])
    for (const p of Object.values(MARKET_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) }
  })
  it('들은 수와 올라간 수가 같고, 다 올라간 뒤에 말한다', () => {
    for (const n of counts) { const s = Q[`count-${n}`], takes = s.steps.filter(x => x.move === 'take'), say = s.steps.find(x => x.part === 'line')!; expect(takes.map(x => x.n)).toEqual([...Array(n).keys()]); expect(say.at).toBeGreaterThanOrEqual(takes[n - 1].at + 500); expect(s.steps.filter(x => x.at > say.at)).toEqual([]); expect(s.ms).toBeLessThanOrEqual(3000) }
  })
  it('more 는 말이 먼저이고, 있던 둘은 건드리지 않으며, 셀 수 있는 다섯을 넘겨 쌓인다', () => { const t = Q.more.steps.filter(x => x.move === 'take'); expect(t.map(x => x.n)).toEqual([2, 3, 4, 5, 6, 7, 8]); expect(t[0].at).toBeGreaterThanOrEqual(680); expect(slotY(8)).toBeLessThan(slotY(4)) })
  it('give 와 in: 말 → 들고 감 → 건넴, 끝 모습만 다르다', () => { for (const [k, end] of [['give', 'guest'], ['in', 'basket']] as const) { const st = Q[k].steps; expect(st.map(x => x.part)).toEqual(['line', 'pip', 'pip', 'item', end]); expect(st[2].at).toBeGreaterThanOrEqual(680); expect(st[3].at).toBeGreaterThanOrEqual(st[2].at + 860) } expect(HAND.stop + 104).toBeLessThan(HAND.to) })
  it('굽기: 2.5초, 문이 닫힌 뒤 굽고 열린 뒤 나온다. 짧은 판 1초', () => { const o = Q.bake.steps.map(x => `${x.part}.${x.move}`).filter(x => /oven|item/.test(x)); expect(o).toEqual(['oven.tray.in', 'oven.door.close', 'oven.fire.bake', 'oven.door.open', 'item.show']); expect([Q.bake.ms, Q['bake-short'].ms]).toEqual([2500, 1000]) })
  it('물건은 접시 안에서 겹치지 않고, 바늘은 한 바퀴를 넘지 않는다', () => { for (const n of counts) { const xs = [...Array(n).keys()].map(i => slotX(i, n)); expect(Math.max(...xs.map(x => Math.abs(x - SCALE.x))) + SCALE.w / 2).toBeLessThan(280); expect((xs[0] + xs[n - 1]) / 2).toBeCloseTo(SCALE.x) } expect(SCALE.gap).toBeGreaterThan(SCALE.w); expect(needleAt(5) - needleAt(0)).toBeLessThan(2 * Math.PI) })
})
