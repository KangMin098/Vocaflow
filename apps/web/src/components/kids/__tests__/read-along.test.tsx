// apps/web/src/components/kids/__tests__/read-along.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { activeToken, lineTokens, validReadAlong } from '../activities/readAlong'
import { KidsActivityView } from '../Activities'
import { KidsBookReplay } from '../KidsJourney'
import { PapercutRoot } from '../papercut/PapercutRoot'
import { GameArtSwitchContext } from '../papercut/game-art/context'
import type { KidsActivity, KidsWord } from '../contracts'

const sun = { word: 'sun', ko: '해', kind: 'shape', value: 'sun', audio: '/kids/media/t/sun.wav' } as unknown as KidsWord
const moon = { word: 'moon', ko: '달', kind: 'shape', value: 'moon', audio: '/kids/media/t/moon.wav' } as unknown as KidsWord
const line = { text: 'The sun and the moon.', cues: [0.1, 0.4, 0.8, 1.0, 1.2] }

describe('read-along data', () => {
  it('accepts one rising start time per word', () => {
    expect(validReadAlong(line)).toBe(true)
    expect(validReadAlong({ ...line, cues: [0.1, 0.4, 0.3, 1.0, 1.2] })).toBe(false)
    expect(validReadAlong({ ...line, cues: [0.1, 0.4] })).toBe(false)
    expect(validReadAlong({ ...line, text: ' ' })).toBe(false)
  })
  it('finds the word being read at a playback position', () => {
    expect(activeToken(line.cues, 0)).toBeNull()
    expect(activeToken(line.cues, 0.5)).toBe(1)
    expect(activeToken(line.cues, 3)).toBe(4)
    expect(lineTokens('moon.').map(t => t.key)).toEqual(['moon'])
  })
})

let root: Root, host: HTMLDivElement
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })

describe('BookActivity read-along', () => {
  it('lights the cued word in the sentence and on the picture while the page narration plays', async () => {
    vi.stubGlobal('requestAnimationFrame', () => 0); vi.stubGlobal('cancelAnimationFrame', () => undefined)
    const page = { image: '/kids/media/t/p.webp', imageAlt: '장면', audio: '/kids/media/t/p.wav', words: [sun, moon], hotspots: [{ wordIndex: 0, x: 25, y: 50 }, { wordIndex: 1, x: 75, y: 50 }], line }
    const activity = { id: 'b', kind: 'book', instruction: 'x', instructionAudio: '/kids/media/t/i.wav', pages: [page] } as unknown as KidsActivity
    const view = (playing: string | null) => <KidsActivityView activity={activity} play={vi.fn()} onComplete={vi.fn()} playingAudio={playing} audioPosition={() => 1.5} />
    await act(async () => root.render(view(null)))
    expect(host.querySelector('.kids-book-line')?.textContent).toContain('The sun and the moon.')
    expect(host.querySelector('[data-lit=true]')).toBeNull()
    await act(async () => root.render(view(page.audio)))
    expect(host.querySelector('[data-lit=true]')?.textContent?.trim()).toBe('moon.')
    expect(host.querySelector('[aria-label="moon 듣기"]')?.getAttribute('data-active')).toBe('true')
    expect(host.querySelector('[aria-label="sun 듣기"]')?.getAttribute('data-active')).toBe('false')
  })
})

describe('KidsBookReplay read-along (library · replay · magazine)', () => {
  it('passes the playing audio and position through to the book page', async () => {
    vi.stubGlobal('requestAnimationFrame', () => 0); vi.stubGlobal('cancelAnimationFrame', () => undefined)
    HTMLDialogElement.prototype.showModal ??= function () { this.setAttribute('open', '') }
    const page = { image: '/kids/media/t/p.webp', imageAlt: '장면', audio: '/kids/media/t/p.wav', words: [sun, moon], hotspots: [{ wordIndex: 0, x: 25, y: 50 }, { wordIndex: 1, x: 75, y: 50 }], line }
    const activity = { id: 'b', kind: 'book', instruction: 'x', instructionAudio: '/kids/media/t/i.wav', pages: [page] } as unknown as Extract<KidsActivity, { kind: 'book' }>
    await act(async () => root.render(<KidsBookReplay activity={activity} play={vi.fn()} onClose={vi.fn()} playingAudio={page.audio} audioPosition={() => 0.5} />))
    expect(host.querySelector('[data-lit=true]')?.textContent?.trim()).toBe('sun')
  })

  it('puts the next-scene button straight into the tools row (19차: a span wrapper left it at the scene corner under the picture)', async () => {
    vi.stubGlobal('requestAnimationFrame', () => 0); vi.stubGlobal('cancelAnimationFrame', () => undefined)
    const page = { image: '/kids/media/t/p.webp', imageAlt: '장면', audio: '/kids/media/t/p.wav', words: [sun, moon], hotspots: [], line }
    const activity = { id: 'b2', kind: 'book', instruction: 'x', instructionAudio: '/kids/media/t/i.wav', pages: [page, page] } as unknown as KidsActivity
    await act(async () => root.render(<PapercutRoot screen="activity"><GameArtSwitchContext.Provider value={true}><KidsActivityView activity={activity} play={vi.fn()} onComplete={vi.fn()} playingAudio={null} audioPosition={() => 0} /></GameArtSwitchContext.Provider></PapercutRoot>))
    expect(host.querySelector('.pb-tools')).not.toBeNull()
    const next = host.querySelector('button[aria-label="다음 장면"]')
    expect(next).not.toBeNull()
    expect(next?.parentElement?.classList.contains('pb-tools')).toBe(true)
  })
})
