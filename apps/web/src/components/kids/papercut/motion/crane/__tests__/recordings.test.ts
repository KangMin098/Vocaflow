// apps/web/src/components/kids/papercut/motion/crane/__tests__/recordings.test.ts
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { voiceSrc } from '@/lib/play-content/voice'
import { OPENAI_VOICE_BASE } from '@/lib/play-content/voice-openai'
import { orders } from '../orders'
import { playLength } from '../recordings'

function wave(samples: Float32Array<ArrayBuffer>, sampleRate: number) {
  return {
    getChannelData: () => samples,
    duration: samples.length / sampleRate,
    sampleRate, numberOfChannels: 1,
  }
}

describe('크레인 주문 녹음', () => {
  it('주문과 오답에 쓰는 여섯 녹음이 있고 말소리를 끝까지 남긴다', () => {
    const words = orders().flatMap(q => [q.say, q.contrast])
    expect(new Set(words).size).toBe(6)
    for (const word of words) {
      const path = voiceSrc('/kids/media/expansion/' + word + '.wav', undefined, OPENAI_VOICE_BASE)
      const data = readFileSync(join(process.cwd(), 'public', path))
      expect(data.toString('ascii', 8, 12)).toBe('WAVE')
      expect(data.readUInt16LE(22)).toBe(1)
      expect(data.readUInt16LE(34)).toBe(16)
      const rate = data.readUInt32LE(24)
      const offset = data.indexOf('data')
      expect(offset).toBeGreaterThan(0)
      const pcm = new Float32Array(data.readUInt32LE(offset + 4) / 2)
      for (let i = 0; i < pcm.length; i++) pcm[i] = data.readInt16LE(offset + 8 + 2 * i) / 32768
      const length = playLength(wave(pcm, rate))
      expect(length).toBeGreaterThan(.5)
      expect(length).toBeLessThanOrEqual(pcm.length / rate)
      expect(pcm.slice(Math.ceil(length * rate)).every(s => Math.abs(s) <= .001)).toBe(true)
    }
  })
  it('무음은 듣기로 쓰지 않고, 녹음 끝에 있는 작은 소리도 자르지 않는다', () => {
    const buffer = wave(new Float32Array(1000), 1000)
    expect(() => playLength(buffer)).toThrow()
    buffer.getChannelData()[998] = .002
    expect(playLength(buffer)).toBe(1)
  })
})

