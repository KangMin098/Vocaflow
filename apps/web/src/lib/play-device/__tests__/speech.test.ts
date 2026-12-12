// apps/web/src/lib/play-device/__tests__/speech.test.ts
import { describe, expect, it } from 'vitest'
import { heardTarget } from '../speech'

describe('hearing the target word (lenient, not a grade)', () => {
  it('accepts the word alone, inside a short phrase, any case or punctuation', () => {
    expect(heardTarget('cat', ['Cat'])).toBe(true)
    expect(heardTarget('cat', ['a cat!'])).toBe(true)
    expect(heardTarget('ice cream', ['I like ice cream'])).toBe(true)
  })
  it('looks at every candidate the recognizer offers', () => {
    expect(heardTarget('sun', ['son', 'some', 'sun'])).toBe(true)
  })
  it('lets long words be one letter off, but not short ones', () => {
    expect(heardTarget('rabbit', ['rabit'])).toBe(true)
    expect(heardTarget('cat', ['cap'])).toBe(false)
    expect(heardTarget('rabbit', ['robot'])).toBe(false)
  })
  it('nothing heard is never a match', () => {
    expect(heardTarget('cat', [])).toBe(false)
    expect(heardTarget('cat', ['', '  '])).toBe(false)
  })
})
