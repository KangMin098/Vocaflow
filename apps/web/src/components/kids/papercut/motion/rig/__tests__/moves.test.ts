// apps/web/src/components/kids/papercut/motion/rig/__tests__/moves.test.ts
import { describe, expect, it } from 'vitest'
import { BUDDY_ORDER, gait, moveArt } from '../sheet-buddy'
import { deckAct, habits, habitBeat } from '../../world/habits'
import { gatherAt } from '../../goods/goods-motion'
import moves from '../sheet-moves.json'
import { atlas } from '../moves/keepers'
import board from '../../story/board.json'

describe('친구와 섬의 움직임', () => {
  it('발은 590에 맞추고 그림은 판 안에 둔다', () => {
    expect(Object.keys(moves).sort()).toEqual([...BUDDY_ORDER].sort())
    for (const name of BUDDY_ORDER) {
      expect(moveArt(name)?.sheet).toBeTruthy()
      for (const form of ['a','b'] as const) {
        const art = moveArt(name, form)
        if (!art) { expect(form).toBe('b'); continue }
        expect(art.frames).toHaveLength(9)
        for (const [x,y,w,h,,top] of art.frames) {
          expect(x+w).toBeLessThanOrEqual(art.size[0])
          expect(y+h).toBeLessThanOrEqual(art.size[1])
          expect(top+h).toBe(590)
        }
      }
    }
  })
  it('친구마다 버릇과 말이 있고 동작이 제자리에서 끝난다', () => {
    expect(Object.keys(habits)).toHaveLength(30)
    for (const name of BUDDY_ORDER) {
      expect(habits[name].word).toMatch(/^[a-z]+$/)
      expect(habitBeat(name, 2.45).lift).toBeCloseTo(0)
      expect(habitBeat(name, 2.45).pose).toBeNull()
      expect(gait(name).pace).toBeGreaterThan(.7)
    }
    const loop = Array.from({length: 48}, (_,i) => deckAct(27*Math.floor(i/8) + (i%8 >= 4 ? 14.2 : 0) + 2.6*(i%4)+1).name)
    expect(new Set(loop.slice(0,8)).size).toBe(8)
    expect(loop.every((a,i) => i===0 || a!==loop[i-1])).toBe(true)
  })
  it('빛은 0.8초에 사라진다', () => {
    expect(gatherAt(.79).visible).toBe(true)
    expect(gatherAt(.8).visible).toBe(false)
    expect(gatherAt(-1).visible).toBe(false)
  })
  it('42장면과 173컷, 여섯 등대지기와 Hum의 새 자세', () => {
    expect(board).toHaveLength(42)
    expect(board.reduce((sum, scene) => sum + scene.cuts.length, 0)).toBe(173)
    for (const name of ['tam','lok','pem','gus','wen','zin']) {
      expect(Object.keys(atlas[name])).toEqual(expect.arrayContaining(['point','think','surprise','walk-a','walk-b']))
    }
    expect(Object.keys(atlas.hum)).toEqual(expect.arrayContaining(['sleep','stir','open','rise']))
  })
})
