// apps/web/src/components/kids/__tests__/stair-rise.test.ts
import { describe, expect, it } from 'vitest'
import { stairRises } from '../PlayGrowthTree'

const at = (stair: number, measured = true, ready = false) => ({ stair, measured, ready, independentCount: stair * 10, nextNeed: null })
const stairs = (listen: number, read = 1) => ({ listen: at(listen), speak: at(1, false), read: at(read), write: at(1, false, true) }) as never

describe('stairRises', () => {
  it('first record sets the floor without cheering', () => {
    const found = stairRises(null, stairs(2))
    expect(found.rises).toEqual([])
    expect(found.next).toEqual({ listen: 2, read: 1 })
  })
  it('cheers only measured skills that went up, with what was achieved', () => {
    const found = stairRises({ listen: 2, read: 1 }, stairs(3, 1))
    expect(found.rises).toEqual([{ skill: 'listen', stair: 3, independentCount: 30 }])
    expect(found.next.listen).toBe(3)
  })
  it('never cheers or lowers the floor when a stair falls back', () => {
    const found = stairRises({ listen: 4 }, stairs(3))
    expect(found.rises).toEqual([])
    expect(found.next.listen).toBe(4)
  })
})
