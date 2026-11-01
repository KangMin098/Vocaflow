// apps/web/src/components/echo/__tests__/mic-parent-fallback.test.tsx
// Real Player -> real Gate before effects; only transport/audio/Auth and unrelated presentation are controlled.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { EchoError } from '@/lib/echo/echo-error'
import { dictationRetryHref } from '@/lib/dictation/return'

const seed = vi.hoisted(() => ({ micGranted: false, error: null as EchoError | null, stateIndex: 0 }))
const calls = vi.hoisted(() => ({
  requestMicAccess: vi.fn(), recordUntilStop: vi.fn(), playAudioBuffer: vi.fn(), releaseMic: vi.fn(),
  saveEchoAttempt: vi.fn(), finalizeEchoSession: vi.fn(), recordEchoSound: vi.fn(), loadSoundLemmas: vi.fn(),
  ensurePiperSession: vi.fn(), piperSynthesize: vi.fn(), createRecognizer: vi.fn(),
}))
vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react')
  return { ...actual, useLayoutEffect: () => undefined, useState: <T,>(initial: T | (() => T)) => {
    const pair = actual.useState(initial)
    const index = seed.stateIndex++
    if (index === 0) return [seed.micGranted, pair[1]]
    if (index === 6) return [seed.error, pair[1]]
    return pair
  } }
})
vi.mock('@/lib/echo/audio-recorder', () => calls)
vi.mock('@/lib/echo/save-attempt', () => calls)
vi.mock('@/lib/echo/record-sound', () => calls)
vi.mock('@/lib/echo/piper-tts', () => ({ ...calls, isPiperSupported: () => false, DEFAULT_PIPER_VOICE: 'controlled-no-download' }))
vi.mock('@/lib/workspace/speech-recognition', () => ({ ...calls, isSpeechRecognitionSupported: () => false }))
vi.mock('@/components/library/story/use-story-auth-guard', () => ({ useStoryAuthGuard: () => ({
  status: 'same', guard: { token: () => 1, isCurrent: () => true, getStatus: () => 'same' },
}) }))
vi.mock('@/app/(main)/text/[id]/text-content-context', () => ({ useTextContentSafe: () => ({ ownerId: 'controlled-owner' }) }))
vi.mock('../PhaseProgress', () => ({ PhaseProgress: () => null }))
vi.mock('../SentenceCarousel', () => ({ SentenceCarousel: () => null }))
vi.mock('../PitchVisualizer', () => ({ PitchVisualizer: () => null }))
vi.mock('../ScoreCard', () => ({ ScoreCard: () => null }))
vi.mock('../ReplayPanel', () => ({ ReplayPanel: () => null }))

import { EchoMatchPlayer } from '../EchoMatchPlayer'

const mic: EchoError = { kind: 'mic', title: '마이크 사용이 차단돼 있어요', message: '기기의 마이크 권한을 확인해 주세요.' }
const sentences = [{ id: 'sentence-a', text: 'A controlled reading sentence.' }]
const render = (textId: string) => {
  seed.stateIndex = 0
  return renderToStaticMarkup(<EchoMatchPlayer textId={textId} sentences={sentences} />)
}
const expected = (textId: string) => dictationRetryHref({ textId }, `/text/${encodeURIComponent(textId)}?mode=read`).replaceAll('&', '&amp;')

beforeEach(() => { vi.clearAllMocks(); seed.micGranted = false; seed.error = mic; seed.stateIndex = 0 })

describe('real Echo Player supplies the current source without an effect', () => {
  it('binds the microphone-error gate to the existing current-text helper result', () => {
    const html = render('text-a')
    expect(html).toContain(`href="${expected('text-a')}"`)
    expect(html).toContain('이 글로 받아쓰기 준비')
  })
  it('A-to-B replacement immediately changes both text and Reader return before any effect', () => {
    const a = render('text-a')
    const b = render('text-b')
    expect(a).toContain(`href="${expected('text-a')}"`)
    expect(b).toContain(`href="${expected('text-b')}"`)
    expect(b).not.toContain('text-a')
  })
  it('does not leak a non-microphone error into the permission gate or show a no-error alternative', () => {
    for (const error of [null, { kind: 'model', title: 'Controlled model error', message: 'No download occurred.' } as EchoError]) {
      seed.error = error
      expect(render('text-a')).not.toContain('href=')
    }
  })
  it('keeps the accepted unsupported-Piper branch on the identical helper route', () => {
    seed.micGranted = true
    seed.error = { kind: 'unsupported', title: 'Controlled unsupported device', message: 'No audio engine is invoked.' }
    const html = render('text-b')
    expect(html).toContain(`href="${expected('text-b')}"`)
    expect(html).toContain('이 글로 받아쓰기 준비')
  })
  it('renders continuation links without adding microphone/audio/score/save/finalize calls', () => {
    render('text-a'); render('text-b')
    for (const call of Object.values(calls)) expect(call).not.toHaveBeenCalled()
  })
})
