// apps/web/src/components/kids/papercut/motion/room/__tests__/room-round.test.ts
import { describe, expect, it } from 'vitest'
import { PLACES, ROOM_ASKS, RoomRound, roomChoices, type Place } from '../room-round'

describe('방 꾸미기', () => {
  it('대조 한 개와 여러 개를 받고, 빈 대조·중복·다른 목표를 거른다', () => {
    const ask = ROOM_ASKS[0]
    expect(roomChoices({ ...ask, contrast: 'box.on' })).toEqual(['in', 'on'])
    expect(roomChoices(ask)).toEqual(PLACES)
    for (const contrast of [[], ['box.in'], ['box.on', 'box.on']] as const)
      expect(() => roomChoices({ ...ask, contrast })).toThrow()
    expect(() => roomChoices({ ...ask, tests: ['behind'] })).toThrow()
  })
  it('네 물음을 모두 알아들으면 첫 시도에 끝난다. 무음은 들은 근거가 없다', () => {
    const round = new RoomRound(11)
    while (!round.done) {
      const { options, hint } = round.view()!
      expect(hint).toBeNull()
      expect(new Set(options)).toEqual(new Set(PLACES))
      const slot = options.findIndex(x => round.prompt() === `Put the ball ${x} the box.`)
      expect(round.pick(slot, false)).toMatchObject({ right: true, firstTry: true, heardFull: false, hinted: false })
    }
    expect(round.answers).toHaveLength(4)
    expect(() => round.pick(0, true)).toThrow()
  })
  it('두 번 틀린 뒤에만 도움, 세 번 뒤에는 한 곳만 남긴다', () => {
    const r = new RoomRound(7)
    for (let i = 0; i < 3; i++) {
      const v = r.view()!
      expect(v.hint === null).toBe(i < 2)
      const wrong = v.options.findIndex(x => !r.prompt()!.includes(' ' + x + ' '))
      expect(r.pick(wrong, true)).toMatchObject({ right: false, firstTry: i === 0, hinted: i >= 2 })
    }
    expect(r.view()!.options).toHaveLength(1)
    expect(r.pick(0, true)).toMatchObject({ right: true, firstTry: false, hinted: true })
    expect(r.view()).toMatchObject({ index: 1, hint: null })
  })
  it('말을 모르면 자리 고정과 소거 전략 모두 1/256 수준이다', () => {
    const strategies: Record<string, (options: Place[], i: number) => number> = {
      left: () => 0, right: () => 3, cycle: (_, i) => i,
      order: (options, i) => options.indexOf(PLACES[i]),
    }
    for (const [name, choose] of Object.entries(strategies)) {
      const n = 20000
      let passed = 0
      for (let seed = 1; seed <= n; seed++) {
        const round = new RoomRound(seed)
        while (!round.done) {
          const { options, index } = round.view()!
          if (!round.pick(choose(options, index), false).right) break
        }
        if (round.done) passed++
      }
      const chance = 1 / 256
      expect(Math.abs(passed / n - chance), name).toBeLessThan(5 * Math.sqrt(chance * (1 - chance) / n))
    }
  })
})
