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
