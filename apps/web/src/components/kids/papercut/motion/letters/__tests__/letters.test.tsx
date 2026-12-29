import { describe, expect, it } from 'vitest'
import { PART_USES, validateSequence } from '../../castle/sequence'
import { LETTERS_SEQUENCES, SWEEP_S, sweepAt } from '../letters-scene'
import { seedOf } from '../../../cut-shapes'
import { CUT_LETTER_PAPERS } from '../../../PaperCutWord'
import { layoutX, LETTERS_CATALOG, LETTERS_PARTS, moveOf, swapAt, swapTiles, tileHeight, tileWidth, wordTiles } from '../parts'

const Q = LETTERS_SEQUENCES
describe('글자 친구', () => {
  it('있는 부품·동작만 부르고, 부품마다 쓰는 자리가 셋 이상', () => { for (const s of Object.values(Q)) expect(validateSequence(s, LETTERS_CATALOG)).toEqual([]); for (const p of Object.values(LETTERS_PARTS)) { expect(new Set(p.uses).size).toBeGreaterThanOrEqual(3); for (const u of p.uses) expect(PART_USES).toContain(u) } })
  it('조각을 왼쪽부터 하나씩 깨운 뒤 붙이고, 붙은 다음에 낱말을 들려준다', () => { for (const n of [2, 3, 4, 5] as const) { const s = Q[`build-${n}`].steps, wake = s.filter(x => x.move === 'wake'), join = s.find(x => x.move === 'join')!, say = s.find(x => x.part === 'line')!; expect(wake.map(x => x.n)).toEqual([...Array(n).keys()]); expect(join.at).toBeGreaterThan(wake[n - 1].at + 300); expect(say.at).toBeGreaterThanOrEqual(join.at + 260); expect(s.filter(x => x.at > say.at)).toEqual([]) } })
  it('바꾸기: 나가고 들어온 뒤에 들려준다', () => { expect(Q.swap.steps.map(x => x.move)).toEqual(['look', 'leave', 'hide', 'arrive', 'join', 'say']) })
  it('소리의 성격대로: 터지는 소리 · 길게 나는 소리 · 모음, 스물여섯 자와 두 글자 소리', () => { expect('bcdgkpqtxj'.split('').map(moveOf)).toEqual(Array(10).fill('pop')); expect([...'fhlmnrsvwyz', 'sh', 'th', 'ng'].map(moveOf)).toEqual(Array(14).fill('long')); expect([...'aeiou', 'ee', 'oa'].map(moveOf)).toEqual(Array(7).fill('round')); expect(['ch', 'ck'].map(moveOf)).toEqual(['pop', 'pop']) })
  it('조각 하나만 다를 때만 바꾸기로 본다', () => { expect(swapAt(['c', 'a', 't'], ['h', 'a', 't'])).toBe(0); expect(swapAt(['m', 'a', 'p'], ['m', 'a', 'n'])).toBe(2); expect(swapAt(['m', 'a', 'p'], ['c', 'a', 't'])).toBeNull(); expect(swapAt(['c', 'a', 't'], ['c', 'a', 't'])).toBeNull(); expect(swapAt(['s', 'i', 'p'], ['sh', 'i', 'p'])).toBe(0); expect(swapAt(['a', 't'], ['c', 'a', 't'])).toBeNull() })
  it('글자 색은 앱의 오린 글자와 같은 셈이다', () => { for (const w of ['cat', 'ship', 'stop']) expect(wordTiles(w).map(t => t.fill)).toEqual([...w].map((_, i) => CUT_LETTER_PAPERS[(seedOf(w) + i) % CUT_LETTER_PAPERS.length])) })
  it('바꾸기: 남는 글자는 색을 지키고, 새 글자는 떠난 글자와도 옆 글자와도 다른 색', () => { for (const [a, b] of [['c a t', 'h a t'], ['m a p', 'm a n'], ['s i p', 'sh i p'], ['c a t', 'c u t']]) { const f = a.split(' '), t = b.split(' '), at = swapAt(f, t)!, old = wordTiles(f.join('')), tiles = swapTiles(f, t, at), start = t.slice(0, at).join('').length; expect(tiles).toHaveLength(t.join('').length + f[at].length); expect(tiles.slice(0, start)).toEqual(old.slice(0, start)); expect(tiles.slice(start + t[at].length, t.join('').length)).toEqual(old.slice(start + f[at].length)); const fresh = tiles.slice(start, start + t[at].length).map(x => x.fill); for (const near of [old[start].fill, old[start - 1]?.fill, old[start + f[at].length]?.fill]) expect(fresh).not.toContain(near) } })
  it('다섯 글자까지 핍과 책상을 넘지 않는다', () => { for (const w of [['c', 'a', 't'], ['s', 't', 'o', 'p'], ['c', 'r', 'i', 's', 'p']]) { const h = tileHeight(w), x = layoutX(w.map(u => tileWidth(u, h)), 74, 660); expect(x[0] - tileWidth(w[0], h) / 2).toBeGreaterThan(178); expect(x[x.length - 1] + tileWidth(w[w.length - 1], h) / 2).toBeLessThan(1150) } })
  it('너비가 달라도 가운데가 맞고 겹치지 않는다', () => { const w = [60, 180, 90], x = layoutX(w, 10, 640); expect(x[0] - w[0] / 2 + (x[2] + w[2] / 2)).toBeCloseTo(1280); expect(x[1] - w[1] / 2 - (x[0] + w[0] / 2)).toBeCloseTo(10) })
  it('구슬은 낱말이 들리는 동안에만 줄을 훑는다. 앞의 빈 소리에서는 기다리고, 소리가 없으면 짧게 지나간다', () => {
    const v = { start: 0.3, end: 0.9 }; expect(sweepAt(0.2, v)).toBe(0); expect(sweepAt(0.6, v)).toBeCloseTo(0.5); expect(sweepAt(1, v)).toBe(1)
    expect(sweepAt(SWEEP_S, null)).toBe(1); expect(sweepAt(SWEEP_S, { start: 0, end: 0, missing: true })).toBe(1); expect(sweepAt(0.1, { start: 0, end: 0.01 })).toBeCloseTo(0.5)
  })
})
