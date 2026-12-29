import { describe, expect, it } from 'vitest'
import { validateSequence } from '../../castle/sequence'
import { PIECES, SYMBOLS, builtBox, hasSymbol, pieceNumber, viewOf, type SymbolIsland } from '../plan'
import { SITE, SYMBOL_CATALOG, SYMBOL_SEQUENCES, ripple } from '../symbol-scene'

const ALL = [1, 2, 3, 4, 5, 6] as SymbolIsland[]
describe('섬 상징물', () => {
  it('섬 여섯에 조각이 서른씩', () => { for (const i of ALL) { expect(SYMBOLS[i].pieces).toHaveLength(PIECES); for (const p of SYMBOLS[i].pieces) expect(p.w > 2 && p.h > 2).toBe(true) } expect([1, 5, 6, 7, 0].map(hasSymbol)).toEqual([true, true, true, false, false]) })
  it('몇째 조각인가: 섬마다 1에서 30까지', () => { expect([[1, 1], [1, 6], [5, 6], [6, 1], [12, 3], [25, 6]].map(([l, u]) => pieceNumber(l, u))).toEqual([1, 6, 30, 1, 9, 30]) })
  it('몇 조각이든 자리 안에 든다. 처음에는 가까이 본다', () => { for (const i of ALL) for (let n = 1; n <= PIECES; n++) { const v = viewOf(SYMBOLS[i], n, SITE), b = builtBox(SYMBOLS[i], n); expect((b.x1 - b.x0) * v.zoom).toBeLessThanOrEqual(SITE.w * 1.03); expect((b.y1 - b.y0) * v.zoom).toBeLessThanOrEqual(SITE.h * 1.03) } expect(viewOf(SYMBOLS[1], 1, SITE).zoom).toBeGreaterThan(viewOf(SYMBOLS[1], 30, SITE).zoom) })
  it('시간표: 있는 동작만 · 유닛 2.5초 · 레벨 4초 · 짧은 판 1초 · 말 뒤에 새 움직임 없음', () => { for (const [k, s] of Object.entries(SYMBOL_SEQUENCES)) { expect(validateSequence(s, SYMBOL_CATALOG)).toEqual([]); expect(s.ms).toBe(k.endsWith('short') ? 1000 : k === 'symbol-unit' ? 2500 : 4000); const say = s.steps.find(x => x.part === 'line'); if (say) expect(s.steps.filter(x => x.at > say.at)).toEqual([]) } })
  it('물결은 처음과 끝에 가라앉아 있다', () => { for (const i of [0, 14, 29]) { expect(ripple(0, i, 30)).toBeCloseTo(0); expect(ripple(1, i, 30)).toBeCloseTo(0) } })
})
