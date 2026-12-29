// apps/web/src/lib/play-content/__tests__/speak.test.ts
// R64(검수 04) — 검수 클립이 있는 낱말만 소리, 없으면 조용히. 브라우저 즉석 음성은 절대 부르지 않는다.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canSpeakEnglish, reviewedClipKey, speakEnglish } from '../speak'

const clips: Record<string, string> = { 'word/cat': '/kids/media/r/word/cat.wav' }
const lookup = (id: string) => clips[id] ?? null

function fakeAudio() {
  const played: string[] = []
  class FakeAudio { constructor(public src: string) {} play() { played.push(this.src); return Promise.resolve() } pause() {} }
  vi.stubGlobal('Audio', FakeAudio)
  const speak = vi.fn(), cancel = vi.fn()
  vi.stubGlobal('speechSynthesis', { speak, cancel, getVoices: () => [{ lang: 'en-US' }] })
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} })
  return { played, speak, cancel }
}

afterEach(() => { vi.unstubAllGlobals() })

describe('speakEnglish plays reviewed clips only', () => {
  it('maps one word to its clip key and leaves sentences without a key', () => {
    expect(reviewedClipKey(' Cat! ')).toBe('word/cat')
    expect(reviewedClipKey('I like the sea.')).toBeNull()
  })
  it('plays the reviewed clip when one exists', () => {
    const { played, speak } = fakeAudio()
    speakEnglish('Cat', 0.7, lookup)
    expect(played).toEqual(['/kids/media/r/word/cat.wav'])
    expect(speak).not.toHaveBeenCalled()
  })
  it('stays silent without a clip and never uses browser speech', () => {
    const { played, speak, cancel } = fakeAudio()
    speakEnglish('dog', 0.85, lookup)
    speakEnglish('I like the sea.', 0.6, lookup)
    expect(played).toEqual([])
    expect(speak).not.toHaveBeenCalled()
    expect(cancel).not.toHaveBeenCalled()
  })
  it('canSpeakEnglish says whether a clip exists for the text', () => {
    expect(canSpeakEnglish('cat', lookup)).toBe(true)
    expect(canSpeakEnglish('dog', lookup)).toBe(false)
    expect(canSpeakEnglish()).toBe(false)
  })
})
