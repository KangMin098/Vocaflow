// apps/web/src/components/kids/offline/audio.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineAudioSupported, prepareOfflineAudio } from './audio'
import type { PlayOfflinePreparation } from '@/app/kids/_data/offline-types'
const decode = vi.fn(), resume = vi.fn(), close = vi.fn(), start = vi.fn(), stop = vi.fn(), connect = vi.fn(), disconnect = vi.fn()
const path = '/kids/media/expansion/offline-start-v1.wav'
const preparation = { assets: [{ path }] } as PlayOfflinePreparation
class Context {
  state = 'suspended'; destination = {}
  decodeAudioData = decode; close = close; resume = resume
  createBufferSource() { return { start, stop, connect, disconnect, onended: null, buffer: null } }
}
beforeEach(() => {
  vi.clearAllMocks(); decode.mockResolvedValue({ length: 20 }); resume.mockResolvedValue(undefined)
  vi.stubGlobal('window', { AudioContext: Context })
  vi.stubGlobal('caches', { open: async () => ({ match: async () => new Response(new Uint8Array([1, 2, 3])) }) })
})
afterEach(() => { vi.unstubAllGlobals() })
describe('offline audio lifecycle (mock backend; native decode is browser acceptance)', () => {
  it('decodes cached bytes before the tap and resumes the native context inside play', async () => {
    const bank = await prepareOfflineAudio(preparation); expect(decode).toHaveBeenCalledTimes(1); expect(resume).not.toHaveBeenCalled()
    const playback = bank.play(path, vi.fn()); expect(resume).toHaveBeenCalledTimes(1); await playback; expect(start).toHaveBeenCalledTimes(1)
    bank.close(); expect(stop).toHaveBeenCalled(); expect(disconnect).toHaveBeenCalled(); expect(close).toHaveBeenCalledTimes(1)
  })
  it('does not start a stale source after stop or another tap while resume is pending', async () => {
    let resolve!: () => void; resume.mockImplementation(() => new Promise<void>(done => { resolve = done }))
    const bank = await prepareOfflineAudio(preparation), playback = bank.play(path, vi.fn()); bank.stop(); resolve(); await playback
    expect(start).not.toHaveBeenCalled(); bank.close()
  })
  it('closes the context if decoding fails and preserves no active bank', async () => {
    decode.mockRejectedValue(new Error('codec')); await expect(prepareOfflineAudio(preparation)).rejects.toThrow('codec'); expect(close).toHaveBeenCalledTimes(1)
  })
  it('allows prefixed Safari contexts and explicitly rejects an unsupported native build', async () => {
    vi.stubGlobal('window', { webkitAudioContext: Context }); expect(offlineAudioSupported()).toBe(true); (await prepareOfflineAudio(preparation)).close()
    vi.stubGlobal('window', {}); expect(offlineAudioSupported()).toBe(false); await expect(prepareOfflineAudio(preparation)).rejects.toThrow()
  })
})
