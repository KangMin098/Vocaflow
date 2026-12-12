// apps/web/src/lib/play-content/__tests__/speak.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canSpeakEnglish, speakEnglish } from '../speak'

function fakeWindow(voices: { lang: string }[]) {
  const spoken: { text: string; lang: string; rate: number }[] = []
  class Utterance { lang = ''; rate = 1; constructor(public text: string) {} }
  const synth = { getVoices: () => voices, cancel: vi.fn(), speak: (u: Utterance) => spoken.push({ text: u.text, lang: u.lang, rate: u.rate }) }
  vi.stubGlobal('window', { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance })
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  return { spoken, synth }
}

afterEach(() => { vi.unstubAllGlobals() })

describe('speak', () => {
  it('cannot speak without a browser voice engine', () => {
    expect(canSpeakEnglish()).toBe(false)
    expect(() => speakEnglish('hello')).not.toThrow()
  })

  it('speaks en-US when English voices exist or are still loading', () => {
    fakeWindow([])
    expect(canSpeakEnglish()).toBe(true)
    const { spoken, synth } = fakeWindow([{ lang: 'en-US' }, { lang: 'ko-KR' }])
    expect(canSpeakEnglish()).toBe(true)
    speakEnglish('I like the sea.', 0.6)
    expect(synth.cancel).toHaveBeenCalled()
    expect(spoken).toEqual([{ text: 'I like the sea.', lang: 'en-US', rate: 0.6 }])
  })

  it('hides listening when the device has no English voice', () => {
    fakeWindow([{ lang: 'ko-KR' }])
    expect(canSpeakEnglish()).toBe(false)
  })
})
