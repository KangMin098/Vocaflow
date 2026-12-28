// apps/web/src/components/kids/papercut/game-art/__tests__/reviewed-letter-material.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GameArtSwitchContext } from '../context'
import { PaperIslandContext, PaperScreenContext } from '../../screen-context'
import { LetterTilesActivity } from '../../../activities/LetterFrames'
import type { KidsActivity } from '../../../contracts'

vi.mock('@/lib/play-content/sfx', async original => ({ ...await original<object>(), sfx: vi.fn(), sfxStep: vi.fn() }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
class PendingImage {
  static items: PendingImage[] = []
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  complete = false
  naturalWidth = 0
  private value = ''
  set src(value: string) { this.value = value; PendingImage.items.push(this) }
  get src() { return this.value }
  load() { this.complete = true; this.naturalWidth = 512; this.onload?.() }
  fail() { this.onerror?.() }
}
const activity: Extract<KidsActivity, { kind: 'letter-tiles' }> = { id: 'material-test', kind: 'letter-tiles', target: { word: 'cat', ko: '고양이', kind: 'shape', value: 'cat', audio: '/test/cat.wav' }, tiles: [...'act'].map(letter => ({ letter })), instruction: '', instructionAudio: '' }
let host: HTMLDivElement, root: Root, supported: boolean
const preloads = () => PendingImage.items.filter(image => image.src.startsWith('/kids/papercut/quality-r41/'))
const stage = () => host.querySelector<HTMLImageElement>('.pc-tiles-stage')!
const quality = () => host.querySelector('.pc-tiles')?.getAttribute('data-material-quality')
beforeEach(() => {
  PendingImage.items = []; supported = true
  vi.stubGlobal('Image', PendingImage)
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('min-width: 1024px') && supported, media: query, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn() }))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })
async function render(island = 'phonics-island', art = true) {
  await act(async () => root.render(<GameArtSwitchContext.Provider value={art}><PaperIslandContext.Provider value={island}><PaperScreenContext.Provider value="activity"><LetterTilesActivity activity={activity} play={vi.fn()} onComplete={vi.fn()} /></PaperScreenContext.Provider></PaperIslandContext.Provider></GameArtSwitchContext.Provider>))
}
describe('reviewed letter material connection and fallback', () => {
  it('waits for the complete family and falls back through the original island3 and island1 stages', async () => {
    await render()
    expect(stage().getAttribute('src')).toBe('/kids/papercut/stage-desk-island3.webp')
    expect(preloads()).toHaveLength(3)
    await act(async () => preloads().slice(0, 2).forEach(image => image.load()))
    expect(quality()).toBeNull()
    await act(async () => preloads()[2].load())
    expect(quality()).toBe('r41')
    expect(stage().getAttribute('src')).toBe('/kids/papercut/quality-r41/stage.webp')
    await act(async () => stage().dispatchEvent(new Event('error')))
    expect(quality()).toBeNull()
    expect(stage().getAttribute('src')).toBe('/kids/papercut/stage-desk-island3.webp')
    await act(async () => stage().dispatchEvent(new Event('error')))
    expect(stage().getAttribute('src')).toBe('/kids/papercut/stage-desk-island1.webp')
  })
  it('keeps the entire original presentation when one component is unavailable', async () => {
    await render()
    await act(async () => { preloads()[0].load(); preloads()[1].fail(); preloads()[2].load() })
    expect(quality()).toBeNull()
    expect(stage().getAttribute('src')).toBe('/kids/papercut/stage-desk-island3.webp')
  })
  it('does not move controls when the learner responds before a slow material download finishes', async () => {
    await render()
    await act(async () => host.querySelector('[aria-label="글자 c"]')!.dispatchEvent(new Event('pointerdown', { bubbles: true })))
    await act(async () => preloads().forEach(image => image.load()))
    expect(quality()).toBeNull()
    expect(stage().getAttribute('src')).toBe('/kids/papercut/stage-desk-island3.webp')
  })
  it('preserves the current island2 artwork without requesting island3 material', async () => {
    await render('letter-island')
    expect(preloads()).toHaveLength(0)
    expect(stage().getAttribute('src')).toBe('/kids/papercut/stage-desk-island2.webp')
  })
  it('uses the original presentation outside the verified viewport or with game art off', async () => {
    supported = false; await render()
    expect(preloads()).toHaveLength(0)
    expect(quality()).toBeNull()
    await render('phonics-island', false)
    expect(preloads()).toHaveLength(0)
    expect(quality()).toBeNull()
  })
})
