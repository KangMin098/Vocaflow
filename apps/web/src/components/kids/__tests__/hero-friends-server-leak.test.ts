// apps/web/src/components/kids/__tests__/hero-friends-server-leak.test.ts
// @vitest-environment node
// 64차 걷기: 서버에서 한 요청이 setHeroFriends(true) 를 불러도 모듈 전역이 다음 요청으로 새지 않는다(프로세스 스위치 값만 쓴다)
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

describe('setHeroFriends on the server', () => {
  it('ignores the per-request value and follows PLAY_FRIENDS', async () => {
    vi.stubEnv('PLAY_FRIENDS', '0')
    const { setHeroFriends } = await import('../PlayHeroes')
    const { newHeroesOn } = await import('../papercut/motion/rig/layered-art')
    setHeroFriends(true)
    expect(newHeroesOn()).toBe(false)
  })
  it('stays on for every request when the switch is on', async () => {
    vi.stubEnv('PLAY_FRIENDS', '1')
    const { setHeroFriends } = await import('../PlayHeroes')
    const { newHeroesOn } = await import('../papercut/motion/rig/layered-art')
    setHeroFriends(false)
    expect(newHeroesOn()).toBe(true)
  })
})
