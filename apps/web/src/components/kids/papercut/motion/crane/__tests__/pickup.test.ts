// apps/web/src/components/kids/papercut/motion/crane/__tests__/pickup.test.ts
import { describe, expect, it } from 'vitest'
import { Tweens } from '../../castle/tweens'
import { orderStep, Pickup } from '../pickup'

function example(reduced = false, story = false) {
  const time = new Tweens(reduced)
  const track = new Pickup()
  const events: (number | string)[] = []
  track.move(.5, k => events.push(-k))
  track.cue(() => events.push('hold'))
  track.move(.5, k => events.push(k))
  track.cue(() => events.push('clear'))
  return { time, events, done: track.play(time, story) }
}

describe('한 번 눌러 짐 싣기', () => {
  it('보통 속도와 정지 복귀에서 시각을 앞당기지 않고 짧은 지연만 보완한다', () => {
    expect(orderStep(.016, 16)).toBe(.016)
    expect(orderStep(0, 410)).toBe(0)
    expect(orderStep(.1, 100)).toBe(.1)
    expect(orderStep(.1, 125)).toBe(.125)
    expect(orderStep(.1, 260)).toBeLessThan(.23 * .64)
    expect(orderStep(.1, 1300)).toBe(.1)
    expect(orderStep(.1, Number.NaN)).toBe(.1)
  })

  it('천천히 진행해도 집기·들기·내려놓기를 모두 거치고 짐은 한 번만 옮긴다', async () => {
    const time = new Tweens()
    const track = new Pickup()
    const seen = new Set<string>()
    let moved = 0
    track.move(.29, () => seen.add('grip'))
    track.move(.6, () => seen.add('lift'))
    track.cue(() => { moved++ })
    track.move(.23, () => seen.add('land'))
    const done = track.play(time, false)
    for (let i = 0; i < 6; i++) time.advance(orderStep(.1, 180))
    expect(time.size).toBe(0)
    await done
    expect([...seen]).toEqual(['grip', 'lift', 'land'])
    expect(moved).toBe(1)
  })

  it('경계를 넘은 시간은 다음 동작에 쓰고 짐을 한 번만 옮긴다', async () => {
    const { time, events, done } = example()
    time.advance(.48)
    expect(events).toEqual([-1, 'hold', .5])
    time.advance(.16)
    await done
    time.advance(1)
    expect(events).toEqual([-1, 'hold', .5, 1, 'clear'])
  })

  it('움직임 줄이기와 큰 시간 간격 모두 마지막 상태를 순서대로 만든다', async () => {
    for (const reduced of [true, false]) {
      const { time, events, done } = example(reduced)
      if (!reduced) time.advance(2)
      await done
      expect(events).toEqual([-1, 'hold', 1, 'clear'])
      expect(time.size).toBe(0)
    }
  })

  it('이야기는 이전 시간표를 유지한다', async () => {
    const { time, events, done } = example(false, true)
    time.advance(.5)
    await Promise.resolve()
    expect(events).toEqual([-1, 'hold'])
    time.advance(.5)
    await done
    expect(events).toEqual([-1, 'hold', 1, 'clear'])
  })

  it('중도 종료 후 옛 짐을 다시 배에 올리지 않는다', () => {
    const { time, events } = example()
    time.advance(.16)
    time.clear()
    time.advance(1)
    expect(events).toEqual([-.5])
  })
})

