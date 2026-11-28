// apps/web/src/lib/workspace/__tests__/tts-volume.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TTSController } from '../tts-controller'

const sentences = [
  { paragraphId: 'p1', sentenceIdx: 0, text: 'The laboratory was quiet.' },
  { paragraphId: 'p1', sentenceIdx: 1, text: 'Holmes held a test tube.' },
]

describe('reader speech volume', () => {
  let controller: TTSController
  let spoken: SpeechSynthesisUtterance[]
  let synth: { paused: boolean; speak: (utter: SpeechSynthesisUtterance) => void; pause: () => void; resume: () => void; cancel: () => void }
  beforeEach(() => {
    spoken = []
    synth = {
      paused: false,
      speak: vi.fn((utter: SpeechSynthesisUtterance) => spoken.push(utter)),
      pause: vi.fn(() => { synth.paused = true }),
      resume: vi.fn(() => { synth.paused = false }),
      cancel: vi.fn(),
    }
    vi.stubGlobal('window', { speechSynthesis: { ...synth, getVoices: () => [], addEventListener() {} } })
    Object.defineProperty(window.speechSynthesis, 'paused', { get: () => synth.paused })
    vi.stubGlobal('SpeechSynthesisUtterance', class { volume = 1; constructor(public text: string) {} })
    controller = new TTSController()
  })
  afterEach(() => { controller.stop(); vi.unstubAllGlobals() })

  it('applies volume to new sentences without restarting the current sentence', () => {
    controller.playFromMode('all', sentences)
    controller.setVolume(.35)
    expect(synth.speak).toHaveBeenCalledTimes(1)
    expect(spoken[0]!.volume).toBe(1)
    spoken[0]!.onend?.(new Event('end') as SpeechSynthesisEvent)
    expect(spoken[1]!.volume).toBe(.35)
    expect(controller.getSnapshot().currentSentenceIdx).toBe(1)
  })

  it('separates chapter sentence IDs from queue positions on illustrated pages', () => {
    controller.playFromMode('all', sentences.map((sentence, index) => ({ ...sentence, sentenceIdx: index + 88 })))
    expect(controller.getSnapshot()).toMatchObject({ currentSentenceIdx: 88, currentQueueIdx: 0, totalSentences: 2 })
    spoken[0]!.onend?.(new Event('end') as SpeechSynthesisEvent)
    expect(controller.getSnapshot()).toMatchObject({ currentSentenceIdx: 89, currentQueueIdx: 1, totalSentences: 2 })
  })

  it('mutes immediately and restores the same position without another speak', () => {
    controller.setVolume(.6)
    controller.playFromMode('all', sentences)
    controller.setMuted(true)
    expect(synth.pause).toHaveBeenCalledOnce()
    expect(controller.getSnapshot()).toMatchObject({ state: 'playing', muted: true, currentSentenceIdx: 0 })
    controller.setMuted(false)
    expect(synth.resume).toHaveBeenCalledOnce()
    expect(synth.speak).toHaveBeenCalledOnce()
    expect(controller.getSnapshot().volume).toBe(.6)
  })

  it('keeps an explicit pause when unmuted, including mute after pause', () => {
    controller.playFromMode('all', sentences)
    controller.pause()
    controller.setMuted(true)
    controller.resume()
    expect(synth.resume).not.toHaveBeenCalled()
    controller.pause()
    controller.setMuted(false)
    expect(synth.resume).not.toHaveBeenCalled()
    expect(controller.getSnapshot().state).toBe('paused')
    controller.resume()
    expect(synth.resume).toHaveBeenCalledOnce()
  })

  it('queues muted starts silently and resumes only on unmute', () => {
    controller.setMuted(true)
    controller.playFromMode('all', sentences)
    expect(synth.paused).toBe(true)
    expect(synth.resume).not.toHaveBeenCalled()
    controller.setMuted(false)
    expect(synth.resume).toHaveBeenCalledOnce()
    expect(synth.speak).toHaveBeenCalledOnce()
  })

  it('keeps volume and mute across stop and completion; clamps invalid inputs', () => {
    controller.setVolume(-1)
    expect(controller.getSnapshot()).toMatchObject({ volume: 0, muted: true })
    controller.setVolume(5)
    controller.setVolume(Number.NaN)
    expect(controller.getSnapshot()).toMatchObject({ volume: 1, muted: false })
    controller.setVolume(.25)
    controller.playFromMode('sentence', sentences)
    spoken[0]!.onend?.(new Event('end') as SpeechSynthesisEvent)
    expect(controller.getSnapshot()).toMatchObject({ state: 'idle', volume: .25 })
    controller.setMuted(true)
    controller.stop()
    expect(controller.getSnapshot()).toMatchObject({ state: 'idle', volume: .25, muted: true })
  })

  it('uses selected volume for previews and cancels previews when muted', () => {
    controller.setVolume(.45)
    controller.previewVoice({ voiceURI: 'test', lang: 'en-US' } as SpeechSynthesisVoice)
    expect(spoken[0]!.volume).toBe(.45)
    controller.setMuted(true)
    expect(controller.getSnapshot().previewingVoiceURI).toBeNull()
    expect(synth.cancel).toHaveBeenCalledTimes(2)
  })

  it('continues an illustrated queue only on natural completion of the whole scene', () => {
    const onEnd = vi.fn()
    const end = new Event('end') as SpeechSynthesisEvent
    controller.playFromMode('all', sentences, 0, onEnd)
    spoken[0]!.onend?.(end)
    expect(onEnd).not.toHaveBeenCalled()
    const last = spoken[1]!
    last.onend?.(end)
    last.onend?.(end)
    expect(onEnd).toHaveBeenCalledOnce()

    for (const mode of ['sentence', 'paragraph', 'step'] as const) {
      controller.playFromMode(mode, sentences, 1, onEnd)
      spoken.at(-1)!.onend?.(end)
    }
    controller.playFromMode('all', sentences, 1, onEnd)
    const stopped = spoken.at(-1)!
    controller.stop()
    controller.playFromMode('all', sentences, 0, onEnd)
    stopped.onend?.(end)
    expect(controller.getSnapshot().currentSentenceIdx).toBe(0)
    spoken.at(-1)!.onerror?.(new Event('error') as SpeechSynthesisErrorEvent)
    expect(onEnd).toHaveBeenCalledOnce()
  })
})
