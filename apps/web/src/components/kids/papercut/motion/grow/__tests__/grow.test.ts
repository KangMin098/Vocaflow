import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { motionsOf } from '../../registry'
import { SYMBOL_SEQUENCES } from '../../symbol/symbol-scene'
import { GEAR, GEAR_ATLAS } from '../gear'
import gear from '../gear-atlas.json'
import { KEEPSAKES, ownedKeepsakes, restingKeepsakes, wornKeepsakes } from '../growth'
import { growthOf, placeItems, trickAtEnd } from '../progress'
import { TRICK_ATLAS } from '../trick-actor'
import { learnedTricks, LEVEL_TRICKS, TRICKS } from '../tricks'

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
