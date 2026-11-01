// apps/web/src/app/dev/r0-single-mc/__tests__/page.test.tsx
// T-0376 — 개발 페이지 관문: 프로덕션 · R0_SINGLE_MC_DEV 꺼짐은 runtime load · deps 생성보다 먼저 404.
// 대역: runtime(loadR0SingleMc · realR0McDeps 호출 기록) · actions · next/navigation notFound(던짐). 실제 Auth · DB 0.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ load: vi.fn(), deps: vi.fn(() => ({})) }))

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  useRouter: () => ({}),
}))
vi.mock('@/lib/learner/r0-single-mc-actions', () => ({ readR0McStatus: vi.fn(), submitR0Mc: vi.fn() }))
vi.mock('@/lib/learner/r0-single-mc-runtime', async (orig) => {
  const real = await orig<typeof import('@/lib/learner/r0-single-mc-runtime')>()
  return { isR0McRuntimeEnabled: real.isR0McRuntimeEnabled, loadR0SingleMc: h.load, realR0McDeps: h.deps }
})

import Page from '../page'

const env = process.env as Record<string, string | undefined>
const saved = { NODE_ENV: env.NODE_ENV, R0_SINGLE_MC_DEV: env.R0_SINGLE_MC_DEV }

beforeEach(() => {
  h.load.mockReset()
  h.deps.mockClear()
})
afterEach(() => {
  env.NODE_ENV = saved.NODE_ENV
  if (saved.R0_SINGLE_MC_DEV === undefined) delete env.R0_SINGLE_MC_DEV
  else env.R0_SINGLE_MC_DEV = saved.R0_SINGLE_MC_DEV
})

describe('/dev/r0-single-mc 관문', () => {
  it('프로덕션이면 켜져 있어도 404, load · deps 0', async () => {
    env.NODE_ENV = 'production'
    env.R0_SINGLE_MC_DEV = '1'
    await expect(Page({ searchParams: { material: 'm', attempt: 'a' } })).rejects.toThrow('NEXT_NOT_FOUND')
    expect(h.load).not.toHaveBeenCalled()
    expect(h.deps).not.toHaveBeenCalled()
  })

  for (const v of [undefined, '', '0', 'true', ' 1']) {
    it(`R0_SINGLE_MC_DEV=${JSON.stringify(v)} → 404, load · deps 0`, async () => {
      env.NODE_ENV = 'development'
      if (v === undefined) delete env.R0_SINGLE_MC_DEV
      else env.R0_SINGLE_MC_DEV = v
      await expect(Page({ searchParams: { material: 'm' } })).rejects.toThrow('NEXT_NOT_FOUND')
      expect(h.load).not.toHaveBeenCalled()
      expect(h.deps).not.toHaveBeenCalled()
    })
  }

  it('켜짐 · 개발이면 runtime load 를 그대로 부르고 반복 매개변수는 그대로 넘겨 runtime 이 invalid 로 판정한다', async () => {
    env.NODE_ENV = 'development'
    env.R0_SINGLE_MC_DEV = '1'
    h.load.mockResolvedValue({ state: 'invalid' })
    const el = await Page({ searchParams: { material: ['a', 'b'], attempt: 'x' } })
    expect(h.load).toHaveBeenCalledTimes(1)
    expect(h.load.mock.calls[0][0]).toEqual({ material: ['a', 'b'], attempt: 'x' })
    expect((el as { props: { material: string; attempt: string | null } }).props.material).toBe('')
  })

  it('runtime 이 off 를 돌려주면 404', async () => {
    env.NODE_ENV = 'development'
    env.R0_SINGLE_MC_DEV = '1'
    h.load.mockResolvedValue({ state: 'off' })
    await expect(Page({ searchParams: {} })).rejects.toThrow('NEXT_NOT_FOUND')
  })
})
