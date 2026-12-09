// apps/web/src/lib/play-content/__tests__/voice.test.ts
import { describe, expect, it } from 'vitest'
import { cheerSrc, voiceSrc } from '../voice'

const voice = { swap: { '/kids/media/expansion/bag.wav': '/kids/media/voice-g1/expansion/bag.wav' }, cheers: { finish: ['/a.wav', '/b.wav'] } }
describe('voice-g1', () => {
  it('swaps only verified clips and keeps the original otherwise', () => {
    expect(voiceSrc('/kids/media/expansion/bag.wav', voice)).toBe('/kids/media/voice-g1/expansion/bag.wav')
    expect(voiceSrc('/kids/media/expansion/bed.wav', voice)).toBe('/kids/media/expansion/bed.wav')
  })
  it('rotates cheers and stays silent without clips', () => {
    expect(cheerSrc('finish', 0, voice)).toBe('/a.wav')
    expect(cheerSrc('finish', 3, voice)).toBe('/b.wav')
    expect(cheerSrc('best', 0, voice)).toBeNull()
  })
})
