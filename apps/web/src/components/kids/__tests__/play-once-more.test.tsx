// apps/web/src/components/kids/__tests__/play-once-more.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }))
vi.mock('next/image', () => ({ default: ({ src, alt }: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement('img', { src, alt: alt ?? '' }) }))

import { PlayOnceMore, onceMoreWords } from '../PlayOnceMore'
import type { KidsCourse, KidsWord } from '../contracts'

const w = (word: string, ko: string) => ({ word, ko, kind: 'shape', value: word, audio: `/a/${word}.wav` }) as unknown as KidsWord
const sun = w('sun', '해'), moon = w('moon', '달'), star = w('star', '별')
const listen = (id: string, target: KidsWord) => ({ id, kind: 'listen', instruction: 'x', instructionAudio: '/a/i.wav', target, choices: [sun, moon, star] })
const course = { id: 'c', revision: 'r', activities: [listen('a1', sun), listen('a2', moon), { id: 't1', kind: 'trace', instruction: 'x', instructionAudio: '/a/i.wav' }] } as unknown as KidsCourse

let root: Root, host: HTMLDivElement
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); vi.clearAllMocks() })
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('onceMoreWords', () => {
  it('picks only words whose first response was wrong, once each', () => {
    const attempts = [
      { activityId: 'a1', kind: 'listen' as const, firstCorrect: true, assisted: false },
      { activityId: 'a2', kind: 'listen' as const, firstCorrect: false, assisted: false },
      { activityId: 't1', kind: 'trace' as const, firstCorrect: null, assisted: false },
    ]
    expect(onceMoreWords(course, attempts).words.map(x => x.word)).toEqual(['moon'])
    expect(onceMoreWords(course, attempts.map(a => ({ ...a, firstCorrect: a.firstCorrect && true }))).words).toHaveLength(1)
    expect(onceMoreWords(course, []).words).toEqual([])
  })
})

describe('PlayOnceMore', () => {
  it('asks each missed word with two pictures and finishes without sending anything', async () => {
    const onDone = vi.fn()
    await act(async () => root.render(<PlayOnceMore words={[moon]} pool={[sun, moon, star]} play={vi.fn()} stop={vi.fn()} onDone={onDone} />))
    expect(host.querySelectorAll('.kids-answer')).toHaveLength(2)
    await act(async () => { host.querySelector<HTMLButtonElement>('[aria-label="달"]')!.click() })
    await act(async () => { host.querySelector<HTMLButtonElement>('.kids-next')!.click() })
    expect(onDone).toHaveBeenCalledOnce()
    expect(mocks.track).toHaveBeenCalledWith({ name: 'kids_action', props: { action: 'once_more', activity: 'listen' } })
  })
})
