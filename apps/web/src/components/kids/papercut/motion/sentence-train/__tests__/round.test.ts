// apps/web/src/components/kids/papercut/motion/sentence-train/__tests__/round.test.ts
import { describe, expect, it } from 'vitest'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import { carriage, parcel } from '../motion'
import { shuffle, stationAsk, trainRound } from '../round'
import { seeded } from '../../core'

describe('station practice', () => {
  it('tracks the planned placement and earlier words without registering a lesson', () => {
    const i = CURRICULUM_UNITS.findIndex(u => u.id === 'i5-l22-u4')
    expect(CURRICULUM_UNITS[i].activities[1][2]).toBe('sentence-build')
    expect(CURRICULUM_UNITS[i].focus).toContain('Where is')
    const before = new Set(CURRICULUM_UNITS.slice(0, i).flatMap(u => u.newWords))
    for (const word of ['inside', 'at', 'top', 'below', 'in', 'on', 'under', 'box', 'ball']) expect(before.has(word), word).toBe(true)
  })
  it('accepts a single contrast and rejects ambiguous, unrelated and corrupt inputs', () => {
    const a = stationAsk('on')
    const b = stationAsk('in').goal
    expect(trainRound({ ...a, contrast: b }, 9).view().choices).toHaveLength(4)
    for (const patch of [{ contrast: [] }, { contrast: '' }, { contrast: a.goal }, { contrast: [b, b] },
      { contrast: 'the box|is on|the ball' }, { goal: b }, { tests: ['under'] }, { say: 'The ball is on the box.' }])
      expect(() => trainRound({ ...a, ...patch }, 9)).toThrow()
  })
  it('keeps the first result across retry and explicit help', () => {
    const a = stationAsk('on')
    const game = trainRound(a, 3)
    game.help()
    expect(game.view().hint).toBeUndefined()
    for (let i = 0; i < 2; i++) {
      expect(game.pick('the box')).toBe(true)
      expect(game.pick('the box')).toBe(false)
      game.pick('is in')
      game.pick('the ball')
      game.retry()
    }
    game.help()
    expect(game.pick('is in')).toBe(false)
    for (const word of a.goal.split('|')) {
      expect(game.view().hint).toBe(word)
      game.pick(word)
    }
    expect(game.answers.map(x => [x.firstTry, x.hinted, x.right, x.heardFull])).toEqual([
      [true,false,false,false], [false,false,false,false], [false,true,true,false],
    ])
    expect(game.pick('is under')).toBe(false)
  })
  it('never exposes a goal in the arrangement and has one winning path in 60', () => {
    const a = stationAsk('under')
    const view = trainRound(a, 42).view()
    expect(view.choices).toEqual(trainRound(stationAsk('in'), 42).view().choices)
    expect(view.choices.join(' ')).toMatch(/^[a-z ]+$/)
    let wins = 0
    for (const x of view.choices) for (const y of view.choices) for (const z of view.choices) {
      const game = trainRound(a, 42)
      for (const w of [x,y,z]) game.pick(w)
      if (game.view().result?.right) wins++
    }
    expect(wins).toBe(1)
  })
  it('compresses, locks and takes up slack before rolling, with still equivalents', () => {
    expect(carriage(1, 0.27, false, false).compression).toBeGreaterThan(0.9)
    expect(carriage(1, 0.42, true, false)).toEqual(carriage(1, 0, true, true))
    expect(carriage(3, 0.71, true, false).rotation).toBeGreaterThan(carriage(0, 0.71, true, false).rotation)
    for (const word of ['is in','is on','is under']) expect(parcel(word, 0, true)).toEqual(parcel(word, 2, false))
  })
  it('R16 blind first submissions', () => {
    const rng = seeded(7891)
    const n = 12000, wins = [0,0,0]
    for (let i = 1; i <= n; i++) {
      const ask = stationAsk((['on','in','under'] as const)[i % 3])
      const options = trainRound(ask, i).view().choices
      const paths = [options, [...options].reverse(), shuffle(options, rng)]
      paths.forEach((path, index) => {
        const round = trainRound(ask, i)
        for (const part of path.slice(0, 3)) { round.pick(part); round.pick(part) }
        if (round.answers[0].right) wins[index]++
      })
    }
    console.info('station R16', n, wins)
    for (const win of wins) expect(Math.abs(win / n - 1 / 60)).toBeLessThan(0.01)
  })
})
