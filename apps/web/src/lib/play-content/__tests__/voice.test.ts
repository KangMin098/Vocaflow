// apps/web/src/lib/play-content/__tests__/voice.test.ts
import { describe, expect, it } from 'vitest'
import { cheerSrc, guideClipSrc, voiceSrc } from '../voice'
import { OPENAI_VOICE_BASE } from '../voice-openai'

const voice = { swap: { '/kids/media/expansion/bag.wav': '/kids/media/voice-g1/expansion/bag.wav' }, cheers: { finish: ['/a.wav', '/b.wav'] } }
describe('voice-g1', () => {
  it('swaps only verified clips and keeps the original otherwise', () => {
    expect(voiceSrc('/kids/media/expansion/bag.wav', voice, OPENAI_VOICE_BASE)).toBe('/kids/media/voice-g1/expansion/bag.wav')
    expect(voiceSrc('/kids/media/expansion/bed.wav', voice, OPENAI_VOICE_BASE)).toBe('/kids/media/expansion/bed.wav')
  })
  it('rotates cheers and stays silent without clips', () => {
    expect(cheerSrc('finish', 0, voice)).toBe('/a.wav')
    expect(cheerSrc('finish', 3, voice)).toBe('/b.wav')
    expect(cheerSrc('best', 0, voice)).toBeNull()
  })
  it('finds guide clips by id without touching swap', () => {
    const g = { ...voice, guide: { 'guide/cat-jump-open': '/kids/media/voice-g1/guide/cat-jump-open.wav' } }
    expect(guideClipSrc('guide/cat-jump-open', g)).toBe('/kids/media/voice-g1/guide/cat-jump-open.wav')
    expect(guideClipSrc('guide/cat-jump-point', g)).toBeNull()
    expect(guideClipSrc(undefined, g)).toBeNull()
    expect(guideClipSrc('guide/cat-jump-open', voice)).toBeNull()
    expect(voiceSrc('guide/cat-jump-open', g)).toBe('guide/cat-jump-open')
  })
})
