// apps/web/src/components/csat/goal/__tests__/goal-post-timeout.test.ts
// 저장 요청이 끝나지 않으면 한도에서 끊고 우리말 오류로 — busy 가 풀려 「이 계획으로 시작」 이 흐린 채 멈추지 않는다(N 15:45 (나))
import { afterEach, describe, expect, it, vi } from 'vitest'

import { post, POST_TIMEOUT_MS, POST_TIMEOUT_SAYS } from '../GoalReachScreen'

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('post 한도', () => {
  it('응답이 없으면 한도에서 끊어 늦었다는 말로 거부한다', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', (_: string, init: RequestInit) => new Promise((_r, reject) => { init.signal!.addEventListener('abort', () => reject(new Error('aborted'))) }))
    const caught = post({ action: 'plan' }).catch((e: Error) => e.message)
    await vi.advanceTimersByTimeAsync(POST_TIMEOUT_MS)
    expect(await caught).toBe(POST_TIMEOUT_SAYS)
  })
  it('제때 오면 그대로', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ view: 1 }), { status: 200 }))
    expect(await post({ action: 'plan' })).toEqual({ view: 1 })
  })
})
