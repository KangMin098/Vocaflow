// apps/web/src/components/kids/papercut/motion/crane/recordings.ts
import { voiceSrc } from '@/lib/play-content/voice'
import type { Word } from './orders'

// 녹음마다 끝이 다르다. 말 뒤의 여백만 줄이고 마지막 소리 뒤로 0.18초를 더 남긴다.
export function playLength(buffer: Pick<AudioBuffer, 'getChannelData' | 'duration' | 'sampleRate' | 'numberOfChannels'>) {
  let last = -1
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const samples = buffer.getChannelData(c)
    for (let i = samples.length - 1; i > last; i--) {
      if (Math.abs(samples[i]) > .001) { last = i; break }
    }
  }
  if (last < 0) throw new Error('Silent recording')
  return Math.min(buffer.duration, (last + 1) / buffer.sampleRate + .18)
}

export class Recordings {
  private context?: AudioContext
  private cache = new Map<Word, AudioBuffer>()
  private abort = new AbortController()

  async play(word: Word) {
    if (this.abort.signal.aborted) return false
    const request = new AbortController()
    const cancel = () => request.abort()
    this.abort.signal.addEventListener('abort', cancel)
    const timer = window.setTimeout(cancel, 7000)
    try {
      const ctx = this.context ??= new AudioContext()
      const run = async () => {
        if (ctx.state !== 'running') await ctx.resume()
        let buffer = this.cache.get(word)
        if (!buffer) {
          const path = voiceSrc('/kids/media/expansion/' + word + '.wav')
          const res = await fetch(path, { signal: request.signal })
          if (!res.ok) return false
          buffer = await ctx.decodeAudioData(await res.arrayBuffer())
        }
        if (request.signal.aborted) return false
        const duration = playLength(buffer)
        this.cache.set(word, buffer)
        const src = ctx.createBufferSource()
        src.buffer = buffer
        src.connect(ctx.destination)
        return new Promise<boolean>(resolve => {
          src.onended = () => { src.disconnect(); resolve(!request.signal.aborted) }
          request.signal.addEventListener('abort', () => src.stop(), { once: true })
          src.start(0, 0, duration)
        })
      }
      return await Promise.race([run(), new Promise<boolean>(resolve => {
        request.signal.addEventListener('abort', () => resolve(false), { once: true })
      })])
    } catch {
      return false
    } finally {
      window.clearTimeout(timer)
      this.abort.signal.removeEventListener('abort', cancel)
    }
  }
  close() {
    this.abort.abort()
    void this.context?.close()
  }
}

