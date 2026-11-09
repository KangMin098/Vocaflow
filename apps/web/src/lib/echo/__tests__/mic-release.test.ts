// apps/web/src/lib/echo/__tests__/mic-release.test.ts
// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function deferredStream() {
  let resolve!: (stream: MediaStream) => void
  const promise = new Promise<MediaStream>((done) => { resolve = done })
  return { promise, resolve }
}

function stream() {
  const stop = vi.fn()
  return { value: { active: true, getTracks: () => [{ stop }] } as unknown as MediaStream, stop }
}

const getUserMedia = vi.fn()

beforeEach(() => {
  vi.resetModules()
  getUserMedia.mockReset()
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
})

afterEach(() => { vi.unstubAllGlobals() })

describe('EchoMatch microphone release', () => {
  it('concurrent permission requests share one grant so no live stream becomes unreachable', async () => {
    const pending = deferredStream(), mic = stream(), secondMic = stream()
    getUserMedia.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(secondMic.value)
    const { requestMicAccess, releaseMic } = await import('../audio-recorder')
    const first = requestMicAccess(), second = requestMicAccess()
    pending.resolve(mic.value)
    const granted = await Promise.all([first, second])
    expect(granted).toEqual([mic.value, mic.value])
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    releaseMic()
    expect(mic.stop).toHaveBeenCalledTimes(1)
    expect(secondMic.stop).not.toHaveBeenCalled()
  })

  it('concurrent permission rejection is shared and does not block a later explicit request', async () => {
    const denied = new DOMException('denied', 'NotAllowedError'), mic = stream()
    getUserMedia.mockRejectedValueOnce(denied).mockResolvedValueOnce(mic.value)
    const { requestMicAccess, releaseMic } = await import('../audio-recorder')
    const results = await Promise.allSettled([requestMicAccess(), requestMicAccess()])
    expect(results).toEqual([{ status: 'rejected', reason: denied }, { status: 'rejected', reason: denied }])
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    expect(await requestMicAccess()).toBe(mic.value)
    expect(getUserMedia).toHaveBeenCalledTimes(2)
    releaseMic()
  })

  it('settling an old request cannot clear the pending request of a new visit', async () => {
    const old = deferredStream(), next = deferredStream(), oldMic = stream(), newMic = stream()
    let newVisit = false
    getUserMedia.mockImplementation(() => newVisit ? next.promise : old.promise)
    const { requestMicAccess, releaseMic } = await import('../audio-recorder')
    const abandoned = Promise.allSettled([requestMicAccess(), requestMicAccess()])
    releaseMic()
    newVisit = true
    const current = requestMicAccess()
    old.resolve(oldMic.value)
    expect((await abandoned).every(r => r.status === 'rejected' && r.reason.name === 'AbortError')).toBe(true)
    const joined = requestMicAccess()
    expect(getUserMedia).toHaveBeenCalledTimes(2)
    next.resolve(newMic.value)
    expect(await Promise.all([current, joined])).toEqual([newMic.value, newMic.value])
    expect(oldMic.stop).toHaveBeenCalledTimes(1)
    expect(newMic.stop).not.toHaveBeenCalled()
    releaseMic()
  })

  it('reuses an active microphone and releases its tracks on exit', async () => {
    const mic = stream()
    getUserMedia.mockResolvedValue(mic.value)
    const { requestMicAccess, releaseMic, hasMicPermission } = await import('../audio-recorder')
    expect(await requestMicAccess()).toBe(mic.value)
    expect(await requestMicAccess()).toBe(mic.value)
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    releaseMic()
    expect(mic.stop).toHaveBeenCalledTimes(1)
    expect(hasMicPermission()).toBe(false)
  })

  it('stops a late microphone grant after exit instead of retaining it', async () => {
    const pending = deferredStream(), mic = stream()
    getUserMedia.mockReturnValue(pending.promise)
    const { requestMicAccess, releaseMic, hasMicPermission } = await import('../audio-recorder')
    const request = requestMicAccess()
    const cancelled = expect(request).rejects.toMatchObject({ name: 'AbortError' })
    releaseMic()
    pending.resolve(mic.value)
    await cancelled
    expect(mic.stop).toHaveBeenCalledTimes(1)
    expect(hasMicPermission()).toBe(false)
    expect(getUserMedia).toHaveBeenCalledTimes(1)
  })

  it('an old late grant cannot replace or stop the microphone of a new visit', async () => {
    const old = deferredStream(), oldMic = stream(), newMic = stream()
    getUserMedia.mockReturnValueOnce(old.promise).mockResolvedValueOnce(newMic.value)
    const { requestMicAccess, releaseMic, hasMicPermission } = await import('../audio-recorder')
    const oldRequest = requestMicAccess()
    const cancelled = expect(oldRequest).rejects.toMatchObject({ name: 'AbortError' })
    releaseMic()
    expect(await requestMicAccess()).toBe(newMic.value)
    old.resolve(oldMic.value)
    await cancelled
    expect(oldMic.stop).toHaveBeenCalledTimes(1)
    expect(newMic.stop).not.toHaveBeenCalled()
    expect(hasMicPermission()).toBe(true)
    expect(await requestMicAccess()).toBe(newMic.value)
    expect(getUserMedia).toHaveBeenCalledTimes(2)
    releaseMic()
    expect(newMic.stop).toHaveBeenCalledTimes(1)
  })

  it('preserves permission rejection without retrying and allows a later explicit request', async () => {
    const denied = new DOMException('denied', 'NotAllowedError'), mic = stream()
    getUserMedia.mockRejectedValueOnce(denied).mockResolvedValueOnce(mic.value)
    const { requestMicAccess, releaseMic, hasMicPermission } = await import('../audio-recorder')
    await expect(requestMicAccess()).rejects.toBe(denied)
    expect(hasMicPermission()).toBe(false)
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    expect(await requestMicAccess()).toBe(mic.value)
    expect(getUserMedia).toHaveBeenCalledTimes(2)
    releaseMic()
  })
})
