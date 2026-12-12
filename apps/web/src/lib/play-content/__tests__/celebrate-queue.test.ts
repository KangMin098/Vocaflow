// apps/web/src/lib/play-content/__tests__/celebrate-queue.test.ts
import { beforeEach, describe, expect, it } from 'vitest'
import { current, enqueue, finish, resetQueue } from '../celebrate-queue'

describe('축하 연출 차례표', () => {
  beforeEach(() => resetQueue())
  it('겹치면 우선순위(진화 → 도장 → 상자) 순서로 하나씩', () => {
    enqueue('box', 3); enqueue('stamps', 2); enqueue('evolve-lumi', 1)
    expect(current()).toBe('evolve-lumi')
    finish('evolve-lumi'); expect(current()).toBe('stamps')
    finish('stamps'); expect(current()).toBe('box')
    finish('box'); expect(current()).toBeNull()
  })
  it('같은 키는 한 번만 줄 선다, 같은 우선순위는 먼저 온 순서', () => {
    enqueue('a', 2); enqueue('b', 2); enqueue('a', 2)
    expect(current()).toBe('a'); finish('a'); expect(current()).toBe('b')
  })
})
