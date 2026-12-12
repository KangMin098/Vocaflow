// apps/web/src/components/kids/offline/audio.ts
import type { PlayOfflinePreparation } from '@/app/kids/_data/offline-types'
import { OFFLINE_PUBLIC_CACHE } from './cache'

/** Downloaded audio is decoded before the child's tap. This avoids WebKit's
 * streamed media process bypassing an offline service worker. */
export interface OfflineAudioBank { play(src: string, ended: () => void): Promise<void>; stop(): void; close(): void }
export function offlineAudioSupported(): boolean { return Boolean(window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) }
export async function prepareOfflineAudio(preparation: PlayOfflinePreparation): Promise<OfflineAudioBank> {
  const Constructor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Constructor) throw new Error('이 브라우저에서 소리를 준비하지 못했어요.')
  const context = new Constructor(), buffers = new Map<string, AudioBuffer>()
  let source: AudioBufferSourceNode | null = null, generation = 0
  function stop() { generation++; if (source) { source.onended = null; try { source.stop() } catch { /* Already ended. */ }; source.disconnect(); source = null } }
  try {
    const cache = await caches.open(OFFLINE_PUBLIC_CACHE)
    for (const asset of preparation.assets.filter(item => /\.(wav|mp3|m4a)$/.test(item.path))) {
      const response = await cache.match(asset.path)
      if (!response) throw new Error('받아 둔 소리를 찾지 못했어요.')
      buffers.set(asset.path, await context.decodeAudioData(await response.arrayBuffer()))
    }
  } catch (error) { void context.close(); throw error }
  return {
    stop,
    close() { stop(); buffers.clear(); void context.close() },
    async play(src, ended) {
      stop(); const request = generation
      // Keep resume on the original tap, before fetching/decoding a local recording.
      const resumed = context.resume()
      let buffer = buffers.get(src)
      if (!buffer && src.startsWith('blob:')) buffer = await context.decodeAudioData(await (await fetch(src)).arrayBuffer())
      await resumed
      if (request !== generation || context.state === 'closed') return
      if (!buffer) throw new Error('받아 둔 소리가 없어요.')
      source = context.createBufferSource(); source.buffer = buffer; source.connect(context.destination)
      source.onended = () => { if (request === generation) { source?.disconnect(); source = null; ended() } }
      source.start()
    },
  }
}
