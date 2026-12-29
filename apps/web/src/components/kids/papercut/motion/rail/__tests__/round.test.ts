// apps/web/src/components/kids/papercut/motion/rail/__tests__/round.test.ts
import { expect, it } from 'vitest'
import { phonicsIslandUnits } from '@/lib/play-content/phonics-island'
import { RailRound, limit, travel, verbs } from '../round'

it('섬 3의 세 말이 모두 나온 뒤에만 쓰는 견본이다', () => {
  const units = phonicsIslandUnits()
  expect(verbs.map(v => units.findIndex(u => u.newWords.includes(v)) + 1)).toEqual([1, 10, 27])
})

it('녹음 없이 듣기 성공을 기록하지 않으며 오답 뒤에는 같은 지시를 다시 준다', () => {
  const r = new RailRound(() => .2)
  for (let i = 0; i < limit; i++) {
    expect(r.target).toBe('push')
    const n = i % 4
    if (n === 3) expect(r.choose('turn')).toBeNull()
    const a = r.choose(n === 3 ? 'push' : 'stop')!
    expect(a.heardFull).toBe(false)
    expect(a.firstTry).toBe(n === 0)
    expect(a.hinted).toBe(n >= 2)
    expect(a.ask.tests).toEqual(['push'])
    expect(a.ask.contrast).toEqual(['stop', 'turn'])
    expect(r.choose('push')).toBeNull()
    r.advance()
  }
  expect(r.done).toBe(true)
  expect(r.choose('push')).toBeNull()
})

it('버튼 하나 또는 위치 하나만 고르는 첫 시도는 각 1/3 수준이다', () => {
  let seed = 1503
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const counts = [0, 0, 0, 0, 0, 0]
  const seen = new Set<string>()
  for (let i = 0; i < 30000; i++) {
    const r = new RailRound(random)
    counts[r.choices.indexOf(r.target)]++
    counts[3 + verbs.indexOf(r.target)]++
    seen.add(r.choices.join())
  }
  console.info('위치 세 곳, 동작 세 가지', counts)
  expect(seen.size).toBe(6)
  for (const count of counts) expect(Math.abs(count / 30000 - 1 / 3)).toBeLessThan(.01)
})

it('밀기는 오른쪽, 제동은 아래쪽, 회전은 손잡이가 돌아간 각도만큼 움직인다', () => {
  const start = { x: 90, y: 0 }
  expect(travel('push', start, { x: 240, y: 0 })).toBe(1)
  expect(travel('push', start, { x: 0, y: 80 })).toBe(0)
  expect(travel('stop', start, { x: 90, y: 55 })).toBe(1)
  expect(travel('stop', start, { x: 90, y: -55 })).toBe(0)
  expect(travel('turn', start, { x: 0, y: 90 })).toBe(1)
  expect(travel('turn', start, { x: 0, y: -90 })).toBe(-1)
})
