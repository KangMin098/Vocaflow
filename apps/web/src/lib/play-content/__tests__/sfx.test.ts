// apps/web/src/lib/play-content/__tests__/sfx.test.ts
import { describe, expect, it } from 'vitest'
import { SFX, voiceNotes, type Note, type SfxName } from '../sfx'

const VOICES = ['voice-sera', 'voice-jun', 'voice-mina', 'voice-doha', 'voice-ara', 'voice-rio'] as const satisfies readonly SfxName[]
const tonal = (notes: Note[]) => notes.filter(n => !n.noise)
const register = (name: SfxName) => { const t = tonal(SFX[name]); return t.reduce((sum, n) => sum + n.f, 0) / t.length }
const waveOf = (name: SfxName) => tonal(SFX[name])[0]!.wave ?? 'sine'
const vibOf = (name: SfxName) => tonal(SFX[name])[0]!.vib?.rate ?? 0

describe('richer synthesized sounds', () => {
  it('every note and voice layer stays short and quiet', () => {
    for (const notes of Object.values(SFX)) for (const n of notes) {
      expect(n.at + n.d).toBeLessThanOrEqual(0.7)
      expect(n.g ?? 0.07).toBeLessThanOrEqual(0.1)
      if (n.harm) expect(n.harm.g).toBeLessThan(1)
      if (n.env) expect(n.env.a + n.env.dcy).toBeLessThan(n.d)
    }
    for (const v of VOICES) for (const n of voiceNotes(v, 5)) { expect(n.at + n.d).toBeLessThanOrEqual(0.7); expect(n.g ?? 0.07).toBeLessThanOrEqual(0.1) }
  })

  it('each partner voice has its own waveform+register+vibrato signature', () => {
    const signatures = VOICES.map(v => `${waveOf(v)}|${Math.round(register(v) / 100)}|${vibOf(v)}`)
    expect(new Set(signatures).size).toBe(VOICES.length)
    expect(new Set(VOICES.map(waveOf)).size).toBeGreaterThanOrEqual(4)
    for (let i = 0; i < VOICES.length; i++) for (let j = i + 1; j < VOICES.length; j++) {
      const a = VOICES[i]!, b = VOICES[j]!
      const differ = waveOf(a) !== waveOf(b) || Math.abs(register(a) - register(b)) / Math.min(register(a), register(b)) > 0.15
      expect(differ, `${a} vs ${b}`).toBe(true)
    }
  })

  it('older kids are lower and steadier, younger kids higher and bouncier', () => {
    expect(register('voice-jun')).toBeLessThan(register('voice-mina'))
    expect(vibOf('voice-jun')).toBeLessThan(vibOf('voice-mina'))
    expect(vibOf('voice-sera')).toBeLessThan(vibOf('voice-doha'))
    expect(register('voice-ara')).toBeLessThan(register('voice-mina'))
  })

  it('celebrations carry a chord shimmer', () => {
    for (const name of ['evolve', 'gift', 'coin'] as const) {
      const shimmering = SFX[name].filter(n => n.vib)
      expect(shimmering.length, name).toBeGreaterThanOrEqual(3)
    }
  })
})
