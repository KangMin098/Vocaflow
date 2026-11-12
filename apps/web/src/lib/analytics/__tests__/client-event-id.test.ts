// apps/web/src/lib/analytics/__tests__/client-event-id.test.ts
// 클라이언트 — 이벤트마다 uuid 하나, sendBeacon 실패 시 fetch 폴백이 같은 id 를 쓴다.
import { afterEach, describe, expect, it, vi } from 'vitest'

import { newClientEventId, parseClientEventId } from '../client-event-id'
import { sendToOwnSink } from '../client'
import type { PublicEvent } from '../events'

const EV = { name: 'fit_sheet_opened', props: { words: 3 } } as unknown as PublicEvent
const ID = '3f2b8c1e-9a4d-4c7b-8e21-0a1b2c3d4e5f'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('newClientEventId', () => {
  it('randomUUID 가 있으면 그것', () => {
    expect(parseClientEventId(newClientEventId())).not.toBeNull()
  })
  it('randomUUID 가 없어도 v4 uuid', () => {
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => a.fill(7) })
    const id = newClientEventId()
    expect(parseClientEventId(id)).toBe(id)
    vi.stubGlobal('crypto', undefined)
    expect(parseClientEventId(newClientEventId())).not.toBeNull()
  })
})

describe('sendToOwnSink', () => {
  it('beacon 이 false 면 같은 id 로 fetch 폴백', async () => {
    const beacon = vi.fn<[string, Blob], boolean>(() => false)
    const fetchMock = vi.fn<[string, RequestInit], Promise<Response>>(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('navigator', { sendBeacon: beacon })
    vi.stubGlobal('fetch', fetchMock)
    sendToOwnSink(EV, ID)
    expect(beacon).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const beaconBody = JSON.parse(await beacon.mock.calls[0]![1].text())
    const fetchBody = JSON.parse(fetchMock.mock.calls[0]![1].body as string)
    expect(beaconBody.id).toBe(ID)
    expect(fetchBody.id).toBe(ID)
  })
  it('beacon 성공이면 fetch 없음 · id 자동 생성', async () => {
    const beacon = vi.fn<[string, Blob], boolean>(() => true)
    const fetchMock = vi.fn()
    vi.stubGlobal('navigator', { sendBeacon: beacon })
    vi.stubGlobal('fetch', fetchMock)
    sendToOwnSink(EV)
    expect(fetchMock).not.toHaveBeenCalled()
    const body = JSON.parse(await beacon.mock.calls[0]![1].text())
    expect(parseClientEventId(body.id)).not.toBeNull()
  })
})
