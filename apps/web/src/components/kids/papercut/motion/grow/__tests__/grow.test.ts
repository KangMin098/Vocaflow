import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { motionsOf } from '../../registry'
import { SYMBOL_SEQUENCES } from '../../symbol/symbol-scene'
import { GEAR, GEAR_ATLAS } from '../gear'
import gear from '../gear-atlas.json'
import { MEET_MS, meetSpots } from '../../cast/meet-scene'
import { CAST, castOf, castSheet, FACES, faceFor, firstOf, groupOf, INTRO_NAME, TEMPER, WHOS, type CastName } from '../cast'
import { companions, groupAt, journey, KEEPSAKES, leadOf, ownedKeepsakes, restingKeepsakes, setGrowth, wornKeepsakes } from '../growth'
import { growthOf, placeItems, trickAtEnd } from '../progress'
import { BODY_RIG } from '../../body/parts'
import { PASSAGE_SEQUENCES } from '../../world/passage-scene'
import { boardTo, onPart, PARTS_DRAWN, STAGES } from '../stages'
import { TRICK_ATLAS } from '../trick-actor'
import { learnedTricks, LEVEL_TRICKS, TRICKS } from '../tricks'
import { paperOnly } from '../../rig/__tests__/paper'

paperOnly()

const T = CURRICULUM_UNITS, all = (f: (u: (typeof T)[number]) => boolean) => new Set(T.filter(f).map(u => u.id))
describe('지닌 것', () => {
  it('섬마다 하나씩 늘고, 몸에는 셋까지, 나머지는 걸이에 있다', () => {
    for (let n = 0; n <= 6; n++) { expect(ownedKeepsakes(n)).toHaveLength(n); expect(wornKeepsakes(n)).toHaveLength(Math.min(3, n)); expect([...restingKeepsakes(n), ...wornKeepsakes(n)].sort()).toEqual([...ownedKeepsakes(n)].sort()) }
    expect(wornKeepsakes(2, ['cape', 'conch'])).toEqual(['conch']) // 아직 없는 것은 걸 수 없다
  })
  it('조각과 그림이 있다', () => { for (const k of KEEPSAKES) for (const p of [...GEAR[k].pieces, ...(GEAR[k].keep ?? [])]) expect(gear.pieces[p], p).toBeTruthy(); for (const u of [GEAR_ATLAS, TRICK_ATLAS]) expect(existsSync(join(process.cwd(), 'public', u)), u).toBe(true) })
})
describe('재주', () => {
  it('레벨 서른의 재주는 그 레벨까지 정말 배운 동사다', () => {
    expect(LEVEL_TRICKS.map(t => t.level)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1))
    for (const t of LEVEL_TRICKS) if (t.word) { expect(TRICKS[t.word], t.word).toBeTruthy(); expect(T.some(u => u.levelOrder <= t.level && u.newWords.some(w => w.toLowerCase() === t.word)), `${t.level} ${t.word}`).toBe(true) }
  })
  it('쌓이기만 하고, 처음 생긴 레벨의 여섯째 유닛에서만 보여 준다', () => { for (let n = 1; n <= 30; n++) { const now = learnedTricks(n); expect(now.slice(0, learnedTricks(n - 1).length)).toEqual(learnedTricks(n - 1)); expect(trickAtEnd(n, 5)).toBeNull(); if (trickAtEnd(n, 6)) expect(learnedTricks(n - 1)).not.toContain(trickAtEnd(n, 6)) } expect(Object.keys(TRICKS).sort()).toEqual([...learnedTricks(30)].sort()) })
  it('보는 시간이 늘지 않는다', () => { expect(SYMBOL_SEQUENCES['symbol-trick'].ms).toBe(SYMBOL_SEQUENCES['symbol-level'].ms) })
  it('등록표와 같다', () => { expect(motionsOf('trick').map(t => [t.level, t.word, t.fresh, t.ms])).toEqual(LEVEL_TRICKS.flatMap(t => (t.word ? [[t.level, t.word, t.fresh, TRICKS[t.word].ms]] : []))); expect(motionsOf('gear').map(g => g.keepsake)).toEqual([...KEEPSAKES]) })
})
describe('마친 유닛에서 다시 셈하기', () => {
  it('빈틈없이 마친 데까지만 센다', () => { expect(growthOf(new Set(), T)).toEqual({ islandsDone: 0, levelsDone: 0 }); expect(growthOf(all(u => u.levelOrder <= 11), T)).toEqual({ islandsDone: 2, levelsDone: 11 }); expect(growthOf(all(u => u.levelOrder !== 3), T)).toEqual({ islandsDone: 0, levelsDone: 2 }); expect(growthOf(all(() => true), T)).toEqual({ islandsDone: 6, levelsDone: 30 }) })
  it('핍의 자리에는 마친 유닛만, 그 섬의 낱말만 놓인다', () => {
    const done = all(u => u.levelOrder <= 7), items = placeItems(2, done, T, w => `/x/${w}.webp`), words = new Set(T.filter(u => u.island === 2 && u.levelOrder <= 7).flatMap(u => u.newWords))
    expect(items).toHaveLength(12); expect(items.map(i => i.floor)).toEqual([...Array(6).fill(0), ...Array(6).fill(1)]); for (const i of items) { expect(i.words.length, i.unitId).toBeGreaterThan(0); for (const w of i.words) expect(words.has(w.word), w.word).toBe(true) }
  })
})
describe('세 무리', () => {
  it('마친 섬 수에서 셈한다: 0~2 → 1 · 3~4 → 2 · 5~ → 3', () => { expect([0, 1, 2, 3, 4, 5, 6].map(groupAt)).toEqual([1, 1, 1, 2, 2, 3, 3]) })
  it('고르지 않으면 첫째, 고르면 그 아이. 앞선 주인공은 떠나지 않는다', () => {
    const g = { islandsDone: 5, levelsDone: 25 }; expect(journey(g)).toEqual([firstOf(1), firstOf(2), firstOf(3)]); expect(leadOf(g)).toBe(firstOf(3))
    const h = { ...g, picks: { 1: 'zig' as const } }; expect(journey(h)[0]).toBe('zig'); expect(leadOf({ ...h, me: 'zig' })).toBe('zig')
    expect(leadOf({ islandsDone: 1, levelsDone: 5, picks: { 1: 'fen' }, me: 'ren' })).toBe('fen') // 아직 만나지 않은 아이는 될 수 없다
    expect(leadOf({ islandsDone: 0, levelsDone: 0, picks: { 1: 'bix' } })).toBe('pip') // 다른 무리의 이름은 쓰지 않는다
    setGrowth(h); expect(companions()).toEqual(['zig', firstOf(2)]); setGrowth({ islandsDone: 0, levelsDone: 0 }); expect(companions()).toEqual([])
  })
  it('조각 이름과 관절 이름이 모두 핍과 같고, 그림이 있다', () => {
    for (const w of WHOS) {
      expect(TEMPER[w]).toBeTruthy(); expect(INTRO_NAME[w]).toMatch(/^[A-Z][aeiou][bcdfgklmnprstvxz]+$/); if (w === 'pip') continue
      const C = CAST[w]
      // 핍만 따로 그린 손 관절(hand-l · hand-r · R24)을 가진다. 다른 주인공은 펼친 손 조각(palm)을 쓴다
      for (const n of [...Object.keys(BODY_RIG.parts).filter(n => !/^hand-/.test(n)), 'palm']) expect(C.frames[n], `${w} ${n}`).toBeTruthy()
      for (const [n, f] of Object.entries(C.frames)) if (f.extra) expect(BODY_RIG.parts[f.extra.parent] ?? C.frames[f.extra.parent]?.extra, `${w} ${n}`).toBeTruthy()
      expect(existsSync(join(process.cwd(), 'public', castSheet(w))), w).toBe(true)
    }
    for (const g of [2, 3] as const) { for (const n of [...PARTS_DRAWN, 'head', 'tail']) expect(STAGES[g].joint[n], n).toBeTruthy(); for (const n of Object.keys(STAGES[g].joint)) expect(BODY_RIG.parts[n], n).toBeTruthy() }
  })
  it('수준이 오른다: 조각과 표정이 무리마다 는다', () => {
    const count = (g: 1 | 2 | 3) => castOf(g).filter(w => w !== 'pip').map(w => Object.keys(CAST[w as CastName].frames).length); expect(Math.max(...count(1))).toBeLessThan(Math.min(...count(2))); expect(Math.max(...count(2))).toBeLessThan(Math.min(...count(3)))
    for (const w of WHOS) { const f = new Set(FACES.map(v => faceFor(w, v))); expect(f.size).toBe(groupOf(w) * 4); if (groupOf(w) > 1) for (const n of ['eyes-happy', 'eyes-half', 'brow-l', 'brow-r']) expect(CAST[w as CastName].frames[n], `${w} ${n}`).toBeTruthy() }
  })
  it('비례: 머리:몸이 1:1.52 와 1:2.4 이다', () => { for (const [s, r] of [[2, 1.52], [3, 2.4]] as const) expect((1800 - STAGES[s].chin) / (755 * STAGES[s].head)).toBeCloseTo(r, 2) })
  it('단계 1 의 좌표는 그대로이고, 자란 몸에서도 손 · 입 · 발이 제자리에 온다', () => {
    expect(boardTo(1, 700, 900)).toEqual([700, 900]); expect(onPart(1, 'arm-lower-l', 714, 1346)).toEqual([714 - 736, 1346 - 1208])
    for (const s of [2, 3] as const) { const S = STAGES[s], [x, y] = onPart(s, 'arm-lower-r', 1214, 1344), j = S.joint['arm-lower-r']; expect(x + j[0]).toBeCloseTo(S.hand.r[0], 0); expect(y + j[1]).toBeCloseTo(S.hand.r[1], 0); expect(boardTo(s, 963, 1800)[1]).toBeCloseTo(1800, 5); expect(boardTo(s, 963, 990)[1]).toBeLessThan(S.chin + 12) }
  })
  it('만나는 장면까지 더해도 섬을 떠나는 장면보다 길지 않다', () => { expect(PASSAGE_SEQUENCES['leave-meet'].ms + MEET_MS).toBeLessThanOrEqual(PASSAGE_SEQUENCES.leave.ms) })
  it('만나는 자리: 겹치지 않고 화면 안이다', () => { for (const b of [1, 2]) for (const n of [1, 2, 3, 4]) { const s = meetSpots(b, n), all = [...s.before, ...s.next]; expect(Math.min(...all)).toBeGreaterThan(60); expect(Math.max(...all)).toBeLessThan(1220); for (let i = 1; i < all.length; i++) expect(all[i] - all[i - 1]).toBeGreaterThan(150) } })
})
