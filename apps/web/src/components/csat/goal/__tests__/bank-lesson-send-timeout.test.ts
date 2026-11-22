// apps/web/src/components/csat/goal/__tests__/bank-lesson-send-timeout.test.ts
// 꼭지 시작 요청이 끝나지 않으면 한도에서 끊고 실패로 본다 — 「꼭지를 여는 중이에요…」 에 머물지 않는다(N 15:45 (가))
import { afterEach, describe, expect, it, vi } from 'vitest'

import { send } from '../BankLessonRunner'

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('send 한도', () => {
  it('응답이 오지 않으면 한도에서 끊어 거부한다(호출하는 쪽이 failed 로 바꾼다)', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', (_: string, init: RequestInit) => new Promise((_r, reject) => { init.signal!.addEventListener('abort', () => reject(new Error('aborted'))) }))
    const p = send({ action: 'lesson_start' }, 1000)
    const caught = p.catch((e: Error) => e.message)
    await vi.advanceTimersByTimeAsync(1000)
    expect(await caught).toBe('aborted')
  })
  it('제때 오면 그대로', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ startedAt: 'x' }), { status: 200 }))
    expect(await send({ action: 'lesson_start' }, 1000)).toEqual({ ok: true, json: { startedAt: 'x' }, status: 200 })
  })
})
